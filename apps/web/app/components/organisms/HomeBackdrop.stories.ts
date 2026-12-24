import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, waitFor } from '@storybook/test'
import HomeBackdrop from './HomeBackdrop.vue'

// specs/web/spec.md — organism: what stands behind the home deck. `clientOnly`
// opts into the real slot, so the Three.js scene mounts; without WebGL the CSS
// bands are the fallback.
const meta: Meta<typeof HomeBackdrop> = {
  title: 'Organisms/HomeBackdrop',
  component: HomeBackdrop,
  decorators: [
    () => ({ template: '<div style="position: relative; block-size: 100vh"><story /></div>' }),
  ],
  args: { background: 'wall' },
}
export default meta

type Story = StoryObj<typeof HomeBackdrop>

const scene = async (root: HTMLElement) => {
  await waitFor(() => expect(root.querySelector('.wall canvas')).toBeTruthy(), { timeout: 10_000 })
  return root.querySelector('.wall-scene')!
}

// Before the scene (or where it never comes) the flat bands stand in.
export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.band-top')).toBeTruthy()
    await expect(canvasElement.querySelector('.band-bottom')).toBeTruthy()
    await expect(canvasElement.querySelector('.home-backdrop')).toHaveAttribute('aria-hidden', 'true')
  },
}

export const Aurora: Story = {
  args: { background: 'aurora' },
  parameters: { clientOnly: true },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.wall')).toBeNull()
  },
}

// The wall's light follows the clock: sun by day, a hanging lamp by night, the
// moon with the lamp off. The hour is pinned so each run looks the same.
export const WallMorning: Story = {
  args: { hour: 9 },
  parameters: { clientOnly: true },
  play: async ({ canvasElement }) => {
    await expect(await scene(canvasElement)).toHaveAttribute('data-light', 'sun')
  },
}

export const WallNight: Story = {
  args: { hour: 21 },
  parameters: { clientOnly: true },
  play: async ({ canvasElement }) => {
    const wall = await scene(canvasElement)
    await expect(wall).toHaveAttribute('data-light', 'moon')
    await expect(wall).toHaveAttribute('data-night-light', 'on')
  },
}

export const WallNightLampOff: Story = {
  args: { hour: 21, nightLightOn: false, nightUnlit: true },
  parameters: { clientOnly: true },
  play: async ({ canvasElement }) => {
    await expect(await scene(canvasElement)).toHaveAttribute('data-night-light', 'off')
    await expect(canvasElement.querySelector('.home-backdrop')).toHaveClass('night-unlit')
  },
}

// Hidden behind another slide, or while a slide is dragged: the scene stays.
export const Paused: Story = {
  args: { hour: 9, paused: true },
  parameters: { clientOnly: true },
  play: async ({ canvasElement }) => {
    await scene(canvasElement)
  },
}
