import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, waitFor, within } from '@storybook/test'
import { defineComponent, h, onMounted, watch, type PropType } from 'vue'
import type { MapView } from '~/utils/mapStyle'
import PositionPicker from './PositionPicker.vue'

// specs/mosques/spec.md — organism: chooses the exact spot of a mosque. The map needs a
// connection, so a stand-in answers here; it is checked in a real browser.
const spot = { lat: 4.783104, lng: 114.756601 }
const StandIn = defineComponent({
  props: { start: { type: Object as PropType<MapView>, required: true } },
  emits: ['moved', 'ready', 'failed'],
  setup(props, { emit }) {
    onMounted(() => emit('ready'))
    watch(() => props.start, (start) => emit('moved', start))
    const go = (label: string, at: MapView['at'], zoom: number) =>
      h('button', { type: 'button', onClick: () => emit('moved', { at, zoom }) }, label)
    return () => [go('near', spot, 17), go('far', spot, 12), go('abroad', { lat: 4.4, lng: 113.99 }, 17)]
  },
})
const meta: Meta<typeof PositionPicker> = {
  title: 'Organisms/PositionPicker',
  component: PositionPicker,
  args: {
    modelValue: null,
    district: 'tutong',
    fetchCanvas: async () => ({ default: StandIn }),
    'onUpdate:modelValue': fn(),
  },
}
export default meta
type Story = StoryObj<typeof PositionPicker>

const openMap = async (root: HTMLElement, name = 'Tanda pada peta (pilihan)') => {
  await userEvent.click(within(root).getByRole('button', { name }))
  return within(await within(root).findByRole('dialog', { name: 'Tanda lokasi masjid' }))
}

export const Closed: Story = {}
export const Choose: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await openMap(canvasElement)
    const use = await map.findByRole('button', { name: 'Guna lokasi ini' })
    await waitFor(() => expect(map.getByRole('status')).toHaveTextContent('Zum masuk'))
    await expect(use).toBeDisabled()
    await userEvent.click(map.getByRole('button', { name: 'abroad' }))
    await expect(map.getByRole('status')).toHaveTextContent('bukan di Brunei')
    await expect(use).toBeDisabled()
    await userEvent.click(map.getByRole('button', { name: 'near' }))
    await expect(map.getByRole('status')).toBeEmptyDOMElement()
    await userEvent.click(use)
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith({ lat: 4.7831, lng: 114.7566 })
    await waitFor(() => expect(within(canvasElement).queryByRole('dialog')).toBeNull())
  },
}
export const Pinned: Story = {
  args: { modelValue: spot },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Lokasi telah ditanda')).toBeVisible()
    const map = await openMap(canvasElement, 'Ubah tanda')
    await waitFor(() => expect(map.getByRole('button', { name: 'Guna lokasi ini' })).toBeEnabled())
    await userEvent.click(map.getByRole('button', { name: 'Tutup' }))
    await expect(args['onUpdate:modelValue']).not.toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: 'Buang tanda' }))
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith(null)
  },
}
const standing = (answer: { lat: number; lng: number } | null, check: (map: ReturnType<typeof within>) => Promise<void>): Story => ({
  play: async ({ canvasElement }) => {
    const real = navigator.geolocation.getCurrentPosition
    navigator.geolocation.getCurrentPosition = (found, failed) => {
      if (answer) found({ coords: { latitude: answer.lat, longitude: answer.lng, accuracy: 9 } } as GeolocationPosition)
      else failed?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError)
    }
    try {
      const map = await openMap(canvasElement)
      await map.findByRole('button', { name: 'near' })
      await userEvent.click(map.getByRole('button', { name: 'Guna lokasi saya' }))
      await check(map)
    } finally {
      navigator.geolocation.getCurrentPosition = real
    }
  },
})
export const StandingThere = standing(spot, async (map) => {
  await waitFor(() => expect(map.getByRole('button', { name: 'Guna lokasi ini' })).toBeEnabled())
})
export const LocationRefused = standing(null, async (map) => {
  await expect(map.getByRole('status')).toHaveTextContent('Lokasi dimatikan')
})
export const StandingAbroad = standing({ lat: 3.14, lng: 101.69 }, async (map) => {
  await expect(map.getByRole('status')).toHaveTextContent('tidak berada di Brunei')
})
export const Loading: Story = {
  args: { fetchCanvas: () => new Promise(() => {}) },
  play: async ({ canvasElement }) => {
    const map = await openMap(canvasElement)
    await expect(map.getByRole('button', { name: 'Guna lokasi ini' })).toBeDisabled()
  },
}
export const Offline: Story = {
  args: { fetchCanvas: fn().mockRejectedValue(new Error('offline')) },
  play: async ({ canvasElement, args }) => {
    const map = await openMap(canvasElement)
    await expect(await map.findByRole('alert')).toHaveTextContent('Peta tidak dapat dimuatkan')
    await userEvent.click(map.getByRole('button', { name: 'Cuba lagi' }))
    await expect(args.fetchCanvas).toHaveBeenCalledTimes(2)
  },
}
