import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import { defineComponent, h, onMounted } from 'vue'
import MosqueMap from './MosqueMap.vue'

// specs/mosques/spec.md — organism: the mosques found, on a map. The map itself needs
// a connection, so a stand-in answers here; it is checked in a real browser.
const item = (id: string, name: string, placed = true) => ({
  id,
  name,
  to: `/mosques/${id}`,
  distance: '',
  place: 'Tutong',
  hours: '',
  photo: '',
  avatar: '',
  favourite: false,
  active: true,
  position: placed ? { lat: 4.8, lng: 114.6 } : null,
})
const items = [item('telisai', 'Masjid Kampong Telisai'), item('birau', 'Masjid Kampong Birau', false)]

const StandIn = defineComponent({
  props: ['items', 'position', 'selected'],
  emits: ['select', 'ready', 'failed'],
  setup(_, { emit }) {
    onMounted(() => emit('ready'))
    return () => h('button', { type: 'button', onClick: () => emit('select', 'telisai') }, 'dot')
  },
})
const meta: Meta<typeof MosqueMap> = {
  title: 'Organisms/MosqueMap',
  component: MosqueMap,
  args: { items, position: null, fetchCanvas: async () => ({ default: StandIn }), onList: fn(), onFavourite: fn() },
}
export default meta
type Story = StoryObj<typeof MosqueMap>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: 'dot' }))
    await expect(canvas.getByRole('link', { name: 'Masjid Kampong Telisai' })).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Kegemaran: Masjid Kampong Telisai' }))
    await expect(args.onFavourite).toHaveBeenCalledWith('telisai')
    await userEvent.click(canvas.getByRole('button', { name: 'Tutup' }))
    await expect(canvas.queryByRole('link', { name: 'Masjid Kampong Telisai' })).toBeNull()
    await expect(canvas.getByText(/tiada pada peta: 1\./)).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Papar senarai' }))
    await expect(args.onList).toHaveBeenCalled()
    await expect(canvas.getByRole('link', { name: '© OpenStreetMap' })).toBeVisible()
  },
}
export const Loading: Story = { args: { fetchCanvas: () => new Promise(() => {}) } }
export const Offline: Story = {
  args: { items: [items[0]!], fetchCanvas: fn().mockRejectedValue(new Error('offline')) },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByRole('alert')).toHaveTextContent('Peta tidak dapat dimuatkan')
    await userEvent.click(canvas.getByRole('button', { name: 'Cuba lagi' }))
    await expect(args.fetchCanvas).toHaveBeenCalledTimes(2)
    await userEvent.click(await canvas.findByRole('button', { name: 'Papar senarai' }))
    await expect(args.onList).toHaveBeenCalled()
  },
}
