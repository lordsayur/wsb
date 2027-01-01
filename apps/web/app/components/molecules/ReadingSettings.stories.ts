import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import ReadingSettings from './ReadingSettings.vue'

// specs/yasin-tahlil/spec.md — molecule: size of the text and the paper.
const meta: Meta<typeof ReadingSettings> = {
  title: 'Molecules/ReadingSettings',
  component: ReadingSettings,
  args: {
    show: true,
    size: 1,
    paper: 'sepia',
    own: '#e8dcc8',
    home: '#35463d',
    onClose: fn(),
    'onUpdate:size': fn(),
    'onUpdate:paper': fn(),
    'onUpdate:own': fn(),
  },
}
export default meta
type Story = StoryObj<typeof ReadingSettings>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: /Sepia/ })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(canvas.getByRole('button', { name: /Malam/ }))
    await expect(args['onUpdate:paper']).toHaveBeenLastCalledWith('night')
    await userEvent.click(canvas.getByRole('button', { name: /Ikut laman utama/ }))
    await expect(args['onUpdate:paper']).toHaveBeenLastCalledWith('home')
    await userEvent.click(canvas.getByRole('button', { name: 'Besarkan teks' }))
    await expect(args['onUpdate:size']).toHaveBeenLastCalledWith(2)
    await userEvent.click(canvas.getByRole('button', { name: 'Tutup' }))
    await expect(args.onClose).toHaveBeenCalled()
  },
}
export const OwnColour: Story = { args: { paper: 'own', own: '#24405a' } }
export const Closed: Story = {
  args: { show: false },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('dialog')).toBeNull()
  },
}
