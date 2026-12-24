import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import PrayerTimeList from './PrayerTimeList.vue'

// specs/web/spec.md — organism: Today's timeline, without the entry on the card.
const day = [
  { prayer: 'imsak', label: 'Imsak', time: '04:41', state: 'past' as const },
  { prayer: 'subuh', label: 'Subuh', time: '04:50', state: 'past' as const },
  { prayer: 'syuruk', label: 'Syuruk', time: '06:05', state: 'past' as const },
  { prayer: 'doha', label: 'Dhuha', time: '06:32', state: 'past' as const },
  { prayer: 'zuhur', label: 'Zuhur', time: '12:05', state: 'current' as const },
  { prayer: 'asar', label: 'Asar', time: '15:20', state: 'next' as const },
  { prayer: 'maghrib', label: 'Maghrib', time: '18:10', state: 'later' as const },
  { prayer: 'isyak', label: 'Isyak', time: '19:20', state: 'later' as const },
]

const meta: Meta<typeof PrayerTimeList> = {
  title: 'Organisms/PrayerTimeList',
  component: PrayerTimeList,
  args: {
    rows: day,
    label: 'Waktu sembahyang hari ini',
    nextLabel: 'Seterusnya',
    featured: 'zuhur',
  },
}
export default meta

type Story = StoryObj<typeof PrayerTimeList>

export const Ready: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Seven rows: Zuhur leads the card, so it is not repeated.
    await expect(canvas.getAllByRole('listitem')).toHaveLength(7)
    await expect(canvas.queryByText('Zuhur')).toBeNull()
    const next = canvasElement.querySelectorAll('.is-next')
    await expect(next).toHaveLength(1)
    await expect(next[0]).toHaveTextContent('Asar')
    await expect(next[0]).toHaveTextContent('Seterusnya')
  },
}

export const Loading: Story = {
  args: { rows: day.map((row) => ({ ...row, time: '', state: 'later' as const })) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByText('--:--')).toHaveLength(7)
  },
}
