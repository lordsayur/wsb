// specs/feedback/spec.md — reads the feedback already filed, from GitHub.
import { feedbackList, type FeedbackItem } from '@wsb/data/feedback'

/** Throws when GitHub does not answer with the issues. */
export async function readFeedback(
  { repo, token }: { repo: string; token: string },
  fetchImpl: typeof fetch = fetch,
): Promise<FeedbackItem[]> {
  // ponytail: the newest 100 issues of any kind; page on if feedback gets
  // crowded out of them. The list links to GitHub for the rest.
  const response = await fetchImpl(
    `https://api.github.com/repos/${repo}/issues?state=all&per_page=100`,
    {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'wsb-feedback',
        // The repo is public: without a token it only allows fewer reads.
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: AbortSignal.timeout(8000),
    },
  )
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`)
  const issues: unknown = await response.json()
  if (!Array.isArray(issues)) throw new Error('GitHub sent no list')
  return feedbackList(issues)
}
