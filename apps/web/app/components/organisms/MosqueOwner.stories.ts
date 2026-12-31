import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, waitFor, within } from '@storybook/test'
import { ref } from 'vue'
import MosqueOwner from './MosqueOwner.vue'

// specs/mosques/spec.md — organism: whose a mosque is.
const meta: Meta<typeof MosqueOwner> = {
  title: 'Organisms/MosqueOwner',
  component: MosqueOwner,
  args: { privatelyOwned: false, busy: false, onSave: fn() },
}
export default meta
type Story = StoryObj<typeof MosqueOwner>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('radio', { name: 'Kerajaan' })).toBeChecked()
    await userEvent.click(canvas.getByRole('radio', { name: 'Persendirian' }))
    await expect(args.onSave).toHaveBeenCalledWith(true)
  },
}
export const Private: Story = {
  args: { privatelyOwned: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('radio', { name: 'Persendirian' })).toBeChecked()
    await userEvent.click(canvas.getByRole('radio', { name: 'Kerajaan' }))
    await expect(args.onSave).toHaveBeenCalledWith(false)
  },
}
/** A save that fails leaves it as it was. */
export const Failed: Story = {
  render: () => ({
    components: { MosqueOwner },
    setup() {
      const busy = ref(false)
      function save() {
        busy.value = true
        setTimeout(() => (busy.value = false), 50)
      }
      return { busy, save }
    },
    template: '<MosqueOwner :privately-owned="false" :busy="busy" @save="save" />',
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('radio', { name: 'Persendirian' }))
    await expect(canvas.getByRole('radio', { name: 'Persendirian' })).toBeChecked()
    await waitFor(() => expect(canvas.getByRole('radio', { name: 'Kerajaan' })).toBeChecked())
  },
}
export const Busy: Story = {
  args: { busy: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('radio', { name: 'Kerajaan' })).toBeDisabled()
  },
}
