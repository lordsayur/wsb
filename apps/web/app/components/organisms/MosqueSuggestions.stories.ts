import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import MosqueSuggestions from './MosqueSuggestions.vue'

// specs/mosques/spec.md — organism: the mosques readers miss.
const item = {
  id: 's1',
  name: 'Surau Taman Baru',
  kind: 'surau' as const,
  district: 'tutong' as const,
  address: 'Kampong Baru',
  lat: 4.78 as number | null,
  lng: 114.67 as number | null,
  opens: null,
  closes: null,
  privately_owned: false,
  photo_path: 's1/photo/a.jpg',
  note: 'https://maps.app.goo.gl/abc',
  created_at: '2026-12-31T00:00:00Z',
}
const meta: Meta<typeof MosqueSuggestions> = {
  title: 'Organisms/MosqueSuggestions',
  component: MosqueSuggestions,
  args: { items: [item, { ...item, id: 's2', name: 'Surau '.repeat(20), note: '', lat: null, lng: null, photo_path: '' }], onReview: fn(), onRemove: fn(), onOpen: fn() },
}
export default meta
type Story = StoryObj<typeof MosqueSuggestions>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByText('Lokasi telah ditanda')).toHaveLength(1)
    await expect(canvas.getAllByText('Ada gambar')).toHaveLength(1)
    await userEvent.click(canvas.getAllByRole('button', { name: 'Semak' })[0]!)
    await expect(args.onReview).toHaveBeenCalledWith('s1')
    await userEvent.click(canvas.getAllByRole('button', { name: 'Padam' })[1]!)
    await expect(args.onRemove).toHaveBeenCalledWith('s2')
  },
}
export const WantsToManage: Story = {
  args: {
    items: [
      { ...item, request: { id: 'r1', name: 'Ali', email: `${'panjang'.repeat(8)}@example.com`, proofs: ['PDF', 'JPG'] } },
      { ...item, id: 's2', request: null },
    ],
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByText('Mahu menguruskannya')).toHaveLength(1)
    await userEvent.click(canvas.getByRole('button', { name: 'Dokumen 2 (JPG)' }))
    await expect(args.onOpen).toHaveBeenCalledWith('r1', 1)
  },
}
export const Busy: Story = { args: { busy: true } }
