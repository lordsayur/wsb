// specs/personal-data/spec.md — `GET /api/cloud/<provider>/callback`: back from
// signing in. Only the reply to a sign-in this browser started counts.
import { isCloudProvider } from '@wsb/data/cloud'
import { isConfigured, isReplyTo, tradeCode } from '../../../utils/cloudAuth'
import {
  cloudConfig,
  keepSignIn,
  neverCache,
  redirectOf,
  takeAttempt,
} from '../../../utils/cloudCookies'

export default defineEventHandler(async (event) => {
  neverCache(event)
  setResponseHeader(event, 'Referrer-Policy', 'no-referrer')
  const provider = getRouterParam(event, 'provider')
  const config = cloudConfig(event)
  if (!isCloudProvider(provider) || !isConfigured(config, provider)) {
    throw createError({ statusCode: 404 })
  }
  const back = (result: string) => sendRedirect(event, `/your-data?cloud=${result}`)
  const { code, state, error } = getQuery(event)
  const attempt = takeAttempt(event)
  if (!isReplyTo(attempt, provider, state, Date.now())) return back('failed')
  if (error || typeof code !== 'string') return back('cancelled')

  const tokens = await tradeCode(config, attempt, code, redirectOf(event, provider))
  if (tokens === 'refused') return back('cancelled')
  if (tokens === 'failed' || !tokens.refresh) return back('failed')
  keepSignIn(event, { provider, refresh: tokens.refresh })
  return back(provider)
})
