import type { Meta, StoryObj } from '@storybook/vue3'
import { expect } from '@storybook/test'
import NightLightControls from './NightLightControls.vue'

// specs/web/spec.md — molecule: the summary wall's night light choice, on or
// off. Follows the app's theme by default; this is the explicit override.
const meta: Meta<typeof NightLightControls> = {
  title: 'Molecules/NightLightControls',
  component: NightLightControls,
  args: {
    label: 'Lampu malam',
    nightLight: 'on',
    options: [
      { value: 'on', label: 'Hidup' },
      { value: 'off', label: 'Mati' },
    ],
  },
}
export default meta

type Story = StoryObj<typeof NightLightControls>

export const On: Story = {
  play: async ({ canvasElement }) => {
    const buttons = canvasElement.querySelectorAll('button')
    await expect(buttons[0]).toHaveAttribute('aria-pressed', 'true')
    await expect(buttons[1]).toHaveAttribute('aria-pressed', 'false')
  },
}

export const Off: Story = {
  args: { nightLight: 'off' },
  play: async ({ canvasElement }) => {
    const buttons = canvasElement.querySelectorAll('button')
    await expect(buttons[0]).toHaveAttribute('aria-pressed', 'false')
    await expect(buttons[1]).toHaveAttribute('aria-pressed', 'true')
  },
}
