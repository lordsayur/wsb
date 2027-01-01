import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import CrescentShape from './CrescentShape.vue'

// specs/moon-sighting/spec.md — atom: the moon as it stands.
const meta: Meta<typeof CrescentShape> = {
  title: 'Atoms/CrescentShape',
  component: CrescentShape,
  args: { label: 'Bentuk anak bulan', lit: 0.02, tilt: 200 },
  decorators: [() => ({ template: '<div style="inline-size: 8rem"><story /></div>' })],
}
export default meta
type Story = StoryObj<typeof CrescentShape>

export const Thin: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('img', { name: 'Bentuk anak bulan' })).toBeVisible()
    await expect(canvasElement.querySelector('.lit')).toHaveAttribute('transform', 'rotate(200)')
  },
}
/** Hours after the new moon: still a hairline, not nothing. */
export const Hairline: Story = {
  args: { lit: 0.0005 },
  play: async ({ canvasElement }) => {
    const box = canvasElement.querySelector<SVGPathElement>('.lit')!.getBBox()
    await expect(box.width).toBeGreaterThan(80)
  },
}
export const PastHalf: Story = { args: { lit: 0.8, tilt: 90 } }
