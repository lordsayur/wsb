import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, waitFor, within } from '@storybook/test'
import EditorRequestForm from './EditorRequestForm.vue'

// specs/mosques/spec.md — organism: someone asks to manage a listed mosque.
const ID = '3f0c1a52-1111-4222-8333-444455556666'
const meta: Meta<typeof EditorRequestForm> = {
  title: 'Organisms/EditorRequestForm',
  component: EditorRequestForm,
  args: {
    state: 'idle',
    chosen: ID,
    mosques: [
      { id: ID, name: 'Masjid Kampong Beribi', to: '/mosques/beribi', owner: 'government' },
      { id: ID.replace('3f', '4f'), name: 'Masjid Kampong Telisai', to: '/mosques/telisai', owner: 'private' },
    ],
    onSend: fn(),
  },
}
export default meta
type Story = StoryObj<typeof EditorRequestForm>

const pdf = (name = 'surat.pdf', size = 10) => new File(['%PDF-1.4', new Uint8Array(size)], name, { type: 'application/pdf' })
const ADD = 'Tambah dokumen'

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const send = canvas.getByRole('button', { name: 'Hantar' })
    await expect(canvas.getByLabelText('Masjid')).toHaveValue(ID)
    await userEvent.click(send)
    await expect(canvas.getByRole('alert')).toHaveTextContent('Tulis nama anda')
    await userEvent.type(canvas.getByLabelText('Nama anda'), 'Ali')
    await userEvent.type(canvas.getByLabelText('E-mel akaun Google'), 'ali')
    await userEvent.click(send)
    await expect(canvas.getByRole('alert')).toHaveTextContent('e-mel yang sah')
    await expect(args.onSend).not.toHaveBeenCalled()
    await userEvent.type(canvas.getByLabelText('E-mel akaun Google'), '@Example.com')
    await userEvent.click(send)
    await expect(canvas.getByRole('alert')).toHaveTextContent('sekurang-kurangnya satu')
    await expect(args.onSend).not.toHaveBeenCalled()
    await userEvent.upload(canvas.getByLabelText(ADD), pdf())
    await expect(await canvas.findByText('surat.pdf')).toBeVisible()
    await expect(canvas.queryByRole('alert')).toBeNull()
    await userEvent.type(canvas.getByLabelText(/Cara kami/), ' Bilal ')
    await userEvent.click(send)
    await expect(args.onSend).toHaveBeenCalledWith(
      { mosque_id: ID, name: 'Ali', email: 'ali@example.com', note: 'Bilal' },
      '',
      [expect.anything()],
    )
  },
}
export const WhichProof: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Surat lantikan anda sebagai imam.')).toBeVisible()
    await expect(canvas.getByText(/^Persendirian\?/)).toBeVisible()
    await userEvent.selectOptions(canvas.getByLabelText('Masjid'), 'Masjid Kampong Telisai')
    await expect(canvas.getByText(/^Bukti pemilikan/)).toBeVisible()
    await expect(canvas.queryByText(/imam/)).toBeNull()
  },
}
export const NoneChosen: Story = {
  args: { chosen: '' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Hantar' }))
    await expect(canvas.getByRole('alert')).toHaveTextContent('Pilih masjid')
    await expect(args.onSend).not.toHaveBeenCalled()
  },
}
export const Proofs: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.upload(canvas.getByLabelText(ADD), new File(['MZ'], 'virus.pdf', { type: 'application/pdf' }))
    await expect(await canvas.findByRole('alert')).toHaveTextContent('virus.pdf')
    await expect(canvas.queryByRole('listitem')).toBeNull()
    await userEvent.upload(canvas.getByLabelText(ADD), pdf('besar.pdf', 5 * 1024 * 1024))
    await waitFor(() => expect(canvas.getByRole('alert')).toHaveTextContent('5 MB'))
    await userEvent.upload(canvas.getByLabelText(ADD), [pdf('satu.pdf'), pdf('dua.pdf'), pdf(`${'panjang'.repeat(12)}.pdf`)])
    await waitFor(() => expect(canvas.getAllByRole('listitem')).toHaveLength(3))
    await expect(canvas.queryByRole('alert')).toBeNull()
    await expect(canvas.queryByLabelText(ADD)).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: 'Buang: dua.pdf' }))
    await expect(canvas.queryByText('dua.pdf')).toBeNull()
    await expect(canvas.getByLabelText(ADD)).toBeEnabled()
  },
}
export const Sent: Story = {
  args: { state: 'sent' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('status')).toHaveTextContent('melalui e-mel')
    await expect(canvas.getByRole('link', { name: 'Masjid Kampong Beribi' })).toHaveAttribute('href', '/mosques/beribi')
  },
}
export const Busy: Story = {
  args: { state: 'busy' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Menghantar…' })).toBeDisabled()
  },
}
export const Failed: Story = { args: { state: 'failed' } }
export const Full: Story = {
  args: { state: 'full' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('alert')).toHaveTextContent('Cuba lagi kemudian')
  },
}
