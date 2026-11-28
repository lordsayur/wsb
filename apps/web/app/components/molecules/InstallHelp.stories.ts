import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import InstallHelp from './InstallHelp.vue'

// specs/web/spec.md — molecule: install steps for browsers that cannot prompt.
const meta: Meta<typeof InstallHelp> = {
  title: 'Molecules/InstallHelp',
  component: InstallHelp,
  args: {
    onClose: fn(),
    title: 'Pasang aplikasi',
    steps: [
      'Buka menu pelayar anda.',
      'Pilih "Pasang aplikasi" atau "Tambah ke skrin utama".',
      'Sahkan untuk memasang.',
    ],
    closeLabel: 'Tutup',
  },
}
export default meta

type Story = StoryObj<typeof InstallHelp>

export const Default: Story = {
  args: { show: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByRole('heading', { name: 'Pasang aplikasi' }),
    ).toBeVisible()
    await expect(canvas.getByText(/Buka menu/)).toBeVisible()
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3)
  },
}

export const Close: Story = {
  args: { show: true },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Tutup' }),
    )
    await expect(args.onClose).toHaveBeenCalledTimes(1)
  },
}

export const Hidden: Story = {
  args: { show: false },
  play: async ({ canvasElement }) => {
    const dialog = canvasElement.querySelector('dialog')
    await expect(dialog?.hasAttribute('open') ?? false).toBe(false)
  },
}
