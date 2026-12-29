import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import FastingPlanner from './FastingPlanner.vue'
import type { YearBalance } from '~/utils/fasting'

// specs/fasting/spec.md — organism: choose a year, then its repayment days.
const row = (year: number, toPlan: number, left = 3): YearBalance => ({
  year, missed: 5, dated: 0, least: 1, done: 5 - left, planned: left - toPlan, left, toPlan, empty: false,
  settled: left === 0, archived: false,
})

const meta: Meta<typeof FastingPlanner> = {
  title: 'Organisms/FastingPlanner',
  component: FastingPlanner,
  args: {
    balances: [row(1446, 0), row(1447, 2)],
    repayments: [
      { date: '2027-01-04', year: 1446, status: 'done' },
      { date: '2027-01-05', year: 1446, status: 'due' },
      { date: '2027-01-07', year: 1447, status: 'planned' },
      { date: '2027-01-08', year: 1446, status: 'blocked' },
    ],
    today: '2027-01-05',
    latestYear: 1447,
    ramadan: {
      year: 1448, start: '2027-02-08', end: '2027-03-09', estimated: false, tentative: true,
    },
    firstMonth: '2026-03',
    lastMonth: '2027-02',
    allowed: (date: string) => date < '2027-02-08',
    yearText: (year: number) => `${year} (${year + 579})`,
    onToggle: fn(),
  },
}
export default meta
type Story = StoryObj<typeof FastingPlanner>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    // 1446 has every day planned, so there is only one year and nothing to choose.
    await expect(canvas.queryByRole('combobox')).toBeNull()
    await expect(canvas.getByRole('status')).toHaveTextContent('2 lagi')
    await expect(canvas.queryByText('Ketik hari untuk merancang')).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: /20 Januari 2027$/ }))
    await expect(args.onToggle).toHaveBeenLastCalledWith('2027-01-20', 1447)
    await userEvent.click(canvas.getByRole('button', { name: /^Batalkan .*7 Januari 2027/ }))
    await expect(args.onToggle).toHaveBeenLastCalledWith('2027-01-07', 1447)
    // The one to change and the next planned; the rest wait behind a button.
    await expect(canvas.getAllByRole('listitem')).toHaveLength(2)
    await expect(canvas.getByText(/Tidak boleh berpuasa/)).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Tunjuk semua (4)' }))
    await expect(canvas.getAllByRole('listitem')).toHaveLength(4)
    await userEvent.click(canvas.getByRole('button', { name: 'Tunjuk sedikit' }))
    await expect(canvas.getAllByRole('listitem')).toHaveLength(2)
  },
}

export const LatestYearFirst: Story = {
  args: { balances: [row(1444, 1), row(1446, 2), row(1447, 2)], repayments: [] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Ketik hari untuk merancang')).toBeVisible()
    const chooser = canvas.getByRole('combobox')
    await expect(chooser).toHaveValue('1447')
    await expect(canvas.getAllByRole('option').map((item) => (item as HTMLOptionElement).value))
      .toEqual(['1447', '1444', '1446'])
    // The order is only a suggestion.
    await userEvent.selectOptions(chooser, '1446')
    await userEvent.click(canvas.getByRole('button', { name: /20 Januari 2027$/ }))
    await expect(args.onToggle).toHaveBeenLastCalledWith('2027-01-20', 1446)
    await expect(chooser).toHaveValue('1446')
  },
}

export const LongList: Story = {
  args: {
    repayments: Array.from({ length: 9 }, (_, index) => ({
      date: `2027-01-1${index}`, year: 1447, status: 'planned' as const,
    })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3)
    await expect(canvas.getByRole('button', { name: 'Tunjuk semua (9)' })).toBeVisible()
  },
}

export const StopsAtRamadan: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const next = canvas.getByRole('button', { name: 'Bulan seterusnya' })
    await userEvent.click(next)
    await userEvent.click(next)
    await expect(canvas.getByRole('group', { name: 'Februari 2027' })).toBeVisible()
    await expect(canvas.getByRole('button', { name: / 7 Februari/ })).toBeEnabled()
    const first = canvas.getByRole('button', { name: / 8 Februari/ })
    await expect(first).toBeDisabled()
    await expect(first).toHaveClass('is-ramadan')
    // Short to read, in full to hear.
    await expect(canvas.getByText('Ramadan: Isn, 8 Feb 2027')).toBeVisible()
    await expect(canvas.getByText('Dijangka')).toBeVisible()
    await expect(canvas.getByText(/Ramadan 1448 \(2027\) dijangka bermula.*penglihatan anak bulan/)).toHaveClass('visually-hidden')
  },
}

export const RamadanConfirmed: Story = {
  args: {
    ramadan: {
      year: 1448, start: '2027-02-08', end: '2027-03-09', estimated: false, tentative: false,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(/Ramadan 1448 \(2027\) bermula/)).toBeInTheDocument()
    await expect(canvas.queryByText('Dijangka')).toBeNull()
  },
}

export const RamadanEstimated: Story = {
  args: {
    ramadan: {
      year: 1449, start: '2028-01-28', end: '2028-02-25', estimated: true, tentative: false,
    },
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/Tarikh ini anggaran/)).toBeInTheDocument()
    await expect(within(canvasElement).getByText('Dijangka')).toBeVisible()
  },
}

export const FullyPlanned: Story = {
  args: { balances: [row(1446, 0)] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('status')).toHaveTextContent('Semua sudah dirancang')
    await expect(canvas.getByRole('button', { name: /20 Januari 2027$/ })).toBeDisabled()
    // A day already planned can still be cleared.
    await expect(canvas.getByRole('button', { name: /^Khamis, 7 Januari/ })).toBeEnabled()
  },
}

export const ArchivedYear: Story = {
  args: {
    balances: [{ ...row(1446, 0, 0), archived: true }],
    repayments: [{ date: '2027-01-04', year: 1446, status: 'done' }],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.queryByRole('listitem')).toBeNull()
    await expect(canvas.getByRole('button', { name: /^Isnin, 4 Januari/ })).toHaveClass('is-done')
  },
}

export const NothingMissed: Story = {
  args: { balances: [], repayments: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/Tambah puasa yang tertinggal/)).toBeVisible()
  },
}
