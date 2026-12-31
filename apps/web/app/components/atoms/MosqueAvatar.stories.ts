import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, waitFor } from '@storybook/test'
import MosqueAvatar from './MosqueAvatar.vue'

// specs/mosques/spec.md — atom: a mosque's small photo.
const photo = '/patterns/lattice-light.webp'
const meta: Meta<typeof MosqueAvatar> = {
  title: 'Atoms/MosqueAvatar',
  component: MosqueAvatar,
  args: { photo, avatar: '/patterns/lattice-dark.webp' },
}
export default meta
type Story = StoryObj<typeof MosqueAvatar>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('img')).toHaveAttribute('src', '/patterns/lattice-dark.webp')
  },
}
export const NoSmallCopy: Story = {
  args: { avatar: 'data:image/jpeg;base64,AAAA' },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector('img')).toHaveAttribute('src', photo))
  },
}
export const NoPhoto: Story = {
  args: { photo: '', avatar: '' },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('img')).toBeNull()
    await expect(canvasElement.querySelector('svg')).toBeVisible()
  },
}
