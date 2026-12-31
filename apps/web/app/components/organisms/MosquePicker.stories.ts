import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import type { MosqueRecord } from '@wsb/data/mosques'
import MosquePicker from './MosquePicker.vue'

// specs/mosques/spec.md — organism: find the mosque to change.
const mosque = (id: string, name: string, extra: Partial<MosqueRecord> = {}): MosqueRecord => ({
  id,
  slug: id,
  name,
  kind: 'mosque',
  district: 'bruneiMuara',
  address: '',
  lat: 4.9,
  lng: 114.9,
  hidden: false,
  photo_path: 'a.jpg',
  photo_author: '',
  photo_license: '',
  photo_source: '',
  opens: '04:30:00',
  closes: '21:30:00',
  privately_owned: false,
  ...extra,
})
const items = [
  mosque('omar', "Masjid Omar 'Ali Saifuddien", { address: 'Pusat Bandar' }),
  mosque('birau', 'Masjid Kampong Birau', { district: 'tutong', lat: null, lng: null, photo_path: '' }),
  mosque('kiarong', 'Balai Ibadat Kampong Kiarong', { hidden: true, opens: null, closes: null }),
]
const meta: Meta<typeof MosquePicker> = {
  title: 'Organisms/MosquePicker',
  component: MosquePicker,
  args: { items, canAdd: true, onChoose: fn(), onAdd: fn() },
}
export default meta
type Story = StoryObj<typeof MosquePicker>

export const Search: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const search = canvas.getByLabelText('Cari nama atau tempat')
    await userEvent.type(search, 'omar ali')
    await expect(canvas.getAllByRole('listitem')).toHaveLength(1)
    await userEvent.click(canvas.getByRole('button', { name: /Masjid Omar/ }))
    await expect(args.onChoose).toHaveBeenCalledWith('omar')
    await userEvent.clear(search)
    await userEvent.type(search, 'tiada nama ini')
    await expect(canvas.getByRole('status')).toHaveTextContent('Tiada masjid sepadan.')
    await userEvent.click(canvas.getByRole('button', { name: 'Tunjukkan semua masjid' }))
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3)
  },
}
export const WhatIsMissing: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: /Birau/ })).toHaveTextContent('Tiada lokasi · Tiada gambar')
    const show = canvas.getByLabelText('Tunjukkan')
    await expect(within(show).getByRole('option', { name: 'Tidak aktif (1)' })).toBeInTheDocument()
    await userEvent.selectOptions(show, 'location')
    await expect(canvas.getAllByRole('listitem')).toHaveLength(1)
  },
}
/** An editor of a few mosques adds none. */
export const Editor: Story = {
  args: { items: items.slice(0, 2), canAdd: false },
  play: async ({ canvasElement, args }) => {
    await expect(within(canvasElement).queryByRole('button', { name: 'Tambah masjid baharu' })).toBeNull()
    await expect(args.onAdd).not.toHaveBeenCalled()
  },
}
export const LongNames: Story = {
  args: {
    items: Array.from({ length: 40 }, (_, index) =>
      mosque(`m${index}`, `Masjid Duli Pengiran Muda Mahkota Pengiran Muda Haji Al-Muhtadee Billah ${index}`, {
        address: 'Rancangan Perumahan Negara Kampong Tanah Jambu',
        hidden: true,
        lat: null,
        photo_path: '',
        opens: null,
      }),
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth)
  },
}
