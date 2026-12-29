import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import type { FeedbackItem } from '@wsb/data/feedback'
import FeedbackList from './FeedbackList.vue'

// specs/feedback/spec.md — organism: the messages already sent.
const item = (number: number, extra: Partial<FeedbackItem> = {}): FeedbackItem => ({
  title: 'Waktu Asar lewat tiga minit', kind: 'bug', status: 'open',
  // Past midnight in Brunei already.
  createdAt: '2026-12-27T16:57:50Z',
  url: `https://github.com/lordsayur/wsb/issues/${number}`, ...extra,
})

const meta: Meta<typeof FeedbackList> = {
  title: 'Organisms/FeedbackList',
  component: FeedbackList,
  args: {
    state: 'ready',
    items: [
      item(8),
      item(7, { title: 'Tambah widget', kind: 'idea', status: 'done' }),
      item(6, { title: 'شكرًا', kind: 'other', status: 'closed' }),
    ],
    allHref: 'https://github.com/lordsayur/wsb/issues',
    onRetry: fn(),
  },
}
export default meta
type Story = StoryObj<typeof FeedbackList>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const links = within(canvas.getByRole('list')).getAllByRole('link')
    await expect(links).toHaveLength(3)
    await expect(links[0]).toHaveAttribute('href', 'https://github.com/lordsayur/wsb/issues/8')
    await expect(links[0]).toHaveTextContent(/Pepijat · .*28 Disember 2026.*Terbuka/)
    await expect(links[1]).toHaveTextContent(/Cadangan.*Selesai/)
    await expect(links[2]).toHaveTextContent(/Lain-lain.*Ditutup/)
  },
}

export const Loading: Story = {
  args: { state: 'loading', items: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('status')).toBeInTheDocument()
    await expect(canvas.queryByRole('link')).toBeNull()
  },
}

export const Empty: Story = {
  args: { items: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Belum ada maklum balas.')).toBeVisible()
  },
}

export const Failed: Story = {
  args: { state: 'failed', items: [] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Cuba lagi' }))
    await expect(args.onRetry).toHaveBeenCalled()
    await expect(canvas.getByRole('link')).toHaveAttribute('href', args.allHref)
  },
}

export const LongAndHostileTitles: Story = {
  args: {
    items: [
      item(1, { title: 'a'.repeat(120) }),
      item(2, { title: '<img src=x onerror=alert(1)>' }),
    ],
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('<img src=x onerror=alert(1)>')).toBeVisible()
    await expect(canvasElement.querySelector('img')).toBeNull()
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth)
  },
}
