import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import HomeDates from './HomeDates.vue'
import type { DateItem } from '~/utils/importantDates'

// specs/web/spec.md — organism: page two of the summary slide, every state.
const item = (day: string, name: string, extra: Partial<DateItem> = {}): DateItem => ({
  key: name,
  date: `2027-02-${day.padStart(2, '0')}`,
  day,
  weekday: 'Isn',
  name,
  range: '',
  hijri: '1 Ramadan 1448 H',
  about: '',
  daysOff: '',
  tags: [{ id: 'holiday', label: 'Cuti umum' }],
  ...extra,
})

const meta: Meta<typeof HomeDates> = {
  title: 'Organisms/HomeDates',
  component: HomeDates,
  args: {
    state: 'ready',
    title: 'Februari 2027',
    items: [
      item('6', 'Tahun Baru Cina', { past: true }),
      item('8', 'Ramadan', { range: '8 Feb – 9 Mac' }),
      item('23', 'Hari Kebangsaan'),
    ],
    stale: false,
    background: 'aurora',
    onRetry: fn(),
  },
  render: (args) => ({
    components: { HomeDates },
    setup: () => ({ args }),
    template: '<HomeDates v-bind="args"><a href="#all">Semua hari istimewa</a></HomeDates>',
  }),
}
export default meta

type Story = StoryObj<typeof HomeDates>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const page = within(canvasElement).getByRole('region', { name: 'Februari 2027' })
    await expect(within(page).getAllByRole('listitem').length).toBeGreaterThanOrEqual(3)
    await expect(within(page).getByRole('link', { name: 'Semua hari istimewa' })).toBeVisible()
    // Only the date already over is muted.
    await expect(canvasElement.querySelectorAll('.row.past')).toHaveLength(1)
  },
}

// Over a pattern the shared rows take that drawing's ink, not the theme's.
export const OnPattern: Story = {
  args: { background: 'tenunan' },
  play: async ({ canvasElement }) => {
    const root = document.documentElement
    const before = root.dataset.theme
    const names = canvasElement.querySelectorAll('.name')
    root.dataset.theme = 'dark'
    await expect(names[0]).toHaveStyle({ color: 'rgb(185, 174, 143)' })
    await expect(names[1]).toHaveStyle({ color: 'rgb(239, 229, 201)' })
    root.dataset.theme = 'light'
    await expect(names[1]).toHaveStyle({ color: 'rgb(35, 64, 47)' })
    if (before) root.dataset.theme = before
    else delete root.dataset.theme
  },
}

export const Offline: Story = {
  args: { stale: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('status')).toBeVisible()
    await expect(canvas.getByText('Hari Kebangsaan')).toBeVisible()
  },
}

export const EmptyMonth: Story = {
  args: { items: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Tiada hari istimewa pada bulan ini.')).toBeVisible()
    await expect(canvas.queryByRole('list')).toBeNull()
  },
}

export const Loading: Story = {
  args: { state: 'loading', items: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('Memuatkan…')
  },
}

export const Unavailable: Story = {
  args: { state: 'unavailable', items: [] },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Cuba lagi' }))
    await expect(args.onRetry).toHaveBeenCalledOnce()
  },
}
