import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import { eveningAt, skyAt } from '@wsb/core/moon'
import { skyFrame } from '~/utils/moon'
import MoonSky from './MoonSky.vue'

// specs/moon-sighting/spec.md — molecule: the western sky at one moment.
const { sky, moonset } = eveningAt('tanjungBatu', '2027-01-08')
const late = eveningAt('tanjungBatu', '2027-01-10').sky

const meta: Meta<typeof MoonSky> = {
  title: 'Molecules/MoonSky',
  component: MoonSky,
  args: { sky, frame: skyFrame(sky), label: 'Langit barat', minimum: '3.0°' },
  decorators: [() => ({ template: '<div style="max-inline-size: 30rem"><story /></div>' })],
}
export default meta
type Story = StoryObj<typeof MoonSky>

export const AtSunset: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('img', { name: 'Langit barat' })).toBeVisible()
    await expect(canvas.getByText('Bulan')).toBeVisible()
    await expect(canvas.getByText('3.0°')).toBeVisible()
  },
}
export const MoonHasSet: Story = {
  args: { sky: skyAt('tanjungBatu', new Date(moonset.getTime() + 5 * 60_000)) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText('Bulan')).toBeNull()
    await expect(canvasElement.querySelector('[data-moon]')).toBeNull()
  },
}
/** Two evenings later the moon is high: the view takes in more of the sky. */
export const HighMoon: Story = {
  args: { sky: late, frame: skyFrame(late) },
  play: async ({ canvasElement }) => {
    const view = canvasElement.querySelector('svg')!.getBoundingClientRect()
    const moon = canvasElement.querySelector('[data-moon]')!.getBoundingClientRect()
    await expect(moon.top).toBeGreaterThanOrEqual(view.top)
  },
}
/** Facing west, north stays on the right, whatever way the text runs. */
export const RightToLeft: Story = {
  decorators: [() => ({ template: '<div dir="rtl" style="max-inline-size: 30rem"><story /></div>' })],
  play: async ({ canvasElement }) => {
    const moon = canvasElement.querySelector('[data-moon]')!.getBoundingClientRect()
    const sun = canvasElement.querySelector('.sun')!.getBoundingClientRect()
    await expect(moon.left > sun.left).toBe(sky.moon.azimuth > sky.sun.azimuth)
  },
}
