import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import MoonSites from './MoonSites.vue'
import type { MoonSiteItem } from '~/utils/moon'

// specs/moon-sighting/spec.md — organism: the sighting evening from every site.
const site = (id: MoonSiteItem['id'], name: string, met: boolean): MoonSiteItem => ({
  id,
  name,
  met,
  verdict: met ? 'Memenuhi kriteria' : 'Tidak memenuhi kriteria',
  facts: [
    { id: 'sunset', label: 'Matahari terbenam', value: '18:31' },
    { id: 'moonset', label: 'Bulan terbenam', value: '18:43' },
    { id: 'height', label: 'Tinggi bulan', value: '2.4°' },
    { id: 'distance', label: 'Jarak dari matahari', value: '4.7°' },
    { id: 'up', label: 'Tempoh di atas ufuk', value: '12 minit' },
  ],
})
const meta: Meta<typeof MoonSites> = {
  title: 'Organisms/MoonSites',
  component: MoonSites,
  args: { items: [site('tanjungBatu', 'Tanjung Batu', false), site('bukitLumut', 'Bukit Lumut', true)] },
}
export default meta
type Story = StoryObj<typeof MoonSites>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('heading', { name: 'Bukit Lumut' })).toBeVisible()
    await expect(canvas.getByText('Memenuhi kriteria')).toBeVisible()
    await expect(canvas.getByText('Tidak memenuhi kriteria')).toBeVisible()
  },
}
