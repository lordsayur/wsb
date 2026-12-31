import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import MosquePlaceholder from './MosquePlaceholder.vue'

// specs/mosques/spec.md — atom: no photo yet.
const meta: Meta<typeof MosquePlaceholder> = {
  title: 'Atoms/MosquePlaceholder',
  component: MosquePlaceholder,
}
export default meta
type Story = StoryObj<typeof MosquePlaceholder>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Belum ada gambar')).toBeVisible()
  },
}
export const Small: Story = {
  args: { small: true },
  render: (args) => ({
    components: { MosquePlaceholder },
    setup: () => ({ args }),
    template: '<MosquePlaceholder v-bind="args" style="inline-size: 5rem; block-size: 5rem" />',
  }),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('img', { name: 'Belum ada gambar' })).toBeVisible()
  },
}
