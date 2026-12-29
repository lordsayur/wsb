import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import FastingYears from './FastingYears.vue'
import type { FastState, RamadanDay, YearBalance } from '~/utils/fasting'

// specs/fasting/spec.md — organism: missed fasts by year.
const row = (year: number, extra: Partial<YearBalance> = {}): YearBalance => ({
  year, missed: 5, dated: 0, least: 1, done: 1, planned: 2, left: 4, toPlan: 2, empty: false,
  settled: false, archived: false, ...extra,
})

const meta: Meta<typeof FastingYears> = {
  title: 'Organisms/FastingYears',
  component: FastingYears,
  args: { balances: [row(1446), row(1447)], latestYear: 1447, yearText: (year: number) => `${year} (${year + 579})`, current: false, today: '2027-04-01', daysOf: () => [], onSet: fn(), onLog: fn(), onRemove: fn(), onArchive: fn() },
}
export default meta
type Story = StoryObj<typeof FastingYears>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Tambah satu, Ramadan 1446 (2025)' }))
    await expect(args.onSet).toHaveBeenCalledWith(1446, 6)
    await expect(canvas.getAllByText('4 lagi')).toHaveLength(2)
    await expect(canvas.queryByRole('combobox')).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: 'Tambah tahun' }))
    await expect(canvas.getByRole('combobox')).toHaveFocus()
    // Years already listed are not offered again.
    await expect(canvas.queryByRole('option', { name: 'Ramadan 1447 (2026)' })).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: 'Tambah' }))
    await expect(args.onSet).toHaveBeenCalledWith(1445, 1)
    await expect(canvas.getByRole('button', { name: 'Tambah tahun' })).toHaveFocus()
  },
}

export const NothingRecorded: Story = {
  args: { balances: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(/Ramadan tahun mana/)).toBeVisible()
    await expect(canvas.queryByRole('list')).toBeNull()
    // Nothing else to do here, so the choice is open.
    await expect(canvas.getByRole('combobox')).toBeVisible()
  },
}

const paid = { missed: 5, done: 5, planned: 0, left: 0, toPlan: 0, settled: true }

export const RepaidAndArchived: Story = {
  args: { balances: [row(1445, { ...paid, archived: true }), row(1446, paid), row(1447)] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    // Only the repaid year may be archived.
    await expect(canvas.getAllByRole('button', { name: /^Arkibkan/ })).toHaveLength(1)
    await userEvent.click(canvas.getByRole('button', { name: 'Arkibkan Ramadan 1446 (2025)' }))
    await expect(args.onArchive).toHaveBeenLastCalledWith(1446, true)
    // The archived year waits in a closed section.
    await expect(canvas.getByText('Ramadan 1445 (2024)')).not.toBeVisible()
    await userEvent.click(canvas.getByText('Diarkibkan (1)'))
    await userEvent.click(canvas.getByRole('button', { name: 'Pulihkan Ramadan 1445 (2024)' }))
    await expect(args.onArchive).toHaveBeenLastCalledWith(1445, false)
    await userEvent.click(canvas.getByRole('button', { name: 'Tambah tahun' }))
    await expect(canvas.queryByRole('option', { name: /1445/ })).toBeNull()
  },
}

export const AllArchived: Story = {
  args: { balances: [row(1447, { ...paid, archived: true })] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/Semua tahun telah diarkibkan/)).toBeVisible()
  },
}

export const AtTheLimits: Story = {
  args: {
    balances: [
      row(1445, { missed: 30 }),
      row(1446, { missed: 1 }),
      row(1447, { missed: 0, done: 0, planned: 0, left: 0, least: 0, empty: true }),
    ],
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: 'Tambah satu, Ramadan 1445 (2024)' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Kurang satu, Ramadan 1446 (2025)' })).toBeDisabled()
    await userEvent.click(canvas.getByRole('button', { name: 'Buang Ramadan 1447 (2026)' }))
    await expect(args.onRemove).toHaveBeenCalledWith(1447)
  },
}

