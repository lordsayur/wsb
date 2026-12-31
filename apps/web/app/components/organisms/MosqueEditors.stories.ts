import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import MosqueEditors from './MosqueEditors.vue'

// specs/mosques/spec.md — organism: who looks after a mosque.
const meta: Meta<typeof MosqueEditors> = {
  title: 'Organisms/MosqueEditors',
  component: MosqueEditors,
  args: { emails: ['imam@example.com'], busy: false, onAdd: fn(), onRemove: fn() },
}
export default meta
type Story = StoryObj<typeof MosqueEditors>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.type(canvas.getByLabelText('E-mel akaun Google'), 'bilal@example.com')
    await userEvent.click(canvas.getByRole('button', { name: 'Tambah penyunting' }))
    await expect(args.onAdd).toHaveBeenCalledWith('bilal@example.com')
    await userEvent.click(canvas.getByRole('button', { name: 'Buang imam@example.com' }))
    await expect(args.onRemove).toHaveBeenCalledWith('imam@example.com')
  },
}
export const Empty: Story = { args: { emails: [] } }
export const Busy: Story = { args: { busy: true } }
