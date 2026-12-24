import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import PrayerCard from './PrayerCard.vue'

// specs/web/spec.md — molecule: Today's one strong card.
const zuhur = { prayer: 'zuhur', label: 'Sedang berlangsung', name: 'Zuhur', time: '12:21', note: '' }
const asar = { prayer: 'asar', label: 'Seterusnya', name: 'Asar', time: '15:42', note: '2 jam 10 minit lagi' }

const meta: Meta<typeof PrayerCard> = {
  title: 'Molecules/PrayerCard',
  component: PrayerCard,
  args: { lead: zuhur, upNext: asar, elapsedShare: 0.4 },
}
export default meta

type Story = StoryObj<typeof PrayerCard>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.name')).toHaveTextContent('Zuhur')
    const next = canvasElement.querySelector('.next')
    await expect(next).toHaveTextContent('Seterusnya Asar 15:42')
    await expect(next).toHaveTextContent('2 jam 10 minit lagi')
    const fill = canvasElement.querySelector<HTMLElement>('.fill')!
    await expect(fill.style.getPropertyValue('--share')).toBe('0.4')
  },
}

// For twenty minutes the entry says how long ago it began; the countdown stays.
export const JustStarted: Story = {
  args: { lead: { ...zuhur, note: '5 minit 12 saat lalu' }, elapsedShare: 0.02 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('5 minit 12 saat lalu')).toBeVisible()
    await expect(canvas.getByText('2 jam 10 minit lagi')).toBeVisible()
  },
}

export const Soon: Story = {
  args: { upNext: { ...asar, note: '9 minit 12 saat lagi' }, soon: true, elapsedShare: 0.95 },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.prayer-card')).toHaveClass('soon')
  },
}

// After midnight nothing is running yet, so the next entry leads.
export const BeforeFirstEntry: Story = {
  args: {
    lead: { prayer: 'imsak', label: 'Seterusnya', name: 'Imsak', time: '04:51', note: '3 jam 20 minit lagi' },
    upNext: null,
    elapsedShare: 0,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvasElement.querySelector('.name')).toHaveTextContent('Imsak')
    await expect(canvas.getAllByText('3 jam 20 minit lagi')).toHaveLength(1)
  },
}

export const Loading: Story = {
  args: { lead: { ...asar, time: '', note: '' }, upNext: null, elapsedShare: 0 },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('--:--')).toBeVisible()
  },
}

// The longest labels on the narrowest phone wrap, never spill.
export const NarrowMalay: Story = {
  args: {
    lead: { prayer: 'maghrib', label: 'Sedang berlangsung', name: 'Maghrib', time: '18:15', note: '14 minit 52 saat lalu' },
    upNext: { prayer: 'isyak', label: 'Seterusnya', name: 'Isyak', time: '19:30', note: '59 minit lagi' },
  },
  decorators: [() => ({ template: '<div style="inline-size: 20rem"><story /></div>' })],
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector('.prayer-card')!
    await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth)
  },
}
