// specs/personal-data/spec.md — `POST /api/cloud/token`: a short-lived key to the
// app's own cloud folder, for the page to sync with.
import { isConfigured, renewTokens } from '../../utils/cloudAuth'
import {
  cloudConfig,
  dropSignIn,
  keepSignIn,
  neverCache,
  readSignIn,
  refuseOtherSites,
} from '../../utils/cloudCookies'

export default defineEventHandler(async (event) => {
  neverCache(event)
  refuseOtherSites(event)
  const config = cloudConfig(event)
  const signIn = readSignIn(event)
  if (!signIn || !isConfigured(config, signIn.provider)) {
    setResponseStatus(event, 401)
    return { ok: false }
  }
  const tokens = await renewTokens(config, signIn.provider, signIn.refresh)
  if (tokens === 'refused') {
    dropSignIn(event)
    setResponseStatus(event, 401)
    return { ok: false }
  }
  if (tokens === 'failed') {
    setResponseStatus(event, 502)
    return { ok: false }
  }
  keepSignIn(event, { ...signIn, refresh: tokens.refresh ?? signIn.refresh })
  return { ok: true, provider: signIn.provider, token: tokens.access, expiresIn: tokens.expiresIn }
})
