import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import ResetChoice from './ResetChoice.vue'

// specs/tasbih/spec.md — molecule: where a reset goes.
const meta: Meta<typeof ResetChoice> = {
  title: 'Molecules/ResetChoice',
  component: ResetChoice,
  args: {
    show: true,
    choices: [
      { to: 'limit', index: 2, total: 66, name: 'اللهُ أَكْبَرُ' },
      { to: 'previous', index: 1, total: 33, name: 'الْحَمْدُ لِلّٰهِ' },
      { to: 'start', index: 0, total: 0, name: 'سُبْحَانَ اللهِ' },
    ],
    onChoose: fn(),
    onClose: fn(),
  },
}
export default meta
type Story = StoryObj<typeof ResetChoice>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: /^Kembali ke/ }))
    await expect(args.onChoose).toHaveBeenCalledWith(33)
    await userEvent.click(canvas.getByRole('button', { name: 'Batal' }))
    await expect(args.onClose).toHaveBeenCalled()
  },
}
export const LongNames: Story = {
  args: { choices: [{ to: 'limit', index: 1, total: 9, name: 'Zikirpanjang'.repeat(5) }, { to: 'start', index: 0, total: 0, name: '' }] },
}
export const Hidden: Story = {
  args: { show: false },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('dialog')).not.toHaveAttribute('open')
  },
}
