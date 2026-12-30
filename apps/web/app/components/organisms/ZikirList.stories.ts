import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import ZikirList from './ZikirList.vue'

// specs/tasbih/spec.md — organism: the reader's zikir.
const items = [
  { id: 'tahlil', name: 'Tahlil', limits: [{ name: '', target: 100 }] },
  {
    id: 'fatimah',
    name: 'Zikir Fatimah',
    limits: [
      { name: 'سُبْحَانَ اللهِ', target: 33 },
      { name: 'الْحَمْدُ لِلّٰهِ', target: 33 },
      { name: 'اللهُ أَكْبَرُ', target: 34 },
    ],
  },
]
const meta: Meta<typeof ZikirList> = {
  title: 'Organisms/ZikirList',
  component: ZikirList,
  args: { items, onUse: fn(), onEdit: fn(), onRemove: fn(), onAdd: fn() },
}
export default meta
type Story = StoryObj<typeof ZikirList>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('سُبْحَانَ اللهِ')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Kira Tahlil' }))
    await expect(args.onUse).toHaveBeenCalledWith('tahlil')
    await userEvent.click(canvas.getByRole('button', { name: 'Edit Zikir Fatimah' }))
    await expect(args.onEdit).toHaveBeenCalledWith('fatimah')
    await userEvent.click(canvas.getByRole('button', { name: 'Padam Tahlil' }))
    await expect(args.onRemove).toHaveBeenCalledWith('tahlil')
  },
}
export const Empty: Story = {
  args: { items: [] },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Tambah zikir' }))
    await expect(args.onAdd).toHaveBeenCalled()
  },
}
export const LongNames: Story = {
  args: { items: [{ id: 'z1', name: 'Zikirpanjang'.repeat(5), limits: Array(20).fill({ name: 'Subhanallah', target: 9999 }) }] },
}
export const Full: Story = {
  args: { items: Array.from({ length: 50 }, (_, i) => ({ id: `z${i}`, name: `Zikir ${i + 1}`, limits: [{ name: '', target: 10 }] })) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('button', { name: 'Tambah zikir' })).toBeNull()
  },
}
