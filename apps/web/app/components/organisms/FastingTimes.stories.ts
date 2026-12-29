import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import FastingTimes from './FastingTimes.vue'
import type { FastingTimesChart } from '~/utils/fasting'

// specs/web/spec.md — organism: Subuh and Maghrib until Ramadan, every state.
const days = Array.from({ length: 60 }, (_, index) => ({
  date: new Date(Date.UTC(2027, 0, 1 + index)).toISOString().slice(0, 10),
  label: `${index + 1}`,
  entries: {},
}))
const line = (prayer: 'subuh' | 'maghrib', label: string) => ({
  prayer, label, today: '05:05', ramadan: '05:15',
})
const series = (prayer: 'subuh' | 'maghrib', label: string, from: number) => {
  const values = days.map((_, index) => from + Math.round(index / 5))
  return { prayer, label, values, times: values.map(String) }
}
const chart: FastingTimesChart = {
  lines: [line('maghrib', 'Maghrib'), line('subuh', 'Subuh')],
  series: [series('maghrib', 'Maghrib', 390), series('subuh', 'Subuh', 300)],
  axis: { min: 270, max: 440, step: 30 },
  yTicks: [
    { value: 270, label: '04:30' },
    { value: 330, label: '05:30' },
    { value: 350, label: '17:30' },
    { value: 440, label: '19:00' },
  ],
  gap: { from: 330, to: 350 },
}

const meta: Meta<typeof FastingTimes> = {
  title: 'Organisms/FastingTimes',
  component: FastingTimes,
  args: {
    state: 'ready',
    district: 'Tutong',
    days,
    chart,
    xTicks: [{ index: 0, label: '1 Jan' }, { index: 59, label: '1 Mac' }],
    band: { from: 38, to: 59 },
  },
}
export default meta
type Story = StoryObj<typeof FastingTimes>

export const Ready: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('img')).toHaveLength(1)
    await expect(canvasElement.querySelectorAll('path')).toHaveLength(2)
    await expect(canvas.getByText(/tidak dipaparkan/)).toHaveClass('visually-hidden')
    await expect(canvas.getByText('Ramadan')).toBeVisible()
    await expect(canvas.getByRole('row', { name: 'Maghrib 05:05 05:15' })).toBeVisible()
    await expect(canvas.queryByRole('button')).toBeNull()
  },
}

export const EndsEarlyOffline: Story = {
  args: {
    stale: true,
    endsOn: '31 Disember 2027',
    chart: { ...chart, lines: chart.lines.map((item) => ({ ...item, ramadan: '' })) },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('status')).toBeVisible()
    await expect(canvas.getByRole('row', { name: 'Subuh 05:05 —' })).toBeVisible()
    await expect(canvas.getByText(/31 Disember 2027 belum tersedia/)).toBeVisible()
  },
}

export const Loading: Story = {
  args: { state: 'loading' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('Memuatkan…')
  },
}

export const Unavailable: Story = {
  args: { state: 'unavailable' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('img')).toBeNull()
  },
}
