import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import ActivityDays from './ActivityDays.vue'
import type { ActivityItem } from '~/utils/mosques'

// specs/mosques/spec.md — molecule: activities under their days.
const item = (key: string, title: string, extra: Partial<ActivityItem> = {}): ActivityItem => ({
  key,
  title,
  details: '',
  time: '19:30 – 21:00',
  weekly: false,
  mosque: { name: 'Masjid Kampong Beribi', to: '/mosques/beribi', photo: '', avatar: '' },
  ...extra,
})

const meta: Meta<typeof ActivityDays> = {
  title: 'Molecules/ActivityDays',
  component: ActivityDays,
  args: {
    days: [
      {
        date: '2026-12-30',
        title: 'Hari ini',
        items: [
          item('1', 'Kelas Al-Quran dewasa', { weekly: true, details: 'Bawa Al-Quran sendiri.\nTerbuka kepada semua.' }),
          item('2', 'Ceramah perdana', { time: 'Selepas Isyak' }),
        ],
      },
      { date: '2026-12-31', title: 'Esok', items: [item('3', 'Bacaan Yaa Siin')] },
    ],
  },
}
export default meta
type Story = StoryObj<typeof ActivityDays>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3)
    await expect(canvas.getByRole('heading', { name: 'Esok' })).toBeVisible()
    await expect(canvas.queryByRole('link')).toBeNull()
    await expect(canvas.queryByText('Setiap minggu')).toBeNull()
  },
}
export const WithMosque: Story = {
  args: { withMosque: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByRole('link')[0]).toHaveAttribute('href', '/mosques/beribi')
  },
}
export const WithDetails: Story = {
  args: { withDetails: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Setiap minggu')).toBeVisible()
    await expect(within(canvasElement).getByText(/Terbuka kepada semua/)).toBeVisible()
  },
}
export const LongText: Story = {
  args: {
    withMosque: true,
    days: [
      {
        date: '2026-12-30',
        title: 'Hari ini',
        items: [
          item('1', `Majlis ${'panjang'.repeat(20)}`, {
            mosque: {
              name: 'Masjid Duli Pengiran Muda Mahkota Pengiran Muda Haji Al-Muhtadee Billah',
              to: '/mosques/x',
              photo: '/patterns/lattice-light.webp',
              avatar: '/patterns/lattice-light.webp',
            },
          }),
        ],
      },
    ],
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth)
  },
}
