import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import MapCredit from './MapCredit.vue'

// specs/mosques/spec.md — atom: whose data the map is made of.
const meta: Meta<typeof MapCredit> = { title: 'Atoms/MapCredit', component: MapCredit }
export default meta

export const Default: StoryObj<typeof MapCredit> = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('link', { name: '© OpenStreetMap' })).toBeVisible()
  },
}
