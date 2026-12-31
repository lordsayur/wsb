import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import FavouriteButton from './FavouriteButton.vue'

// specs/mosques/spec.md — atom: the star that makes a mosque a favourite.
const meta: Meta<typeof FavouriteButton> = {
  title: 'Atoms/FavouriteButton',
  component: FavouriteButton,
  args: { name: 'Masjid Kampong Beribi', on: false, onToggle: fn() },
}
export default meta
type Story = StoryObj<typeof FavouriteButton>

export const Off: Story = {
  play: async ({ canvasElement, args }) => {
    const star = within(canvasElement).getByRole('button', { name: 'Kegemaran: Masjid Kampong Beribi', pressed: false })
    await expect(star.getBoundingClientRect().height).toBeGreaterThanOrEqual(44)
    await userEvent.click(star)
    await expect(args.onToggle).toHaveBeenCalledOnce()
  },
}
export const On: Story = {
  args: { on: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { pressed: true })).toBeVisible()
  },
}
export const Labelled: Story = { args: { labelled: true } }
export const LabelledOn: Story = { args: { labelled: true, on: true } }
