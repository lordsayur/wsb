import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import { MINI_APP_IDS } from '@wsb/data/menu'
import MiniAppSwitches from './MiniAppSwitches.vue'

// specs/web/spec.md (Admin menu) — organism: one switch for each mini app.
const meta: Meta<typeof MiniAppSwitches> = {
  title: 'Organisms/MiniAppSwitches',
  component: MiniAppSwitches,
  args: { hidden: ['doa'], busy: null, onSet: fn() },
}
export default meta
type Story = StoryObj<typeof MiniAppSwitches>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('switch', { checked: true })).toHaveLength(MINI_APP_IDS.length - 1)
    const doa = canvas.getByRole('switch', { name: 'Doa pilihan' })
    await expect(doa).not.toBeChecked()
    await userEvent.click(doa)
    await expect(args.onSet).toHaveBeenCalledWith('doa', true)
    // Nothing was stored, as when a save fails: it stands where it stood.
    await expect(doa).not.toBeChecked()
  },
}
/** The one being saved already shows what was chosen; no second change until then. */
export const Saving: Story = {
  args: { busy: 'doa' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('switch', { name: 'Doa pilihan' })).toBeChecked()
    const tasbih = canvas.getByRole('switch', { name: 'Tasbih' })
    await userEvent.click(tasbih)
    await expect(args.onSet).not.toHaveBeenCalled()
    await expect(tasbih).toBeChecked()
    await expect(tasbih).toHaveFocus()
  },
}
export const AllHidden: Story = { args: { hidden: MINI_APP_IDS } }
