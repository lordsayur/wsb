import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import HoursOwnerFields from './HoursOwnerFields.vue'

// specs/mosques/spec.md — molecule: opening hours and owner of a mosque not listed yet.
const meta: Meta<typeof HoursOwnerFields> = {
  title: 'Molecules/HoursOwnerFields',
  component: HoursOwnerFields,
  args: { opens: '', closes: '', privatelyOwned: false, 'onUpdate:privatelyOwned': fn() },
}
export default meta
type Story = StoryObj<typeof HoursOwnerFields>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('radio', { name: 'Kerajaan' })).toBeChecked()
    await userEvent.click(canvas.getByRole('radio', { name: 'Persendirian' }))
    await expect(args['onUpdate:privatelyOwned']).toHaveBeenCalledWith(true)
  },
}
export const Filled: Story = { args: { opens: '04:30', closes: '21:30', privatelyOwned: true } }
