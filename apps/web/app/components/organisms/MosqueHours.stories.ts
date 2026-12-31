import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import MosqueHours from './MosqueHours.vue'
import { expectDatesFit, onNarrowPhone } from '~/utils/narrowPhone'

// specs/mosques/spec.md — organism: opening hours, both times or none.
const meta: Meta<typeof MosqueHours> = {
  title: 'Organisms/MosqueHours',
  component: MosqueHours,
  args: { hours: { opens: '04:30:00', closes: '21:30:00' }, onSave: fn() },
}
export default meta
type Story = StoryObj<typeof MosqueHours>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const save = canvas.getByRole('button', { name: 'Simpan waktu' })
    const closes = canvas.getByLabelText('Tutup')
    await userEvent.clear(closes)
    await userEvent.click(save)
    await expect(canvas.getByRole('alert')).toHaveTextContent('kedua-dua')
    await userEvent.type(closes, '04:00')
    await userEvent.click(save)
    await expect(canvas.getByRole('alert')).toHaveTextContent('selepas waktu buka')
    await expect(args.onSave).not.toHaveBeenCalled()
    await userEvent.clear(closes)
    await userEvent.type(closes, '22:00')
    await userEvent.click(save)
    await expect(args.onSave).toHaveBeenCalledWith({ opens: '04:30', closes: '22:00' })
    await expect(canvas.queryByRole('alert')).toBeNull()
  },
}
export const NotSet: Story = { args: { hours: { opens: null, closes: null } } }
export const Busy: Story = { args: { busy: true } }
export const NarrowPhone: Story = {
  decorators: [onNarrowPhone],
  play: async ({ canvasElement }) => {
    await expectDatesFit(canvasElement)
  },
}
