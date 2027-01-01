import type { Meta, StoryObj } from '@storybook/vue3'
import { expect } from '@storybook/test'
import { eclipsesOf, passesAround, shadowAt } from '@wsb/core/eclipse'
import EclipseFlat from './EclipseFlat.vue'

// specs/eclipses/spec.md — molecule: the scene without 3D.
const at = new Date('2028-12-31T16:52Z')
const passes = passesAround(eclipsesOf('moon').find(({ greatest }) => greatest.getUTCFullYear() === 2028 && greatest.getUTCMonth() === 11)!)
const meta: Meta<typeof EclipseFlat> = {
  title: 'Molecules/EclipseFlat',
  component: EclipseFlat,
  args: {
    body: 'moon',
    shadow: shadowAt('moon', at),
    label: 'Gerhana',
    names: { sun: 'Matahari', earth: 'Bumi', moon: 'Bulan' },
  },
}
export default meta
type Story = StoryObj<typeof EclipseFlat>

export const MoonInTheShadow: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.moon')).toHaveClass('dark')
  },
}
export const MoonBefore: Story = {
  args: { shadow: shadowAt('moon', new Date('2028-12-31T12:00Z')) },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.moon')).not.toHaveClass('dark')
  },
}
export const TotalOfTheSun: Story = {
  args: { body: 'sun', shadow: shadowAt('sun', new Date('2027-08-02T10:07Z')) },
}
export const RingOfTheSun: Story = {
  args: { body: 'sun', shadow: shadowAt('sun', new Date('2027-02-06T16:00Z')) },
}
export const Months: Story = {
  args: { passes, pass: passes[9], shadow: shadowAt('moon', passes[9]!.at) },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('.other')).toHaveLength(12)
    await expect(canvasElement.querySelector('.moon')).not.toHaveClass('dark')
  },
}
