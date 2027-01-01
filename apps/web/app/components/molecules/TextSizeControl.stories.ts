import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import TextSizeControl from './TextSizeControl.vue'

// specs/yasin-tahlil/spec.md — molecule: one step smaller or larger.
const meta: Meta<typeof TextSizeControl> = {
  title: 'Molecules/TextSizeControl',
  component: TextSizeControl,
  args: { modelValue: 1, steps: 5, 'onUpdate:modelValue': fn() },
}
export default meta
type Story = StoryObj<typeof TextSizeControl>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Besarkan teks' }))
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith(2)
    await userEvent.click(canvas.getByRole('button', { name: 'Kecilkan teks' }))
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith(0)
  },
}
export const Smallest: Story = {
  args: { modelValue: 0 },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Kecilkan teks' })).toBeDisabled()
  },
}
export const Largest: Story = {
  args: { modelValue: 4 },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Besarkan teks' })).toBeDisabled()
  },
}
