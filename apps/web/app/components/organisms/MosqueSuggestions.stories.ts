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
  note: 'https://maps.app.goo.gl/abc',
  created_at: '2026-12-31T00:00:00Z',
}
const meta: Meta<typeof MosqueSuggestions> = {
  title: 'Organisms/MosqueSuggestions',
  component: MosqueSuggestions,
  args: { items: [item, { ...item, id: 's2', name: 'Surau '.repeat(20), note: '' }], onReview: fn(), onRemove: fn() },
}
export default meta
type Story = StoryObj<typeof MosqueSuggestions>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getAllByRole('button', { name: 'Semak' })[0]!)
    await expect(args.onReview).toHaveBeenCalledWith('s1')
    await userEvent.click(canvas.getAllByRole('button', { name: 'Padam' })[1]!)
    await expect(args.onRemove).toHaveBeenCalledWith('s2')
  },
}
export const Busy: Story = { args: { busy: true } }
