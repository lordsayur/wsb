import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import SyncStatus from './SyncStatus.vue'

// specs/personal-data/spec.md — molecule: whether this device is in step.
const meta: Meta<typeof SyncStatus> = { title: 'Molecules/SyncStatus', component: SyncStatus }
export default meta
type Story = StoryObj<typeof SyncStatus>

export const Syncing: Story = {
  args: { status: 'syncing' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Menyegerakkan…')).toBeVisible()
  },
}
export const Synced: Story = {
  args: { status: 'synced' },
  play: async ({ canvasElement }) => {
    // Going well is not read out each time.
    await expect(within(canvasElement).queryByRole('alert')).toBeNull()
  },
}
export const Offline: Story = { args: { status: 'offline' } }
export const Problem: Story = {
  args: { status: 'problem' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('alert')).toBeVisible()
  },
}
