// specs/personal-data/spec.md — sign-in for the reader's own cloud. The server
// only trades codes and tokens. It stores nothing: the lasting sign-in is sealed
// in a cookie on the reader's device, and personal data never comes here.
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto'
import type { CloudProvider } from '@wsb/data/cloud'

export interface CloudConfig {
  key: string
  googleId: string
  googleSecret: string
  microsoftId: string
  microsoftSecret: string
}

const PROVIDERS = {
  google: {
    authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    scope: 'https://www.googleapis.com/auth/drive.appdata',
    needs: 'drive.appdata',
    // Google gives a lasting sign-in only when asked this way.
    extra: { access_type: 'offline', prompt: 'consent' } as Record<string, string>,
  },
  microsoft: {
    authorize: 'https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize',
    token: 'https://login.microsoftonline.com/consumers/oauth2/v2.0/token',
    scope: 'Files.ReadWrite.AppFolder offline_access',
    needs: 'files.readwrite.appfolder',
    extra: { prompt: 'select_account' } as Record<string, string>,
  },
} satisfies Record<CloudProvider, unknown>

const credentials = (config: CloudConfig, provider: CloudProvider) =>
  provider === 'google'
    ? { id: config.googleId, secret: config.googleSecret }
    : { id: config.microsoftId, secret: config.microsoftSecret }

/** Whether a provider is set up; the page offers only those. */
export function isConfigured(config: CloudConfig, provider: CloudProvider): boolean {
  const { id, secret } = credentials(config, provider)
  return config.key.length >= 32 && id !== '' && secret !== ''
}

// --- Sealed cookies ---

const keyOf = (key: string) => createHash('sha256').update(key).digest()

/** Encrypts a value for a cookie; `purpose` stops one cookie passing for another. */
export function seal(value: unknown, key: string, purpose: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', keyOf(key), iv).setAAD(Buffer.from(purpose))
  const body = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url')
}

/** Null when it was changed, or sealed for something else. */
export function unseal(text: string | undefined, key: string, purpose: string): unknown {
  try {
    const bytes = Buffer.from(text ?? '', 'base64url')
    const plain = createDecipheriv('aes-256-gcm', keyOf(key), bytes.subarray(0, 12), {
      authTagLength: 16,
    })
      .setAAD(Buffer.from(purpose))
      .setAuthTag(bytes.subarray(12, 28))
    return JSON.parse(plain.update(bytes.subarray(28), undefined, 'utf8') + plain.final('utf8'))
  } catch {
    return null
  }
}

// --- Sign-in ---

/** What the browser holds while the reader is away signing in. */
export interface Attempt {
  provider: CloudProvider
  state: string
  verifier: string
  /** After this, in ms, it no longer counts. */
  until: number
}
export const ATTEMPT_SECONDS = 600

export function newAttempt(provider: CloudProvider, now: number): Attempt {
  const random = () => randomBytes(32).toString('base64url')
  return { provider, state: random(), verifier: random(), until: now + ATTEMPT_SECONDS * 1000 }
}

/** Whether a reply belongs to the sign-in this browser started. */
export function isReplyTo(
  attempt: Attempt | null,
  provider: CloudProvider,
  state: unknown,
  now: number,
): attempt is Attempt {
  if (!attempt || attempt.provider !== provider || !(now < attempt.until)) return false
  if (typeof state !== 'string') return false
  const [a, b] = [Buffer.from(state), Buffer.from(attempt.state)]
  return a.length === b.length && timingSafeEqual(a, b)
}

export function authorizeUrl(config: CloudConfig, attempt: Attempt, redirect: string): string {
  const { authorize, scope, extra } = PROVIDERS[attempt.provider]
  return `${authorize}?${new URLSearchParams({
    client_id: credentials(config, attempt.provider).id,
    redirect_uri: redirect,
    response_type: 'code',
    scope,
    state: attempt.state,
    code_challenge: createHash('sha256').update(attempt.verifier).digest('base64url'),
    code_challenge_method: 'S256',
    ...extra,
  })}`
}

export interface Tokens {
  access: string
  /** Seconds. */
  expiresIn: number
  /** The lasting sign-in, when a new one was given. */
  refresh?: string
}

/** `refused`: the provider says no, so asking again will not help. */
export type TokenResult = Tokens | 'refused' | 'failed'

async function askTokens(
  config: CloudConfig,
  provider: CloudProvider,
  form: Record<string, string>,
  fetchImpl: typeof fetch,
): Promise<TokenResult> {
  const { token, needs } = PROVIDERS[provider]
  const { id, secret } = credentials(config, provider)
  try {
    const response = await fetchImpl(token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({ client_id: id, client_secret: secret, ...form }).toString(),
      signal: AbortSignal.timeout(8000),
    })
    const answer = (await response.json()) as Record<string, unknown>
    if (!response.ok) {
      // The code alone: it names no one and holds no token.
      console.error('cloud: no token', provider, response.status, answer.error)
      return answer.error === 'invalid_grant' || answer.error === 'interaction_required'
        ? 'refused'
        : 'failed'
    }
    // The reader may have left the one permission unticked.
    if (!String(answer.scope ?? '').toLowerCase().includes(needs)) return 'refused'
    if (typeof answer.access_token !== 'string') return 'failed'
    return {
      access: answer.access_token,
      expiresIn: Number(answer.expires_in) || 3600,
      ...(typeof answer.refresh_token === 'string' ? { refresh: answer.refresh_token } : {}),
    }
  } catch {
    return 'failed'
  }
}

export const tradeCode = (
  config: CloudConfig,
  attempt: Attempt,
  code: string,
  redirect: string,
  fetchImpl: typeof fetch = fetch,
) =>
  askTokens(
    config,
    attempt.provider,
    {
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirect,
      code_verifier: attempt.verifier,
    },
    fetchImpl,
  )

export const renewTokens = (
  config: CloudConfig,
  provider: CloudProvider,
  refresh: string,
  fetchImpl: typeof fetch = fetch,
) => askTokens(config, provider, { grant_type: 'refresh_token', refresh_token: refresh }, fetchImpl)
