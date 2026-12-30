import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import ZikirEditor from './ZikirEditor.vue'

// specs/tasbih/spec.md — organism: one zikir's name and limits.
const meta: Meta<typeof ZikirEditor> = {
  title: 'Organisms/ZikirEditor',
  component: ZikirEditor,
  args: { onSave: fn(), onCancel: fn() },
}
export default meta
type Story = StoryObj<typeof ZikirEditor>

export const NewZikir: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.type(canvas.getByLabelText('Nama'), 'Selawat')
    const target = canvas.getByLabelText('Kiraan had 1')
    await userEvent.clear(target)
    await userEvent.type(target, '10')
    await userEvent.click(canvas.getByRole('button', { name: 'Simpan' }))
    await expect(args.onSave).toHaveBeenCalledWith({ name: 'Selawat', limits: [{ name: '', target: 10 }] })
  },
}
export const Reordered: Story = {
  args: {
    zikir: { name: 'Zikir', limits: [{ name: 'Satu', target: 1 }, { name: 'Dua', target: 2 }, { name: 'Tiga', target: 3 }] },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Alih had 3 ke atas' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Buang had 1' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Simpan' }))
    await expect(args.onSave).toHaveBeenCalledWith({
      name: 'Zikir', limits: [{ name: 'Tiga', target: 3 }, { name: 'Dua', target: 2 }],
    })
  },
}
export const Refused: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Tambah had' }))
    await userEvent.clear(canvas.getByLabelText('Kiraan had 2'))
    await userEvent.click(canvas.getByRole('button', { name: 'Simpan' }))
    await expect(canvas.getByRole('alert')).toBeVisible()
    await expect(canvas.getByLabelText('Kiraan had 2')).toHaveAttribute('aria-invalid', 'true')
    await expect(args.onSave).not.toHaveBeenCalled()
  },
}
/** Opening one to change it leaves the keyboard down. */
export const Changed: Story = {
  args: { zikir: { name: 'Tahlil', limits: [{ name: '', target: 100 }] } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByLabelText('Nama')).not.toHaveFocus()
  },
}
