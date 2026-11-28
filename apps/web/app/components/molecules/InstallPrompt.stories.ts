import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import InstallPrompt from './InstallPrompt.vue'

// specs/web/spec.md — molecule: PWA install banner; install/dismiss actions.
const meta: Meta<typeof InstallPrompt> = {
  title: 'Molecules/InstallPrompt',
  component: InstallPrompt,
  args: {
    onInstall: fn(),
    onDismiss: fn(),
    message: 'Pasang Waktu Sembahyang pada skrin utama untuk akses luar talian.',
    actionLabel: 'Pasang',
    dismissLabel: 'Bukan sekarang',
  },
}
export default meta

type Story = StoryObj<typeof InstallPrompt>

export const Default: Story = {
  args: { show: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(/Pasang Waktu/)).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Pasang' }))
    await expect(args.onInstall).toHaveBeenCalledTimes(1)
  },
}

export const Dismiss: Story = {
  args: { show: true },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Bukan sekarang' }),
    )
    await expect(args.onDismiss).toHaveBeenCalledTimes(1)
  },
}

export const Hidden: Story = {
  args: { show: false },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('aside')).toBeNull()
  },
}
