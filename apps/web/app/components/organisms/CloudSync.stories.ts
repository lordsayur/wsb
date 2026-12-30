import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import CloudSync from './CloudSync.vue'

// specs/personal-data/spec.md — organism: sync through the reader's own cloud.
const meta: Meta<typeof CloudSync> = {
  title: 'Organisms/CloudSync',
  component: CloudSync,
  args: {
    providers: ['google', 'microsoft'], provider: null, status: null, deleting: false, synced: '',
    problem: null, note: null,
    onConnect: fn(), onSync: fn(), onDisconnect: fn(), onDelete: fn(),
  },
}
export default meta
type Story = StoryObj<typeof CloudSync>

export const NotConnected: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Sambung OneDrive' }))
    await expect(args.onConnect).toHaveBeenCalledWith('microsoft')
  },
}

export const OneCloudOnOffer: Story = {
  args: { providers: ['google'], note: 'cancelled' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('button')).toHaveLength(1)
    await expect(canvas.getByRole('alert')).toBeVisible()
  },
}

const connected = {
  provider: 'google' as const,
  status: 'synced' as const,
  synced: 'Kali terakhir disegerakkan 29 Disember 2026, 14:05',
}

export const Connected: Story = {
  args: connected,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(/29 Disember 2026, 14:05/)).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Segerakkan sekarang' }))
    await expect(args.onSync).toHaveBeenCalled()
    // Deleting asks first.
    await userEvent.click(canvas.getByRole('button', { name: 'Padam salinan dalam talian' }))
    await expect(args.onDelete).not.toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: 'Padam salinan dalam talian' }))
    await expect(args.onDelete).toHaveBeenCalled()
  },
}

export const Syncing: Story = {
  args: { ...connected, status: 'syncing' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Segerakkan sekarang' })).toBeDisabled()
  },
}

export const FirstSync: Story = { args: { ...connected, status: 'syncing', synced: '' } }

export const SignInRanOut: Story = {
  args: { ...connected, status: 'problem', problem: 'reconnect' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Sambung semula' }))
    await expect(args.onConnect).toHaveBeenCalledWith('google')
  },
}

export const DeletedElsewhere: Story = { args: { ...connected, status: 'problem', problem: 'deleted' } }
export const CloudFull: Story = { args: { ...connected, status: 'problem', problem: 'full' } }
export const Offline: Story = { args: { ...connected, status: 'offline', problem: 'offline' } }
export const AppTooOld: Story = { args: { ...connected, status: 'problem', problem: 'outdated' } }
export const CouldNotDelete: Story = { args: { ...connected, note: 'kept' } }
export const SyncFailed: Story = { args: { ...connected, status: 'problem', problem: 'failed' } }
