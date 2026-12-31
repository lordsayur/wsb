import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import MosqueList from './MosqueList.vue'

// specs/mosques/spec.md — organism: the list on `/mosques`, every state.
const item = (id: string, name: string, distance = '') => ({
  id,
  name,
  distance,
  to: `/mosques/${id}`,
  place: 'Kampong Beribi, Brunei-Muara',
  hours: '',
  photo: '',
  avatar: '',
  position: null,
  favourite: false,
  active: true,
})
const meta: Meta<typeof MosqueList> = {
  title: 'Organisms/MosqueList',
  component: MosqueList,
  args: {
    state: 'ready',
    items: [item('beribi', 'Masjid Kampong Beribi', '1.2 km'), item('omar', "Masjid Omar 'Ali Saifuddien", '3 km')],
    onRetry: fn(),
    onFavourite: fn(),
  },
}
export default meta
type Story = StoryObj<typeof MosqueList>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('link')).toHaveLength(2)
    await expect(canvas.queryByRole('heading')).toBeNull()
    await expect(canvas.getByRole('link', { name: /Masjid Kampong Beribi/ })).toHaveAttribute('href', '/mosques/beribi')
    await expect(canvas.getByRole('status')).toHaveTextContent('2 dijumpai')
  },
}
export const Favourites: Story = {
  args: {
    items: [
      { ...item('omar', "Masjid Omar 'Ali Saifuddien", '3 km'), favourite: true },
      item('beribi', 'Masjid Kampong Beribi', '1.2 km'),
    ],
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Kegemaran', 'Masjid lain'])
    const star = canvas.getByRole('button', { name: 'Kegemaran: Masjid Kampong Beribi', pressed: false })
    await userEvent.click(star)
    await expect(args.onFavourite).toHaveBeenCalledWith('beribi')
    await expect(star).toHaveFocus()
  },
}
export const NotActive: Story = {
  args: { items: [item('beribi', 'Masjid Kampong Beribi', '1.2 km'), { ...item('lama', 'Surau Lama', '500 m'), active: false }] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('link', { name: /Surau Lama/ })).toHaveTextContent('Tidak aktif')
    await expect(canvas.getByRole('link', { name: /Masjid Kampong Beribi/ })).not.toHaveTextContent('Tidak aktif')
  },
}
export const NoDistance: Story = { args: { items: [item('beribi', 'Masjid Kampong Beribi')] } }
export const NoMatch: Story = {
  args: { items: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/Tiada masjid sepadan/)).toBeVisible()
  },
}
export const Offline: Story = { args: { stale: true } }
export const Loading: Story = { args: { state: 'loading', items: [] } }
export const Unavailable: Story = {
  args: { state: 'unavailable', items: [] },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Cuba lagi' }))
    await expect(args.onRetry).toHaveBeenCalledOnce()
  },
}
