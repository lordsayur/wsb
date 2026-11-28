import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import PageShell from './PageShell.vue'

// specs/web/spec.md — atom: page shell; reading and wide measures.
const meta: Meta<typeof PageShell> = {
  title: 'Atoms/PageShell',
  component: PageShell,
  render: (args) => ({
    components: { PageShell },
    setup: () => ({ args }),
    template:
      '<PageShell v-bind="args"><h1>Tentang</h1><p>Kandungan halaman.</p></PageShell>',
  }),
}
export default meta

type Story = StoryObj<typeof PageShell>

export const Reading: Story = {
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('heading', { name: 'Tentang' }),
    ).toBeVisible()
    await expect(canvasElement.querySelector('main')).toHaveClass('is-reading')
  },
}

export const Wide: Story = {
  args: { measure: 'wide' },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('main')).toHaveClass('is-wide')
  },
}

export const LongContent: Story = {
  render: () => ({
    components: { PageShell },
    template:
      '<PageShell><p v-for="n in 60" :key="n">Baris {{ n }} kandungan yang panjang supaya halaman perlu menatal.</p></PageShell>',
  }),
  play: async ({ canvasElement }) => {
    const page = canvasElement.querySelector('.page') as HTMLElement
    await expect(page.scrollHeight).toBeGreaterThan(page.clientHeight)
  },
}
