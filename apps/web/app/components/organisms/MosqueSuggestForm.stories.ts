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
      { name: 'Surau Baru', kind: 'surau', district: 'bruneiMuara', address: '', lat: null, lng: null, opens: null, closes: null, privately_owned: false, note: '' },
      '',
      undefined,
      undefined,
    )
  },
}
export const AndManage: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const send = canvas.getByRole('button', { name: 'Hantar' })
    const manage = canvas.getByLabelText(/mahu menguruskan/)
    await expect(canvas.queryByLabelText('Nama anda')).toBeNull()
    await userEvent.type(canvas.getByLabelText('Nama'), 'Surau Baru')
    await userEvent.click(manage)
    await userEvent.click(send)
    await expect(canvas.getByRole('alert')).toHaveTextContent('Tulis nama anda')
    await userEvent.type(canvas.getByLabelText('Nama anda'), 'Ali')
    await userEvent.type(canvas.getByLabelText('E-mel akaun Google'), 'ali@example.com')
    await userEvent.click(send)
    await expect(canvas.getByRole('alert')).toHaveTextContent('sekurang-kurangnya satu')
    await expect(args.onSend).not.toHaveBeenCalled()
    await userEvent.upload(
      canvas.getByLabelText('Tambah dokumen'),
      new File(['%PDF-1.4'], 'geran.pdf', { type: 'application/pdf' }),
    )
    await expect(await canvas.findByText('geran.pdf')).toBeVisible()
    await userEvent.click(send)
    const suggestion = { name: 'Surau Baru', kind: 'mosque', district: 'bruneiMuara', address: '', lat: null, lng: null, opens: null, closes: null, privately_owned: false, note: '' }
    await expect(args.onSend).toHaveBeenLastCalledWith(
      { ...suggestion, editor: { name: 'Ali', email: 'ali@example.com', note: '' } },
      '',
      [expect.anything()],
      undefined,
    )
    // Without the tick nothing of them is sent.
    await userEvent.click(manage)
    await userEvent.click(send)
    await expect(args.onSend).toHaveBeenLastCalledWith(suggestion, '', undefined, undefined)
  },
}
export const AllDetails: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const send = canvas.getByRole('button', { name: 'Hantar' })
    await userEvent.type(canvas.getByLabelText('Nama'), 'Surau Baru')
    await userEvent.type(canvas.getByLabelText('Buka'), '21:30')
    await userEvent.click(send)
    await expect(canvas.getByRole('alert')).toHaveTextContent('waktu buka dan waktu tutup')
    await userEvent.type(canvas.getByLabelText('Tutup'), '04:30')
    await userEvent.click(send)
    await expect(canvas.getByRole('alert')).toHaveTextContent('selepas waktu buka')
    await expect(args.onSend).not.toHaveBeenCalled()
    await userEvent.clear(canvas.getByLabelText('Buka'))
    await userEvent.type(canvas.getByLabelText('Buka'), '04:00')
    await userEvent.click(canvas.getByRole('radio', { name: 'Persendirian' }))
    const drawn = Object.assign(document.createElement('canvas'), { width: 40, height: 30 })
    const png = await new Promise<Blob | null>((done) => drawn.toBlob(done))
    await userEvent.upload(canvas.getByLabelText('Tambah gambar'), new File([png!], 'a.png', { type: 'image/png' }))
    await expect(await canvas.findByRole('img', { name: 'Gambar' })).toBeVisible()
    // The proof that fits the owner.
    await userEvent.click(canvas.getByLabelText(/mahu menguruskan/))
    await expect(canvas.getByText(/^Bukti pemilikan/)).toBeVisible()
    await userEvent.click(canvas.getByLabelText(/mahu menguruskan/))
    await userEvent.click(send)
    await expect(args.onSend).toHaveBeenCalledWith(
      expect.objectContaining({ opens: '04:00', closes: '04:30', privately_owned: true }),
      '',
      undefined,
      { full: expect.anything(), small: expect.anything() },
    )
  },
}
export const AlreadyListed: Story = {
  args: {
    similar: [
      { id: 'beribi', name: 'Masjid Kampong Beribi', to: '/mosques/beribi', distance: '', place: 'Kampong Beribi, Brunei-Muara', hours: '', photo: '', avatar: '', position: null, favourite: false, active: true },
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
