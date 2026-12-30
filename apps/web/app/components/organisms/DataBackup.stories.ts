import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import DataBackup from './DataBackup.vue'

// specs/personal-data/spec.md — organism: what the device holds, and its backup.
const rows = [
  { icon: 'lucide:calendar-check', name: 'Qadha puasa', detail: 'Tahun: 2 · Hari ganti: 3' },
  { icon: 'lucide:circle-dot-dashed', name: 'Zikir saya', detail: 'Zikir: 3' },
]
const opened = { savedAt: '29 Disember 2026', rows, changes: 4 }

const meta: Meta<typeof DataBackup> = {
  title: 'Organisms/DataBackup',
  component: DataBackup,
  args: {
    kept: rows, opened: null, error: null, done: null,
    onBackup: fn(), onOpen: fn(), onRestore: fn(), onCancel: fn(),
  },
}
export default meta
type Story = StoryObj<typeof DataBackup>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Simpan sandaran' }))
    await expect(args.onBackup).toHaveBeenCalled()
    const file = new File(['{}'], 'sandaran.json', { type: 'application/json' })
    await userEvent.upload(canvas.getByLabelText('Buka sandaran'), file)
    await expect(args.onOpen).toHaveBeenCalledWith(file)
  },
}

export const NothingRecorded: Story = {
  args: { kept: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: 'Simpan sandaran' })).toBeDisabled()
    // A new phone starts here.
    await expect(canvas.getByLabelText('Buka sandaran')).toBeEnabled()
  },
}

export const BackupOpened: Story = {
  args: { kept: [], opened },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Sandaran pada 29 Disember 2026')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Pulihkan' }))
    await expect(args.onRestore).toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: 'Batal' }))
    await expect(args.onCancel).toHaveBeenCalled()
  },
}

export const NothingNewInIt: Story = {
  args: { opened: { ...opened, changes: 0 } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.queryByRole('button', { name: 'Pulihkan' })).toBeNull()
    await expect(canvas.getByRole('button', { name: 'Tutup' })).toBeVisible()
  },
}

export const Restored: Story = {
  args: { done: 'restored' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('Sudah dipulihkan')
  },
}

export const Refused: Story = {
  args: { error: 'unreadable' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('alert')).toHaveTextContent(/bukan sandaran/)
  },
}

export const NewerFile: Story = { args: { error: 'newer' } }
export const CouldNotSave: Story = { args: { error: 'save' } }
