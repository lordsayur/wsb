import { describe, expect, it, vi } from 'vitest'
import {
  authorizeUrl, isConfigured, isReplyTo, newAttempt, renewTokens, seal, tradeCode, unseal,
  type CloudConfig,
} from './cloudAuth'

// specs/personal-data/spec.md — the cloud sign-in.
const config: CloudConfig = {
  key: 'k'.repeat(32), googleId: 'gid', googleSecret: 'gsecret', microsoftId: 'mid', microsoftSecret: '',
}
const REDIRECT = 'https://wsb.example/api/cloud/google/callback'

describe('sealed cookies', () => {
  it('opens only what was sealed with this key for this purpose', () => {
    const text = seal({ refresh: 'r' }, config.key, 'a')
    expect(text).not.toContain('refresh')
    expect(unseal(text, config.key, 'a')).toEqual({ refresh: 'r' })
    expect(unseal(text, config.key, 'b')).toBeNull()
    expect(unseal(text, 'x'.repeat(32), 'a')).toBeNull()
    for (const bad of [undefined, '', 'abc', `${text.slice(0, -2)}AA`, text.slice(0, 20)]) {
      expect(unseal(bad, config.key, 'a')).toBeNull()
    }
  })
})

describe('sign-in', () => {
  it('needs a key and both parts of the credentials', () => {
    expect(isConfigured(config, 'google')).toBe(true)
    expect(isConfigured(config, 'microsoft')).toBe(false)
    expect(isConfigured({ ...config, key: 'short' }, 'google')).toBe(false)
  })

  it('asks for the app folder alone, and never sends the secret or the verifier', () => {
    const attempt = newAttempt('google', 0)
    const url = new URL(authorizeUrl(config, attempt, REDIRECT))
    expect(url.origin).toBe('https://accounts.google.com')
    expect(url.searchParams.get('scope')).toBe('https://www.googleapis.com/auth/drive.appdata')
    expect(url.searchParams.get('code_challenge_method')).toBe('S256')
    expect(url.href).not.toContain(attempt.verifier)
    expect(url.href).not.toContain('gsecret')
  })

  it('takes only the reply to its own attempt, in time', () => {
    const attempt = newAttempt('google', 1000)
    expect(isReplyTo(attempt, 'google', attempt.state, 2000)).toBe(true)
    expect(isReplyTo(attempt, 'google', attempt.state, 1000 + 600_000)).toBe(false)
    expect(isReplyTo(attempt, 'microsoft', attempt.state, 2000)).toBe(false)
    for (const state of [undefined, '', 'x', newAttempt('google', 0).state, [attempt.state]]) {
      expect(isReplyTo(attempt, 'google', state, 2000)).toBe(false)
    }
    expect(isReplyTo(null, 'google', 'x', 0)).toBe(false)
  })
})

describe('tokens', () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
  const answering = (body: unknown, status = 200) =>
    vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => Response.json(body, { status }))
  const good = {
    access_token: 'at', refresh_token: 'rt', expires_in: 3599,
    scope: 'https://www.googleapis.com/auth/drive.appdata',
  }

  it('trades a code, with its verifier', async () => {
    const attempt = newAttempt('google', 0)
    const mock = answering(good)
    expect(await tradeCode(config, attempt, 'c', REDIRECT, mock))
      .toEqual({ access: 'at', refresh: 'rt', expiresIn: 3599 })
    expect(String(mock.mock.calls[0]![1]!.body)).toContain(attempt.verifier)
  })

  it('tells a refusal from a failure, and logs no token', async () => {
    const renew = (mock: ReturnType<typeof answering>) => renewTokens(config, 'google', 'my-refresh', mock)
    expect(await renew(answering({ error: 'invalid_grant' }, 400))).toBe('refused')
    expect(await renew(answering({ error: 'server_error' }, 500))).toBe('failed')
    expect(await renew(answering({ ...good, scope: '' }))).toBe('refused')
    expect(await renew(vi.fn(async () => { throw new TypeError() }))).toBe('failed')
    expect(JSON.stringify(quiet.mock.calls)).not.toContain('my-refresh')
  })
})
