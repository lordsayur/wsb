import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import MosqueForm from './MosqueForm.vue'

// specs/mosques/spec.md — organism: a mosque's own details.
const mosque = {
  name: 'Masjid Kampong Birau',
  kind: 'mosque' as const,
  district: 'tutong' as const,
  address: 'Kampong Birau',
  lat: null,
  lng: null,
  hidden: true,
}
const meta: Meta<typeof MosqueForm> = {
  title: 'Organisms/MosqueForm',
  component: MosqueForm,
  args: { mosque, busy: false, onSave: fn() },
}
export default meta
type Story = StoryObj<typeof MosqueForm>

export const PositionIsOptional: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const position = canvas.getByLabelText(/Kedudukan pada peta/)
    await userEvent.type(position, '4.7831')
    const active = canvas.getByRole('checkbox', { name: 'Aktif' })
    await expect(active).not.toBeChecked()
    await userEvent.click(active)
    await userEvent.click(canvas.getByRole('button', { name: 'Simpan' }))
    await expect(canvas.getByRole('alert')).toHaveTextContent('Beri kedudukan')
    await expect(args.onSave).not.toHaveBeenCalled()
    await userEvent.clear(position)
    await userEvent.click(canvas.getByRole('button', { name: 'Simpan' }))
    await expect(args.onSave).toHaveBeenLastCalledWith({ ...mosque, hidden: false })
    await userEvent.type(position, '4.7831, 114.7566')
    await userEvent.click(canvas.getByRole('button', { name: 'Simpan' }))
    await expect(args.onSave).toHaveBeenLastCalledWith({ ...mosque, lat: 4.7831, lng: 114.7566, hidden: false })
  },
}
export const FromASuggestion: Story = {
  args: { adding: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Tambah masjid' })).toBeVisible()
  },
}
export const New: Story = {
  args: { mosque: null },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('checkbox', { name: 'Aktif' })).toBeChecked()
  },
}
export const Busy: Story = { args: { busy: true } }
