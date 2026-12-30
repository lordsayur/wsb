// specs/personal-data/spec.md — `GET /api/cloud/<provider>/connect`: off to sign in.
import { isCloudProvider } from '@wsb/data/cloud'
import { authorizeUrl, isConfigured, newAttempt } from '../../../utils/cloudAuth'
import { cloudConfig, keepAttempt, neverCache, redirectOf } from '../../../utils/cloudCookies'

export default defineEventHandler((event) => {
  neverCache(event)
  const provider = getRouterParam(event, 'provider')
  const config = cloudConfig(event)
  if (!isCloudProvider(provider) || !isConfigured(config, provider)) {
    throw createError({ statusCode: 404 })
  }
  const attempt = newAttempt(provider, Date.now())
  keepAttempt(event, attempt)
  return sendRedirect(event, authorizeUrl(config, attempt, redirectOf(event, provider)))
})
