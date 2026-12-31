import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import MosquePhotoField from './MosquePhotoField.vue'

// specs/mosques/spec.md — organism: a mosque's photo.
const meta: Meta<typeof MosquePhotoField> = {
  title: 'Organisms/MosquePhotoField',
  component: MosquePhotoField,
  args: { photo: '', name: 'Masjid Kampong Beribi', busy: false, onPick: fn(), onRemove: fn() },
}
export default meta
type Story = StoryObj<typeof MosquePhotoField>

export const Empty: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const file = new File(['x'], 'masjid.png', { type: 'image/png' })
    await userEvent.upload(canvas.getByLabelText('Tambah gambar'), file)
    await expect(args.onPick).toHaveBeenCalledWith(file)
    await expect(canvas.queryByRole('button', { name: 'Buang gambar' })).toBeNull()
  },
}
export const WithPhoto: Story = {
  args: { photo: '/patterns/lattice-light.webp' },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Buang gambar' }))
    await expect(args.onRemove).toHaveBeenCalledOnce()
  },
}
export const Busy: Story = { args: { busy: true } }
