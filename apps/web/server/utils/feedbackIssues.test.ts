import { describe, expect, it, vi } from 'vitest'
import { issueContent } from '@wsb/data/feedback'
import { readFeedback } from './feedbackIssues'

// specs/feedback/spec.md — the server's read of the filed feedback.
const issue = {
  ...issueContent(
    {
      kind: 'idea', title: 'Add a widget', body: 'On the lock screen.', page: '', version: '4.1.0',
      locale: 'en', attachments: [],
    },
    { repo: 'lordsayur/wsb' },
  ),
  state: 'open',
  created_at: '2026-12-27T16:57:50Z',
  html_url: 'https://github.com/lordsayur/wsb/issues/9',
}
const answering = (body: unknown, status = 200) =>
  vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => Response.json(body, { status }))
const authorization = (mock: ReturnType<typeof answering>) =>
  new Headers(mock.mock.calls[0]?.[1]?.headers).get('Authorization')

describe('readFeedback', () => {
  it('lists the feedback, with the token when there is one', async () => {
    const withToken = answering([issue])
    expect(await readFeedback({ repo: 'lordsayur/wsb', token: 'secret' }, withToken))
      .toMatchObject([{ title: 'Add a widget', kind: 'idea', status: 'open' }])
    expect(authorization(withToken)).toBe('Bearer secret')
    const without = answering([])
    expect(await readFeedback({ repo: 'lordsayur/wsb', token: '' }, without)).toEqual([])
    expect(authorization(without)).toBeNull()
  })

  it('throws rather than call a failure an empty list', async () => {
    for (const mock of [answering({}, 403), answering([], 500), answering({ message: 'odd' })]) {
      await expect(readFeedback({ repo: 'lordsayur/wsb', token: '' }, mock)).rejects.toThrow()
    }
  })
})
