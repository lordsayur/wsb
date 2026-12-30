// specs/personal-data/spec.md — the two cookies of the cloud sign-in. Page code
// cannot read them, and they are sent to `/api/cloud` alone.
import type { H3Event } from 'h3'
import { isCloudProvider, type CloudProvider } from '@wsb/data/cloud'
import { ATTEMPT_SECONDS, seal, unseal, type Attempt, type CloudConfig } from './cloudAuth'

const ATTEMPT = 'wsb-cloud-attempt'
const SIGN_IN = 'wsb-cloud'
const BASE = { path: '/api/cloud', httpOnly: true, secure: true, sameSite: 'lax' } as const
/** The longest browsers keep a cookie; each renewal starts it again. */
const YEAR_SECONDS = 400 * 24 * 3600

export const cloudConfig = (event: H3Event) => useRuntimeConfig(event).cloud as CloudConfig

/** Where the provider sends the reader back to. */
export const redirectOf = (event: H3Event, provider: CloudProvider) =>
  `${getRequestURL(event, { xForwardedHost: true, xForwardedProto: true }).origin}/api/cloud/${provider}/callback`

export function keepAttempt(event: H3Event, attempt: Attempt) {
  setCookie(event, ATTEMPT, seal(attempt, cloudConfig(event).key, ATTEMPT), {
    ...BASE,
    maxAge: ATTEMPT_SECONDS,
  })
}

/** Read once: a reply cannot be used twice. */
export function takeAttempt(event: H3Event): Attempt | null {
  const attempt = unseal(getCookie(event, ATTEMPT), cloudConfig(event).key, ATTEMPT)
  deleteCookie(event, ATTEMPT, BASE)
  return attempt as Attempt | null
}

export interface SignIn {
  provider: CloudProvider
  refresh: string
}

export function keepSignIn(event: H3Event, signIn: SignIn) {
  setCookie(event, SIGN_IN, seal(signIn, cloudConfig(event).key, SIGN_IN), {
    ...BASE,
    maxAge: YEAR_SECONDS,
  })
}

export function readSignIn(event: H3Event): SignIn | null {
  const value = unseal(getCookie(event, SIGN_IN), cloudConfig(event).key, SIGN_IN) as SignIn | null
  return value && isCloudProvider(value.provider) && value.refresh ? value : null
}

export const dropSignIn = (event: H3Event) => deleteCookie(event, SIGN_IN, BASE)

/** Another site may not ask on the reader's behalf. */
export function refuseOtherSites(event: H3Event) {
  const from = getRequestHeader(event, 'sec-fetch-site')
  if (from && from !== 'same-origin') throw createError({ statusCode: 403 })
}

export const neverCache = (event: H3Event) => setResponseHeader(event, 'Cache-Control', 'no-store')
