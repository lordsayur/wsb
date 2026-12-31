import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import MosqueDetails from './MosqueDetails.vue'

// specs/mosques/spec.md — organism: one mosque.
const mosque = {
  name: 'Masjid Kampong Beribi',
  favourite: false,
  active: true,
  kind: 'Masjid',
  place: 'Kampong Beribi, Brunei-Muara',
  distance: '1.2 km',
  hours: '04:30 – 21:30 · Buka sekarang',
  photo: '',
  credit: null,
  directions: { name: 'Masjid Kampong Beribi', lat: 4.88771, lng: 114.90068 },
  askEditor: '/mosques/request-editor?mosque=beribi',
}
const meta: Meta<typeof MosqueDetails> = {
  title: 'Organisms/MosqueDetails',
  component: MosqueDetails,
  args: {
    mosque,
    days: [
      {
        date: '2026-12-30',
        title: 'Hari ini',
        items: [
          {
            key: '1',
            title: 'Kelas tafsir',
            details: 'Terbuka kepada semua.',
            time: '19:30',
            weekly: true,
            photo: '',
            avatar: '',
            mosque: { name: mosque.name, to: '/mosques/beribi', photo: '', avatar: '' },
          },
        ],
      },
    ],
  },
}
export default meta
type Story = StoryObj<typeof MosqueDetails>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Belum ada gambar')).toBeVisible()
    await expect(canvas.getByText('1.2 km')).toBeVisible()
    await expect(canvas.getByText(/Buka sekarang/)).toBeVisible()
    await expect(canvas.getByRole('region', { name: 'Aktiviti' })).toHaveTextContent('Kelas tafsir')
    await expect(canvas.getByRole('link', { name: 'Mohon menguruskan halaman ini' })).toHaveAttribute('href', mosque.askEditor)
  },
}
export const WithPhoto: Story = {
  args: { mosque: { ...mosque, photo: '/patterns/lattice-light.webp', distance: '' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('img', { name: 'Gambar Masjid Kampong Beribi' })).toBeInTheDocument()
    await expect(canvas.queryByText('Jarak')).toBeNull()
    await expect(canvas.queryByText(/Gambar:/)).toBeNull()
  },
}
export const WithCredit: Story = {
  args: {
    mosque: {
      ...mosque,
      photo: '/patterns/lattice-light.webp',
      credit: {
        author: 'Pangalau',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
        source: 'https://commons.wikimedia.org/wiki/File:Beribi.jpg',
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('link', { name: 'Pangalau' })).toHaveAttribute(
      'href',
      'https://commons.wikimedia.org/wiki/File:Beribi.jpg',
    )
    await expect(canvas.getByRole('link', { name: 'CC BY-SA 4.0' })).toBeVisible()
  },
}
export const NoLocation: Story = {
  args: { mosque: { ...mosque, distance: '', hours: '', directions: null } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Lokasi belum ditambah')).toBeVisible()
    await expect(canvas.queryByRole('button', { name: 'Arah ke sini' })).toBeNull()
    await expect(canvas.queryByText('Waktu buka')).toBeNull()
  },
}
export const NoActivities: Story = { args: { days: [] } }
export const Favourite: Story = {
  args: { mosque: { ...mosque, favourite: true }, saveFailed: true, onFavourite: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Kegemaran: Masjid Kampong Beribi', pressed: true }))
    await expect(args.onFavourite).toHaveBeenCalledOnce()
    await expect(canvas.getByRole('alert')).toHaveTextContent('tidak dapat disimpan')
  },
}
export const NotActive: Story = {
  args: { mosque: { ...mosque, active: false, hours: '' }, days: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Tidak aktif buat masa ini')).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Arah ke sini' })).toBeVisible()
    await expect(canvas.queryByRole('region', { name: 'Aktiviti' })).toBeNull()
    await expect(canvas.queryByRole('link', { name: 'Mohon menguruskan halaman ini' })).toBeNull()
  },
}
export const Offline: Story = { args: { stale: true } }
/** From 16px of the page's own padding on to the edge of the screen, on a phone. */
export const PhotoOnPhone: Story = {
  args: { mosque: { ...mosque, photo: '/patterns/lattice-light.webp' } },
  parameters: {
    layout: 'fullscreen',
    viewport: {
      viewports: { phone: { name: 'Phone', styles: { width: '390px', height: '844px' } } },
      defaultViewport: 'phone',
    },
  },
  decorators: [() => ({ template: '<div class="phone" style="box-sizing: border-box; padding-inline: var(--space-5)"><story /></div>' })],
  play: async ({ canvasElement }) => {
    const photo = within(canvasElement).getByRole('img', { name: 'Gambar Masjid Kampong Beribi' })
    const frame = canvasElement.querySelector<HTMLElement>('.phone')!
    await expect(window.innerWidth).toBe(390)
    for (const dir of ['ltr', 'rtl']) {
      frame.dir = dir
      const [at, edge] = [photo.getBoundingClientRect(), frame.getBoundingClientRect()]
      await expect(at.left).toBeCloseTo(edge.left, 0)
      await expect(at.right).toBeCloseTo(edge.right, 0)
    }
  },
}
