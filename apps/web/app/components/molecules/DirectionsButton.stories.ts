import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, userEvent, waitFor, within } from '@storybook/test'
import DirectionsButton from './DirectionsButton.vue'

// specs/mosques/spec.md — molecule: Directions, and the choice of map app.
const meta: Meta<typeof DirectionsButton> = {
  title: 'Molecules/DirectionsButton',
  component: DirectionsButton,
  args: { to: { name: 'Masjid Kampong Beribi', lat: 4.88771, lng: 114.90068 } },
}
export default meta
type Story = StoryObj<typeof DirectionsButton>

const body = within(document.body)
async function openSheet(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole('button', { name: 'Arah ke sini' }))
  return body.findByRole('dialog', { name: 'Buka arah dengan' })
}
const gone = () => waitFor(() => expect(body.queryByRole('dialog')).toBeNull())

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const sheet = await openSheet(canvasElement)
    const links = within(sheet).getAllByRole('link')
    await expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Google Maps',
      'Apple Maps',
      'Waze',
    ])
    for (const link of links) {
      await expect(link.getAttribute('href')).toContain('4.88771,114.90068')
    }
  },
}
export const Quiet: Story = { args: { quiet: true } }
export const HandleCloses: Story = {
  play: async ({ canvasElement }) => {
    const sheet = await openSheet(canvasElement)
    await userEvent.click(within(sheet).getByRole('button', { name: 'Tutup' }))
    await gone()
    await expect(within(canvasElement).getByRole('button')).toHaveFocus()
  },
}
export const TapOutsideCloses: Story = {
  play: async ({ canvasElement }) => {
    const sheet = await openSheet(canvasElement)
    sheet.click()
    await gone()
  },
}
