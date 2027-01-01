import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import MoonFacts from './MoonFacts.vue'

// specs/moon-sighting/spec.md — molecule: named figures, some against the criterion.
const meta: Meta<typeof MoonFacts> = {
  title: 'Molecules/MoonFacts',
  component: MoonFacts,
  args: {
    facts: [
      { id: 'height', label: 'Tinggi', value: '4.8°', needs: 'perlu 3.0°', met: true },
      { id: 'distance', label: 'Jarak lengkung', value: '5.8°', needs: 'perlu 6.4°', met: false },
      { id: 'ijtimak', label: 'Ijtimak', value: '8 Januari 2027, 04:24' },
    ],
  },
}
export default meta
type Story = StoryObj<typeof MoonFacts>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('definition')).toHaveLength(3)
    await expect(canvas.getByText('perlu 6.4°')).toBeVisible()
  },
}
