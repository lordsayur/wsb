import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, userEvent, waitFor, within } from '@storybook/test'
import FullScreen from './FullScreen.vue'

// specs/web/spec.md — atom: what it holds can take the whole screen.
const meta: Meta<typeof FullScreen> = {
  title: 'Atoms/FullScreen',
  component: FullScreen,
  render: () => ({ components: { FullScreen }, template: '<FullScreen><p style="block-size: 8rem">Simulasi</p></FullScreen>' }),
}
export default meta
type Story = StoryObj<typeof FullScreen>

export const InAndOut: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const root = canvasElement.querySelector('.full-screen')!
    await userEvent.click(canvas.getByRole('button', { name: 'Skrin penuh' }))
    await waitFor(() => expect(root.getBoundingClientRect().height).toBe(window.innerHeight))
    await userEvent.click(canvas.getByRole('button', { name: 'Keluar dari skrin penuh' }))
    await waitFor(() => expect(root).not.toHaveClass('is-full'))
    // Escape does too, where the page itself is the whole screen.
    await userEvent.click(canvas.getByRole('button', { name: 'Skrin penuh' }))
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(root).not.toHaveClass('is-full'))
  },
}
