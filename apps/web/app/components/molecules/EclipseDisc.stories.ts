import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import { viewAt } from '@wsb/core/eclipse'
import EclipseDisc from './EclipseDisc.vue'

// specs/eclipses/spec.md — molecule: the disc as it stands over Brunei.
const meta: Meta<typeof EclipseDisc> = {
  title: 'Molecules/EclipseDisc',
  component: EclipseDisc,
  args: { body: 'moon', view: viewAt('moon', new Date('2028-12-31T15:40Z')), label: 'Bulan' },
}
export default meta
type Story = StoryObj<typeof EclipseDisc>

export const MoonPartly: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('img', { name: 'Bulan' })).toBeVisible()
    await expect(canvasElement.querySelector('.umbra')).not.toHaveClass('red')
  },
}
export const MoonWhole: Story = {
  args: { view: viewAt('moon', new Date('2028-12-31T16:52Z')) },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.umbra')).toHaveClass('red')
  },
}
export const SunPartly: Story = {
  args: { body: 'sun', view: viewAt('sun', new Date('2028-07-22T02:02Z')) },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.sun')).toBeTruthy()
    await expect(canvasElement.querySelector('.corona')).toBeNull()
  },
}
export const SunWhole: Story = {
  args: { body: 'sun', view: viewAt('sun', new Date('2042-04-20T01:04Z')) },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.corona')).toBeTruthy()
  },
}
export const BelowTheHorizon: Story = {
  args: { body: 'sun', view: viewAt('sun', new Date('2027-08-02T11:30Z')) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Di bawah ufuk')).toBeVisible()
    await expect(canvasElement.querySelector('.sun')).toBeNull()
  },
}
