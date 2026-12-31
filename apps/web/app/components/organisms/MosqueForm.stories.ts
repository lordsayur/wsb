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
    await expect(canvas.getByText('Lokasi telah ditanda')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Buang tanda' }))
    await expect(position).toHaveValue('')
  },
}
export const FromASuggestion: Story = {
  args: {
    adding: true,
    mosque: { ...mosque, opens: '04:30:00', closes: '21:30:00', privately_owned: true },
    withPhoto: true,
    photo: '/patterns/lattice-light.webp',
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const add = canvas.getByRole('button', { name: 'Tambah masjid' })
    await expect(canvas.getByRole('radio', { name: 'Persendirian' })).toBeChecked()
    await userEvent.clear(canvas.getByLabelText('Tutup'))
    await userEvent.click(add)
    await expect(canvas.getByRole('alert')).toHaveTextContent('waktu buka dan waktu tutup')
    await expect(args.onSave).not.toHaveBeenCalled()
    await userEvent.type(canvas.getByLabelText('Tutup'), '22:00')
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Guna gambar ini' }))
    await userEvent.click(add)
    await expect(args.onSave).toHaveBeenCalledWith(mosque, {
      hours: { opens: '04:30', closes: '22:00' },
      privatelyOwned: true,
      photo: false,
    })
  },
}
export const New: Story = {
  args: { mosque: null, adding: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('checkbox', { name: 'Aktif' })).toBeChecked()
  },
}
export const Busy: Story = { args: { busy: true } }

/** Stands in for the device's position; `play` runs in a real browser. */
function standAt(answer: { lat: number; lng: number } | 'refused') {
  const real = navigator.geolocation.getCurrentPosition
  navigator.geolocation.getCurrentPosition = (found, failed) => {
    if (answer === 'refused') failed?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError)
    else found({ coords: { latitude: answer.lat, longitude: answer.lng, accuracy: 11.4 } } as GeolocationPosition)
  }
  return () => {
    navigator.geolocation.getCurrentPosition = real
  }
}
const here = (answer: Parameters<typeof standAt>[0], note: string, value: string): Story => ({
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const restore = standAt(answer)
    try {
      await userEvent.click(canvas.getByRole('button', { name: /Saya di masjid/ }))
    } finally {
      restore()
    }
    await expect(canvas.getByRole('status')).toHaveTextContent(note)
    await expect(canvas.getByLabelText(/Kedudukan pada peta/)).toHaveValue(value)
    await expect(args.onSave).not.toHaveBeenCalled()
  },
})
export const AtTheMosque = here({ lat: 4.783104, lng: 114.756601 }, '12 m', '4.7831, 114.7566')
export const AtTheMosqueRefused = here('refused', 'Lokasi dimatikan', '')
export const AtTheMosqueAbroad = here({ lat: 3.14, lng: 101.69 }, 'tidak berada di Brunei', '')
