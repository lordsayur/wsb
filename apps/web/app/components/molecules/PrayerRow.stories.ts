import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import PrayerRow from './PrayerRow.vue'

// specs/web/spec.md — molecule: one stop on Today's timeline.
const meta: Meta<typeof PrayerRow> = {
  title: 'Molecules/PrayerRow',
  component: PrayerRow,
  decorators: [() => ({ template: '<ol style="padding: 0"><story /></ol>' })],
}
export default meta

type Story = StoryObj<typeof PrayerRow>

export const Later: Story = {
  args: { label: 'Subuh', time: '04:50' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Subuh')).toBeVisible()
    await expect(canvas.getByText('04:50')).toBeVisible()
    await expect(canvas.getByRole('listitem')).not.toHaveAttribute('aria-current')
  },
}

export const Current: Story = {
  args: { label: 'Zuhur', time: '12:05', state: 'current', note: 'Sedang berlangsung' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('listitem')).toHaveAttribute('aria-current', 'time')
    await expect(canvas.getByText('Sedang berlangsung')).toBeVisible()
  },
}

export const Past: Story = {
  args: { label: 'Imsak', time: '04:39', state: 'past' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('listitem')).toHaveClass('is-past')
  },
}
