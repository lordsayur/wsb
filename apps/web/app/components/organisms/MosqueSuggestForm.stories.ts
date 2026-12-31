import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import MosqueSuggestForm from './MosqueSuggestForm.vue'

// specs/mosques/spec.md — organism: a reader suggests a missing mosque.
const meta: Meta<typeof MosqueSuggestForm> = {
  title: 'Organisms/MosqueSuggestForm',
  component: MosqueSuggestForm,
  args: { state: 'idle', similar: [], onName: fn(), onSend: fn(), onAgain: fn() },
}
export default meta
type Story = StoryObj<typeof MosqueSuggestForm>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Hantar' }))
    await expect(canvas.getByRole('alert')).toHaveTextContent('Tulis nama')
    await expect(args.onSend).not.toHaveBeenCalled()
    await userEvent.type(canvas.getByLabelText('Nama'), 'Surau Baru')
    await expect(args.onName).toHaveBeenLastCalledWith('Surau Baru')
    await userEvent.selectOptions(canvas.getByLabelText('Jenis'), 'surau')
    await userEvent.click(canvas.getByRole('button', { name: 'Hantar' }))
    await expect(args.onSend).toHaveBeenCalledWith(
      { name: 'Surau Baru', kind: 'surau', district: 'bruneiMuara', address: '', note: '' },
      '',
    )
  },
}
export const AlreadyListed: Story = {
  args: {
    similar: [
      { id: 'beribi', name: 'Masjid Kampong Beribi', to: '/mosques/beribi', distance: '', place: 'Kampong Beribi, Brunei-Muara', hours: '', photo: '', avatar: '', position: null, favourite: false },
    ],
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('link', { name: 'Masjid Kampong Beribi' }),
    ).toHaveAttribute('href', '/mosques/beribi')
  },
}
export const Sent: Story = {
  args: { state: 'sent' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('status')).toHaveTextContent('selepas disemak')
    await userEvent.click(canvas.getByRole('button', { name: 'Tambah lagi' }))
    await expect(args.onAgain).toHaveBeenCalledOnce()
  },
}
export const Busy: Story = { args: { state: 'busy' } }
export const Failed: Story = { args: { state: 'failed' } }
export const Full: Story = {
  args: { state: 'full' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('alert')).toHaveTextContent('Cuba lagi kemudian')
  },
}
