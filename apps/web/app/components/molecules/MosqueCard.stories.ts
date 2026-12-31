import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import MosqueCard from './MosqueCard.vue'

// specs/mosques/spec.md — molecule: the mosque tapped on the map.
const mosque = {
  id: 'beribi',
  name: 'Masjid Kampong Beribi',
  to: '/mosques/beribi',
  distance: '1.2 km',
  place: 'Kampong Beribi, Brunei-Muara',
  hours: '04:30 – 21:30 · Buka sekarang',
  photo: '',
  avatar: '',
  favourite: false,
  active: true,
  position: { lat: 4.8877, lng: 114.9007 },
}
const meta: Meta<typeof MosqueCard> = {
  title: 'Molecules/MosqueCard',
  component: MosqueCard,
  args: { mosque, onClose: fn(), onFavourite: fn() },
}
export default meta
type Story = StoryObj<typeof MosqueCard>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('link', { name: mosque.name })).toHaveAttribute('href', mosque.to)
    await expect(canvas.getByText('1.2 km · Kampong Beribi, Brunei-Muara')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Tutup' }))
    await expect(args.onClose).toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: `Kegemaran: ${mosque.name}` }))
    await expect(args.onFavourite).toHaveBeenCalled()
  },
}
export const NotActive: Story = {
  args: { mosque: { ...mosque, active: false, hours: '' } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Tidak aktif')).toBeVisible()
  },
}
export const WithPhoto: Story = { args: { mosque: { ...mosque, photo: '/patterns/lattice-light.webp', avatar: '/patterns/lattice-light.webp', favourite: true } } }
export const LongNameOnly: Story = {
  args: {
    mosque: {
      ...mosque,
      name: 'Masjid Duli Pengiran Muda Mahkota Pengiran Muda Haji Al-Muhtadee Billah',
      hours: '',
      distance: '',
    },
  },
}
