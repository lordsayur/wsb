import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import BackgroundControls from './BackgroundControls.vue'

// specs/web/spec.md — molecule: the summary backdrop choice. The star
// screen is the default.
const meta: Meta<typeof BackgroundControls> = {
  title: 'Molecules/BackgroundControls',
  component: BackgroundControls,
  args: {
    'onUpdate:background': fn(),
    label: 'Latar belakang',
    background: 'lattice',
    options: [
      { value: 'lattice', label: 'Kekisi bintang' },
      { value: 'tenunan', label: 'Kain tenunan' },
      { value: 'kipas', label: 'Kipas siling' },
      { value: 'mosaic', label: 'Mozek' },
      { value: 'zellij', label: 'Jubin zellij' },
      { value: 'aurora', label: 'Aurora' },
    ],
  },
}
export default meta

type Story = StoryObj<typeof BackgroundControls>

export const Pattern: Story = {
  play: async ({ canvasElement }) => {
    const buttons = canvasElement.querySelectorAll('button')
    await expect(buttons[0]).toHaveAttribute('aria-pressed', 'true')
    await expect(buttons[1]).toHaveAttribute('aria-pressed', 'false')
  },
}

export const Aurora: Story = {
  args: { background: 'aurora' },
  play: async ({ canvasElement }) => {
    const buttons = canvasElement.querySelectorAll('button')
    await expect(buttons[0]).toHaveAttribute('aria-pressed', 'false')
    await expect(buttons[5]).toHaveAttribute('aria-pressed', 'true')
  },
}

export const Picks: Story = {
  args: { theme: 'light' },
  play: async ({ canvasElement, args }) => {
    const option = within(canvasElement).getByRole('button', { name: 'Jubin zellij' })
    await expect(option.querySelector('img')).toHaveAttribute('src', '/patterns/thumb-zellij-light.webp')
    await userEvent.click(option)
    await expect(args['onUpdate:background']).toHaveBeenCalledWith('zellij')
  },
}
