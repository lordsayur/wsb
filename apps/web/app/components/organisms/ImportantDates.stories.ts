import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import ImportantDates from './ImportantDates.vue'
import type { DateItem } from '~/utils/importantDates'

// specs/web/spec.md — organism: important dates, every state.
const item = (date: string, day: string, name: string): DateItem => ({
  key: name,
  date,
  day,
  weekday: 'Isn',
  name,
  range: '',
  hijri: '1 Ramadan 1448 H',
  about: '',
  daysOff: '',
  tags: [{ id: 'holiday', label: 'Cuti umum' }],
})

const meta: Meta<typeof ImportantDates> = {
  title: 'Organisms/ImportantDates',
  component: ImportantDates,
  args: {
    state: 'ready',
    stale: false,
    next: {
      name: 'Ramadan',
      when: '5 hari lagi',
      date: 'Isnin, 8 Februari 2027',
      hijri: '1 Ramadan 1448 H',
      tentative: 'Tertakluk kepada penglihatan anak bulan',
    },
    upcoming: [
      {
        month: '2027-02',
        title: 'Februari 2027',
        items: [
          item('2027-02-08', '8', 'Ramadan'),
          item('2027-02-23', '23', 'Hari Kebangsaan'),
        ],
      },
    ],
    earlier: [
      {
        month: '2027-01',
        title: 'Januari 2027',
        items: [item('2027-01-01', '1', 'Awal Tahun Masihi')],
      },
    ],
    onRetry: fn(),
  },
}
export default meta

type Story = StoryObj<typeof ImportantDates>

export const Ready: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const next = canvas.getByRole('region', { name: 'Seterusnya' })
    await expect(within(next).getByText('5 hari lagi')).toBeVisible()
    await expect(canvas.getByText('Hari Kebangsaan')).toBeVisible()
    // Past dates stay closed until asked for.
    await expect(canvas.getByText('Awal Tahun Masihi')).not.toBeVisible()
    await userEvent.click(canvas.getByText('Terdahulu pada tahun ini'))
    await expect(canvas.getByText('Awal Tahun Masihi')).toBeVisible()
  },
}

export const Offline: Story = {
  args: { stale: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('status')).toHaveTextContent('luar talian')
    await expect(canvas.getByText('Hari Kebangsaan')).toBeVisible()
  },
}

export const NothingLeft: Story = {
  args: { next: null, upcoming: [], earlier: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(/Tiada lagi tarikh/)).toBeVisible()
    await expect(canvas.queryByRole('region', { name: 'Seterusnya' })).toBeNull()
  },
}

export const Loading: Story = {
  args: { state: 'loading' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('status')).toBeInTheDocument()
    await expect(canvas.queryByText('Hari Kebangsaan')).toBeNull()
  },
}

export const Unavailable: Story = {
  args: { state: 'unavailable' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(/tidak dapat dimuatkan/)).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Cuba lagi' }))
    await expect(args.onRetry).toHaveBeenCalledTimes(1)
  },
}
