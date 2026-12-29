// specs/feedback/spec.md — `GET /api/feedback`: the messages already filed. Read
// here and kept five minutes, so readers never use up GitHub's limit.
import { readFeedback } from '../utils/feedbackIssues'

const cached = defineCachedFunction(
  (repo: string, token: string) => readFeedback({ repo, token }),
  { name: 'feedback', maxAge: 300, swr: false, getKey: (repo: string) => repo },
)

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  try {
    const items = await cached(
      config.public.feedbackRepo as string,
      config.feedbackGithubToken as string,
    )
    setResponseHeader(event, 'Cache-Control', 'public, max-age=60, s-maxage=300')
    return { ok: true, items }
  } catch (cause) {
    console.error('feedback: the list could not be read', cause)
    setResponseHeader(event, 'Cache-Control', 'no-store')
    setResponseStatus(event, 502)
    return { ok: false, items: [] }
  }
})
