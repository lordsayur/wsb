// specs/personal-data/spec.md — `GET /api/cloud`: which clouds can be connected.
import { CLOUD_PROVIDERS } from '@wsb/data/cloud'
import { isConfigured } from '../../utils/cloudAuth'
import { cloudConfig, neverCache } from '../../utils/cloudCookies'

export default defineEventHandler((event) => {
  neverCache(event)
  const config = cloudConfig(event)
  return { providers: CLOUD_PROVIDERS.filter((provider) => isConfigured(config, provider)) }
})
