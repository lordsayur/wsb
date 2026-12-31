import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, waitFor, within } from '@storybook/test'
import SaveNotice from './SaveNotice.vue'

// specs/mosques/spec.md — molecule: saved, or not.
const meta: Meta<typeof SaveNotice> = {
  title: 'Molecules/SaveNotice',
  component: SaveNotice,
  args: { message: 'Disimpan.', failed: false, onClose: fn() },
}
export default meta
type Story = StoryObj<typeof SaveNotice>

export const Saved: Story = {
  play: async ({ canvasElement, args }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('Disimpan.')
    await expect(within(canvasElement).queryByRole('button')).toBeNull()
    await waitFor(() => expect(args.onClose).toHaveBeenCalledOnce(), { timeout: 4000 })
  },
}
export const Failed: Story = {
  args: { message: 'Tidak berjaya. Cuba lagi.', failed: true },
  play: async ({ canvasElement, args }) => {
    await expect(args.onClose).not.toHaveBeenCalled()
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Tutup' }))
    await expect(args.onClose).toHaveBeenCalledOnce()
  },
}
export const Nothing: Story = { args: { message: '' } }
