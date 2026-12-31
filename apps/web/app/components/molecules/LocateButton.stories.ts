import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import LocateButton from './LocateButton.vue'

// specs/mosques/spec.md — molecule: every state of the reader's position.
const meta: Meta<typeof LocateButton> = {
  title: 'Molecules/LocateButton',
  component: LocateButton,
  args: { state: 'idle', away: false, onLocate: fn(), onStop: fn() },
}
export default meta
type Story = StoryObj<typeof LocateButton>

export const Idle: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Guna lokasi saya' }))
    await expect(args.onLocate).toHaveBeenCalledOnce()
  },
}
export const Locating: Story = {
  args: { state: 'locating' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button')).toBeDisabled()
  },
}
export const Denied: Story = {
  args: { state: 'denied' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('Lokasi dimatikan')
    await expect(within(canvasElement).getByRole('button')).toBeEnabled()
  },
}
export const Failed: Story = { args: { state: 'failed' } }
export const Away: Story = {
  args: { state: 'ready', away: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('luar Brunei')
    await expect(within(canvasElement).queryByRole('button')).toBeNull()
  },
}
export const Stoppable: Story = {
  args: { state: 'ready', stoppable: true },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Berhenti guna lokasi saya' }))
    await expect(args.onStop).toHaveBeenCalledOnce()
    await expect(args.onLocate).not.toHaveBeenCalled()
  },
}
