import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import RecitationOutline from './RecitationOutline.vue'

// specs/yasin-tahlil/spec.md — molecule: the parts of the page.
const meta: Meta<typeof RecitationOutline> = {
  title: 'Molecules/RecitationOutline',
  component: RecitationOutline,
  args: { parts: ['yasin', 'doaYasin', 'tahlil', 'doaTahlil'], current: 'yasin', onJump: fn() },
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
