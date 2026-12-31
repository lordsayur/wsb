import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import EditorRequests from './EditorRequests.vue'

// specs/mosques/spec.md — organism: who asks to manage a mosque.
const item = { id: 'r1', name: 'Ali', email: 'ali@example.com', note: 'Bilal', mosque: 'Masjid Kampong Beribi', privatelyOwned: false, proofs: ['PDF', 'JPG', 'PNG'] }
const meta: Meta<typeof EditorRequests> = {
  title: 'Organisms/EditorRequests',
  component: EditorRequests,
  args: {
    items: [item, { ...item, id: 'r2', name: 'Nama '.repeat(16), email: `${'panjang'.repeat(12)}@example.com`, note: '', privatelyOwned: true, proofs: [] }],
    onApprove: fn(),
    onDecline: fn(),
    onOpen: fn(),
  },
}
export default meta
type Story = StoryObj<typeof EditorRequests>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Masjid Kampong Beribi · Kerajaan')).toBeVisible()
    await expect(canvas.getByText('Masjid Kampong Beribi · Persendirian')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Dokumen 2 (JPG)' }))
    await expect(args.onOpen).toHaveBeenCalledWith('r1', 1)
    await expect(canvas.getByText('Tiada dokumen')).toBeVisible()
    await userEvent.click(canvas.getAllByRole('button', { name: 'Luluskan' })[0]!)
    await expect(args.onApprove).toHaveBeenCalledWith('r1')
    await userEvent.click(canvas.getAllByRole('button', { name: 'Tolak' })[1]!)
    await expect(args.onDecline).toHaveBeenCalledWith('r2')
  },
}
/** Under the mosque it is about, which needs no naming. */
export const OfOneMosque: Story = {
  args: { items: [{ ...item, mosque: undefined }] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Kerajaan')).toBeVisible()
  },
}
export const Busy: Story = { args: { busy: true } }
