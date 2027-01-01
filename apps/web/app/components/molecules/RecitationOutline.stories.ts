import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import RecitationOutline from './RecitationOutline.vue'

// specs/yasin-tahlil/spec.md — molecule: the parts of the page.
const meta: Meta<typeof RecitationOutline> = {
  title: 'Molecules/RecitationOutline',
  component: RecitationOutline,
  args: {
    items: [
      { id: 'yasin', label: 'Yasin' },
      { id: 'doaYasin', label: 'Doa Yasin' },
      { id: 'tahlil', label: 'Tahlil' },
      { id: 'doaTahlil', label: 'Doa Tahlil' },
    ],
    current: 'yasin',
    onJump: fn(),
  },
}
export default meta
type Story = StoryObj<typeof RecitationOutline>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('button').map((item) => item.textContent?.trim())).toEqual([
      'Yasin',
      'Doa Yasin',
      'Tahlil',
      'Doa Tahlil',
    ])
    await expect(canvas.getByRole('button', { name: 'Yasin' })).toHaveAttribute('aria-current', 'location')
    await userEvent.click(canvas.getByRole('button', { name: 'Tahlil' }))
    await expect(args.onJump).toHaveBeenCalledWith('tahlil')
  },
}
export const LastPart: Story = { args: { current: 'doaTahlil' } }
/** More than fit: the one being read is in sight, and a long name is cut. */
export const Many: Story = {
  args: {
    items: [...Array.from({ length: 12 }, (_, i) => ({ id: `s${i}`, label: `Bahagian ${i + 1}` })), { id: 'long', label: 'Doa '.repeat(30) }],
    current: 's9',
  },
  decorators: [() => ({ template: '<div style="display:flex;inline-size:320px"><story /></div>' })],
  play: async ({ canvasElement }) => {
    const bar = canvasElement.querySelector('nav')!.getBoundingClientRect()
    const marked = canvasElement.querySelector('[aria-current]')!.getBoundingClientRect()
    await expect(marked.left).toBeGreaterThanOrEqual(bar.left)
    await expect(marked.right).toBeLessThanOrEqual(bar.right)
  },
}
