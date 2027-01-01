import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import { eveningAt } from '@wsb/core/moon'
import { lowSkyFrame } from '~/utils/moon'
import HomeMoon from './HomeMoon.vue'

// specs/moon-sighting/spec.md — organism: the summary's moon page, every state.
const { sky } = eveningAt('tanjungBatu', '2027-01-08')
const meta: Meta<typeof HomeMoon> = {
  title: 'Organisms/HomeMoon',
  component: HomeMoon,
  args: {
    state: 'ready',
    title: 'Syaaban 1448',
    when: '7 hari lagi ke petang Jumaat, 8 Januari 2027',
    forecast: {
      picture: { sky, frame: lowSkyFrame(sky), label: 'Langit barat', minimum: '3.0°' },
      facts: [
        { id: 'height', label: 'Tinggi', value: '4.8°', needs: 'perlu 3.0°', met: true },
        { id: 'distance', label: 'Jarak lengkung', value: '5.8°', needs: 'perlu 6.4°', met: false },
      ],
      answer: {
        title: 'Syaaban 1448',
        starts: 'Bermula Ahad, 10 Januari 2027',
        basis: 'Daripada Taqwim',
        verdict: 'Anak bulan dijangka tidak kelihatan.',
        reason: '',
      },
    },
    stale: false,
    background: 'aurora',
    onRetry: fn(),
  },
  render: (args) => ({
    components: { HomeMoon },
    setup: () => ({ args }),
    template: '<HomeMoon v-bind="args"><a href="#all">Lihat simulasi</a></HomeMoon>',
  }),
}
export default meta
type Story = StoryObj<typeof HomeMoon>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const page = within(canvasElement).getByRole('region', { name: 'Syaaban 1448' })
    await expect(within(page).getByText(/^7 hari lagi/)).toBeVisible()
    await expect(within(page).getByText('Bermula Ahad, 10 Januari 2027')).toBeVisible()
    await expect(within(page).getByRole('link', { name: 'Lihat simulasi' })).toBeVisible()
  },
}
export const OnPattern: Story = { args: { background: 'tenunan' } }
export const Offline: Story = {
  args: { stale: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toBeVisible()
  },
}
export const Loading: Story = {
  args: { state: 'loading', forecast: null },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('Memuatkan…')
  },
}
export const Unavailable: Story = {
  args: { state: 'unavailable', forecast: null },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Cuba lagi' }))
    await expect(args.onRetry).toHaveBeenCalledOnce()
    await expect(within(canvasElement).getByText(/^7 hari lagi/)).toBeVisible()
  },
}
