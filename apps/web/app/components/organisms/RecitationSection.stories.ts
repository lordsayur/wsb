import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import { RECITATION } from '@wsb/data/recitation'
import RecitationSection from './RecitationSection.vue'

// specs/yasin-tahlil/spec.md — organism: one part of the recitation.
const [yasin, doaYasin, tahlil, doaTahlil] = RECITATION
const meta: Meta<typeof RecitationSection> = {
  title: 'Organisms/RecitationSection',
  component: RecitationSection,
  args: { part: tahlil, counts: {}, onStep: fn(), onReset: fn() },
}
export default meta
type Story = StoryObj<typeof RecitationSection>

const sized = (size: string): Partial<Story> => ({
  decorators: [() => ({ template: `<div style="--ayah-size: ${size}; max-width: 358px"><story /></div>` })],
  play: async ({ canvasElement }) => {
    // With the margin of the page, which a tinted passage reaches into.
    const box = canvasElement.querySelector<HTMLElement>('.recitation')!.parentElement!
    box.style.paddingInline = 'var(--space-5)'
    await expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth)
  },
})

export const Tahlil: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Bagi lelaki')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: /0 daripada 100/ }))
    await expect(args.onStep).toHaveBeenCalledWith(expect.objectContaining({ repeat: 100 }), 1)
  },
}
export const Yasin: Story = {
  args: { part: yasin },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(/﴿٨٣﴾/)).toBeVisible()
    await expect(canvas.getAllByRole('button', { name: /^Ketik untuk mengira/ })).toHaveLength(3)
  },
}
export const YasinPrayer: Story = { args: { part: doaYasin } }
export const Complete: Story = {
  args: { part: doaTahlil, counts: Object.fromEntries(doaTahlil!.blocks.map(({ id }) => [id, 3])) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('Selesai')
  },
}
export const SmallestText: Story = sized('1.35rem')
export const LargestText: Story = sized('3.2rem')
