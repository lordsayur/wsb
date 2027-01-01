import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, waitFor } from '@storybook/test'
import { eclipsesOf, passesAround, shadowAt } from '@wsb/core/eclipse'
import EclipseScene from './EclipseScene.vue'

// specs/eclipses/spec.md — organism: the 3D scene. Small, as it is drawn in software here.
const passes = passesAround(eclipsesOf('moon').find(({ greatest }) => greatest.toISOString().startsWith('2028-12-31'))!)
const meta: Meta<typeof EclipseScene> = {
  title: 'Organisms/EclipseScene',
  component: EclipseScene,
  decorators: [() => ({ template: '<div style="inline-size: 280px; block-size: 200px"><story /></div>' })],
  args: {
    body: 'moon',
    view: 'side',
    shadow: shadowAt('moon', new Date('2028-12-31T16:52Z')),
    label: 'Gerhana bulan penuh',
    names: { sun: 'Matahari', earth: 'Bumi', moon: 'Bulan', brunei: 'Brunei' },
  },
}
export default meta
type Story = StoryObj<typeof EclipseScene>

const drawn = (root: HTMLElement) =>
  waitFor(() => expect(root.querySelector('.scene')).toHaveAttribute('data-ready'), { timeout: 10_000 })
const tags = (root: HTMLElement) => [...root.querySelectorAll('.tag')].map((tag) => tag.textContent)

export const TheMoon: Story = {
  play: async ({ canvasElement }) => {
    await drawn(canvasElement)
    await expect(tags(canvasElement)).toEqual(['Matahari', 'Bumi', 'Bulan'])
    // A finger on it turns the scene, whichever way it goes, and never the page.
    await expect(canvasElement.querySelector('canvas')!.style.touchAction).toBe('none')
  },
}
export const TheSunCloseUp: Story = {
  args: { body: 'sun', view: 'close', shadow: shadowAt('sun', new Date('2042-04-20T02:16Z')) },
  play: async ({ canvasElement }) => {
    await drawn(canvasElement)
    await expect(tags(canvasElement)).toContain('Brunei')
  },
}
// To look at only, as each costs a software renderer seconds.
export const AlongTheShadow: Story = { args: { view: 'along' }, tags: ['!test'] }
export const Months: Story = {
  args: { passes, pass: passes[9], shadow: shadowAt('moon', passes[9]!.at) },
  tags: ['!test'],
}
