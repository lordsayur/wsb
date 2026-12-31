import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import HomeMosques from './HomeMosques.vue'

// specs/mosques/spec.md — organism: the summary's mosque page, every state.
const day = (title: string, activity: string, mosque = 'Masjid Kampong Beribi') => ({
  date: '2026-12-30',
  title,
  items: [
    {
      key: activity,
      title: activity,
      details: '',
      time: 'Selepas Maghrib',
      weekly: false,
      photo: '',
      avatar: '',
      mosque: { name: mosque, to: '/mosques/beribi', photo: '', avatar: '' },
    },
  ],
})
const nearest = {
  name: "Masjid Omar 'Ali Saifuddien",
  to: '/mosques/omar-ali-saifuddien',
  distance: '1.2 km',
  place: 'Pusat Bandar, Brunei-Muara',
  hours: '04:30 – 21:30 · Buka sekarang',
  photo: '',
  avatar: '',
  favourite: false,
  directions: { name: "Masjid Omar 'Ali Saifuddien", lat: 4.88942, lng: 114.9392 },
}
const nearby = [
  { name: 'Masjid Ash-Shaliheen', to: '/mosques/ash-shaliheen', distance: '1.5 km', photo: '', avatar: '' },
  { name: 'Masjid Duli Pengiran Muda Mahkota Pengiran Muda Haji Al-Muhtadee Billah', to: '/mosques/duli', distance: '2.4 km', photo: '/patterns/lattice-light.webp', avatar: '/patterns/lattice-light.webp' },
]

const meta: Meta<typeof HomeMosques> = {
  title: 'Organisms/HomeMosques',
  component: HomeMosques,
  args: {
    state: 'ready',
    position: 'ready',
    districtLabel: 'Brunei dan Muara',
    nearest,
    nearby,
    own: [day('Hari ini', 'Kelas tafsir')],
    others: [day('Esok', 'Ceramah perdana')],
    background: 'aurora',
    onRetry: fn(),
    onLocate: fn(),
  },
}
export default meta
type Story = StoryObj<typeof HomeMosques>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('link', { name: nearest.name })).toHaveAttribute('href', nearest.to)
    await expect(canvas.getByRole('button', { name: 'Arah ke sini' })).toBeVisible()
    await expect(canvas.getByText('Kelas tafsir')).toBeVisible()
    await expect(canvas.getByText(/Buka sekarang/)).toBeVisible()
    await expect(canvas.getByRole('link', { name: 'Masjid Kampong Beribi' })).toBeVisible()
    await expect(canvas.queryByRole('button', { name: 'Guna lokasi saya' })).toBeNull()
    for (const { name, to } of nearby) {
      await expect(canvas.getByRole('link', { name: new RegExp(name) })).toHaveAttribute('href', to)
    }
  },
}
export const FavouriteLeads: Story = {
  args: {
    nearest: { ...nearest, favourite: true, photo: '/patterns/lattice-light.webp', avatar: '/patterns/lattice-light.webp' },
    nearby: [{ ...nearby[0]!, distance: '500 m' }],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Kegemaran anda yang terdekat')).toBeVisible()
    await expect(canvas.getByRole('link', { name: /Masjid Ash-Shaliheen/ })).toBeVisible()
  },
}
export const OnPattern: Story = { args: { background: 'tenunan' } }
export const NothingHere: Story = {
  args: { nearby: [], own: [], others: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/Tiada aktiviti di sini/)).toBeVisible()
    await expect(within(canvasElement).queryByText('Juga berdekatan')).toBeNull()
  },
}
export const NearbyWithoutActivities: Story = {
  args: { others: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('heading', { name: 'Juga berdekatan' })).toBeVisible()
    await expect(within(canvasElement).queryByText(/Tiada aktiviti/)).toBeNull()
  },
}
export const NoPosition: Story = {
  args: { nearest: null, nearby: [], own: [], position: 'idle' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('heading', { name: 'Di Brunei dan Muara' })).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Guna lokasi saya' }))
    await expect(args.onLocate).toHaveBeenCalledOnce()
  },
}
export const FavouritesNoPosition: Story = {
  args: { nearest: null, nearby: [], own: [], position: 'idle', withFavourites: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('heading', { name: 'Kegemaran anda dan Brunei dan Muara' })).toBeVisible()
  },
}
export const Denied: Story = { args: { nearest: null, nearby: [], own: [], others: [], position: 'denied' } }
export const Away: Story = { args: { nearest: null, nearby: [], own: [], away: true } }
export const Offline: Story = {
  args: { stale: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('luar talian')
    await expect(within(canvasElement).getByText('Kelas tafsir')).toBeVisible()
  },
}
export const Loading: Story = { args: { state: 'loading', nearest: null, nearby: [], own: [], others: [] } }
export const Unavailable: Story = {
  args: { state: 'unavailable', nearest: null, nearby: [], own: [], others: [] },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Cuba lagi' }))
    await expect(args.onRetry).toHaveBeenCalledOnce()
  },
}
