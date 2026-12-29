import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import FastingToday from './FastingToday.vue'
import type { RamadanDay } from '~/utils/fasting'

// specs/web/spec.md — organism: Home's fasting page.
const days: RamadanDay[] = Array.from({ length: 30 }, (_, index) => ({
  date: new Date(Date.UTC(2027, 1, 8 + index)).toISOString().slice(0, 10),
  day: index + 1,
  state: index < 6 ? 'fasted' : index < 8 ? 'missed' : null,
}))

const meta: Meta<typeof FastingToday> = {
  title: 'Organisms/FastingToday',
  component: FastingToday,
  args: {
    today: '2027-02-17',
    year: 1448,
    saved: null,
    ramadan: { days },
    background: 'aurora',
    yearText: (year: number) => `${year} (${year + 579})`,
    onAnswer: fn(),
    onUndo: fn(),
  },
}
export default meta
type Story = StoryObj<typeof FastingToday>

export const InRamadan: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Hari ke-10 Ramadan')).toBeVisible()
    await expect(
      canvas.getByText('Berpuasa 6 · Tertinggal 2'),
    ).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Tertinggal' }))
    await expect(args.onAnswer).toHaveBeenCalledWith(false)
  },
}

export const PlannedDay: Story = {
  args: { ramadan: null, year: 1447, today: '2027-01-05' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Ganti untuk Ramadan 1447 (2026)')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Ya' }))
    await expect(args.onAnswer).toHaveBeenCalledWith(true)
  },
}

const upcoming = [
  { date: '2027-01-06', year: 1419 },
  { date: '2027-01-08', year: 1447 },
]

export const UpcomingOnly: Story = {
  args: {
    ramadan: null,
    year: null,
    today: '2027-01-05',
    upcoming,
    yearText: (year: number) => (year === 1419 ? '1419 (1998/1999)' : `${year} (2026)`),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.queryByRole('button')).toBeNull()
    const rows = within(canvas.getByRole('region', { name: 'Ganti puasa akan datang' }))
      .getAllByRole('listitem')
    await expect(rows[0]).toHaveTextContent('Esok, 6 Jan')
    await expect(rows[0]).toHaveTextContent('Ramadan 1419 (1998/1999)')
    await expect(rows[1]).toHaveTextContent('Jum, 8 Jan 2027')
  },
}

export const PlannedDayWithUpcoming: Story = {
  args: { ramadan: null, year: 1447, today: '2027-01-05', upcoming },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: 'Ya' })).toBeVisible()
    await expect(canvas.getAllByRole('listitem')).toHaveLength(2)
  },
}

export const Saved: Story = {
  args: { saved: 'yes' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('status')).toHaveTextContent('Disimpan')
    await expect(canvas.queryByText('Adakah anda berpuasa hari ini?')).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: 'Buat asal' }))
    await expect(args.onUndo).toHaveBeenCalled()
  },
}

export const Declined: Story = {
  args: { ramadan: null, year: 1447, saved: 'no', upcoming },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('status')).toHaveTextContent('Hari ini sudah dikosongkan')
    await expect(canvas.getAllByRole('listitem')).toHaveLength(2)
  },
}

export const SaveFailed: Story = {
  args: { saved: 'yes', saveFailed: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('alert')).toBeVisible()
    await expect(canvas.queryByText('Disimpan')).toBeNull()
  },
}
