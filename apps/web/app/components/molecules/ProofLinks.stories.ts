import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import ProofLinks from './ProofLinks.vue'

// specs/mosques/spec.md — molecule: the documents of a request.
const meta: Meta<typeof ProofLinks> = {
  title: 'Molecules/ProofLinks',
  component: ProofLinks,
  args: { proofs: ['PDF', 'JPG', 'PNG'], onOpen: fn() },
}
export default meta
type Story = StoryObj<typeof ProofLinks>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Dokumen 2 (JPG)' }))
    await expect(args.onOpen).toHaveBeenCalledWith(1)
  },
}
export const None: Story = {
  args: { proofs: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Tiada dokumen')).toBeVisible()
  },
}
export const Busy: Story = { args: { busy: true } }
