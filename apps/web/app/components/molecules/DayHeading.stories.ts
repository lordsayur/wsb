import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import DayHeading from './DayHeading.vue'

// specs/web/spec.md — molecule: the heading Home and Today share.
const meta: Meta<typeof DayHeading> = {
  title: 'Molecules/DayHeading',
  component: DayHeading,
  args: {
    weekday: 'Khamis',
    dates: { masihi: '24 Disember 2026', hijri: '15 Rejab 1448' },
  },
}
export default meta

type Story = StoryObj<typeof DayHeading>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('heading', { name: 'Khamis' })).toBeVisible()
    await expect(canvas.queryByRole('status')).toBeNull()
  },
}

export const Loading: Story = {
  args: { status: 'Memuatkan…', busy: true, place: 'Brunei dan Muara' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('status')).toHaveTextContent('Memuatkan…')
    await expect(canvas.getByText('Brunei dan Muara')).toBeVisible()
  },
}