/** Ramadan 1448 with its first days logged: 1 fasted, 2 and 3 missed. */
const logged: Record<number, FastState> = { 1: 'fasted', 2: 'missed', 3: 'missed' }
const daysOf = (year: number): RamadanDay[] =>
  year < 1448
    ? []
    : Array.from({ length: 30 }, (_, index) => ({
        date: new Date(Date.UTC(2027, 1, 8 + index)).toISOString().slice(0, 10),
        day: index + 1,
        state: logged[index + 1] ?? null,
      }))
const dated = { missed: 5, dated: 2, least: 2, done: 0, planned: 0, left: 5, toPlan: 5 }

export const DatesAndNumber: Story = {
  args: { balances: [row(1447), row(1448, dated)], latestYear: 1448, daysOf },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    // Closed at first, and only the year with dates opens.
    await expect(canvas.queryByRole('group')).toBeNull()
    await expect(canvas.queryByRole('button', { name: 'Ramadan 1447 (2026)' })).toBeNull()
    const year = canvas.getByRole('button', { name: 'Ramadan 1448 (2027)' })
    await expect(year).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(year)
    await expect(year).toHaveAttribute('aria-expanded', 'true')
    // A day is marked, a marked one cleared, and one logged as fasted corrected.
    await userEvent.click(canvas.getByRole('button', { name: /^Hari ke-4 Ramadan/ }))
    await expect(args.onLog).toHaveBeenLastCalledWith('2027-02-11', 'missed')
    await userEvent.click(canvas.getByRole('button', { name: /^Hari ke-2 .*Tertinggal$/ }))
    await expect(args.onLog).toHaveBeenLastCalledWith('2027-02-09', null)
    await userEvent.click(canvas.getByRole('button', { name: /^Hari ke-1 .*Berpuasa$/ }))
    await expect(args.onLog).toHaveBeenLastCalledWith('2027-02-08', 'missed')
    // Each day has its Masihi date, with the month where it begins.
    await expect(canvas.getByRole('button', { name: /^Hari ke-22 / })).toHaveTextContent('1/3')
    await expect(canvas.getByRole('button', { name: /^Hari ke-5 / })).toHaveTextContent('12')
    // The days with no date are the rest of the five.
    await expect(canvas.getByLabelText('Tertinggal, tarikh tidak diketahui')).toHaveTextContent('3')
    await userEvent.click(canvas.getByRole('button', { name: 'Tambah satu, Ramadan 1448 (2027)' }))
    await expect(args.onSet).toHaveBeenLastCalledWith(1448, 6)
    await userEvent.click(year)
    await expect(canvas.queryByRole('group')).toBeNull()
  },
}

const none = { missed: 0, dated: 0, least: 0, done: 0, planned: 0, left: 0, toPlan: 0, empty: true }

export const DuringRamadan: Story = {
  args: { balances: [row(1448, none)], latestYear: 1448, current: true, today: '2027-02-10', daysOf },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Open by itself; days to come wait, and the year cannot be removed.
    await expect(canvas.getByRole('group')).toBeVisible()
    await expect(canvas.getByRole('button', { name: /^Hari ke-3 / })).toBeEnabled()
    await expect(canvas.getByRole('button', { name: /^Hari ke-4 / })).toBeDisabled()
    await expect(canvas.queryByRole('button', { name: /^Buang/ })).toBeNull()
    await expect(canvas.getByRole('button', { name: /^Kurang satu/ })).toBeDisabled()
  },
}

export const AddsAYearWithDates: Story = {
  args: { balances: [], latestYear: 1448, daysOf },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Tambah' }))
    await expect(args.onSet).toHaveBeenLastCalledWith(1448, 0)
  },
}

export const DatedAtTheLimit: Story = {
  args: {
    balances: [row(1448, { ...dated, missed: 30, left: 30 })], latestYear: 1448, current: true, daysOf,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: /^Tambah satu/ })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: /^Kurang satu/ })).toBeEnabled()
  },
}
