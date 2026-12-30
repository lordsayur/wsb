// specs/personal-data/spec.md — `POST /api/cloud/disconnect`: forgets the sign-in
// on this device. It is not withdrawn at the provider, which would sign out the
// reader's other devices too.
import { dropSignIn, neverCache, refuseOtherSites } from '../../utils/cloudCookies'

export default defineEventHandler((event) => {
  neverCache(event)
  refuseOtherSites(event)
  dropSignIn(event)
  return { ok: true }
})
