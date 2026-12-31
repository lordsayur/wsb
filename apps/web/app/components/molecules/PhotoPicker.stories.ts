import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, waitFor, within } from '@storybook/test'
import { defineComponent, h, ref } from 'vue'
import type { SuggestedPhoto } from '~/composables/useSuggest'
import PhotoPicker from './PhotoPicker.vue'

// specs/mosques/spec.md — molecule: one photo of a mosque that is not listed yet.
const changed = fn()
const Kept = defineComponent({
  setup() {
    const photo = ref<SuggestedPhoto | null>(null)
    return () =>
      h(PhotoPicker, {
        modelValue: photo.value,
        'onUpdate:modelValue': (now: SuggestedPhoto | null) => {
          photo.value = now
          changed(now)
        },
      })
  },
})
const picture = async (type = 'image/png') => {
  const canvas = Object.assign(document.createElement('canvas'), { width: 400, height: 300 })
  canvas.getContext('2d')!.fillRect(0, 0, 200, 300)
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type))
  return new File([blob!], 'masjid.png', { type })
}
const meta: Meta<typeof PhotoPicker> = {
  title: 'Molecules/PhotoPicker',
  component: PhotoPicker,
  args: { modelValue: null, 'onUpdate:modelValue': fn() },
}
export default meta
type Story = StoryObj<typeof PhotoPicker>

export const Default: Story = {}
export const Busy: Story = { args: { busy: true } }
export const PickAndRemove: Story = {
  render: () => h(Kept),
  play: async ({ canvasElement }) => {
    changed.mockClear()
    const canvas = within(canvasElement)
    await userEvent.upload(canvas.getByLabelText('Tambah gambar'), await picture())
    await expect(await canvas.findByRole('img', { name: 'Gambar' })).toBeVisible()
    // Always drawn anew, however small it is.
    const { full, small } = changed.mock.lastCall![0]
    await expect([full.type, small.type]).toEqual(['image/jpeg', 'image/jpeg'])
    await userEvent.click(canvas.getByRole('button', { name: 'Buang gambar' }))
    await waitFor(() => expect(canvas.queryByRole('img')).toBeNull())
    await expect(changed).toHaveBeenLastCalledWith(null)
  },
}
export const NotAPhoto: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.upload(canvas.getByLabelText('Tambah gambar'), new File(['x'], 'x.jpg', { type: 'image/jpeg' }))
    await expect(await canvas.findByRole('alert')).toHaveTextContent('tidak dapat dibaca')
    await expect(args['onUpdate:modelValue']).not.toHaveBeenCalled()
  },
}
