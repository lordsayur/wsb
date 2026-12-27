import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, waitFor, within } from '@storybook/test'
import HomeSummary from './HomeSummary.vue'

type Stop = { prayer: string; label: string; time: string; state: 'past' | 'current' | 'next' | 'later' }
const LABELS: Record<string, string> = {
  imsak: 'Imsak', subuh: 'Subuh', syuruk: 'Syuruk', doha: 'Dhuha',
  zuhur: 'Zuhur', asar: 'Asar', maghrib: 'Maghrib', isyak: 'Isyak',
}
const stops = (spec: [string, string, Stop['state']][]): Stop[] =>
  spec.map(([prayer, time, state]) => ({ prayer, label: LABELS[prayer]!, time, state }))

// By day: the eight entries in order, Zuhur running, Asar next.
const DAY_STRIP = stops([
  ['imsak', '04:39', 'past'], ['subuh', '04:49', 'past'], ['syuruk', '06:04', 'past'],
  ['doha', '06:29', 'past'], ['zuhur', '12:05', 'current'], ['asar', '15:18', 'next'],
  ['maghrib', '18:05', 'later'], ['isyak', '19:16', 'later'],
])

// specs/web/spec.md — organism: the dashboard slide, prop-driven. The running
// entry is the hero; the next one and the day strip close the slide. The
// backdrop is the deck's (see HomeBackdrop).
const meta: Meta<typeof HomeSummary> = {
  title: 'Organisms/HomeSummary',
  component: HomeSummary,
  // It fills its slide in the app; give it the same full-height column here.
  decorators: [
    () => ({
      template:
        '<div style="block-size: 100vh; display: flex; flex-direction: column"><story /></div>',
    }),
  ],
  args: {
    weekday: 'Isnin',
    dates: { masihi: '2 November 2026', hijri: '22 Jamadilawal 1448' },
    status: '',
    busy: false,
    lead: { prayer: 'zuhur', label: 'Sedang berlangsung', name: 'Zuhur', time: '12:05', note: '' },
    upNext: { prayer: 'asar', label: 'Seterusnya', name: 'Asar', time: '15:18', note: '3 jam 13 minit lagi' },
    strip: DAY_STRIP,
    stripLabel: 'Waktu sembahyang hari ini',
    nextLabel: 'Seterusnya',
    nextSoon: false,
    pendingTime: '--:--',
    background: 'aurora',
  },
}
export default meta

type Story = StoryObj<typeof HomeSummary>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Isnin')).toBeVisible()
    await expect(canvasElement.querySelector('.lead-name')).toHaveTextContent('Zuhur')
    await expect(canvasElement.querySelector('.up-next')).toHaveTextContent('Seterusnya Asar 15:18')
    await expect(canvas.getByText('3 jam 13 minit lagi')).toBeVisible()
  },
}

// Over a pattern the words take that drawing's own ink.
export const OnPattern: Story = {
  args: { background: 'tenunan' },
  play: async ({ canvasElement }) => {
    const root = document.documentElement
    const before = root.dataset.theme
    const name = canvasElement.querySelector('.lead-name')
    await expect(canvasElement.querySelector('.dashboard')).toHaveClass('is-tenunan')
    root.dataset.theme = 'light'
    await expect(name).toHaveStyle({ color: 'rgb(18, 48, 31)' })
    root.dataset.theme = 'dark'
    await expect(name).toHaveStyle({ color: 'rgb(255, 248, 224)' })
    if (before) root.dataset.theme = before
    else delete root.dataset.theme
  },
}

export const NextSoon: Story = {
  args: { upNext: { prayer: 'asar', label: 'Seterusnya', name: 'Asar', time: '15:18', note: '10 minit lagi' }, nextSoon: true },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.up-next')).toHaveClass('soon')
  },
}

// For twenty minutes the hero says how long ago it began; the countdown stays.
export const JustStarted: Story = {
  args: { lead: { prayer: 'zuhur', label: 'Sedang berlangsung', name: 'Zuhur', time: '12:05', note: '2 minit 5 saat lalu' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('2 minit 5 saat lalu')).toBeVisible()
    await expect(canvas.getByText('3 jam 13 minit lagi')).toBeVisible()
  },
}

// Nothing is running before the day's first entry, so the next one leads.
export const BeforeFirstEntry: Story = {
  args: {
    weekday: 'Selasa',
    lead: { prayer: 'imsak', label: 'Seterusnya', name: 'Imsak', time: '04:39', note: '5 jam lagi' },
    upNext: null,
    strip: DAY_STRIP.map((stop, index) => ({
      ...stop,
      state: index === 0 ? ('next' as const) : ('later' as const),
    })),
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.up-next')).toBeNull()
    await expect(canvasElement.querySelector('.lead')).toHaveTextContent('Seterusnya')
    await expect(canvasElement.querySelector('.lead-name')).toHaveTextContent('Imsak')
  },
}

export const Loading: Story = {
  args: {
    status: 'Memuatkan…',
    busy: true,
    lead: { prayer: 'imsak', label: 'Seterusnya', name: 'Imsak', time: '', note: '' },
    upNext: null,
    strip: DAY_STRIP.map((stop) => ({ ...stop, time: '', state: 'later' as const })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('status')).toBeVisible()
    // The hero and every strip stop hold the placeholder, never a blank.
    await expect(canvas.getAllByText('--:--')).toHaveLength(9)
  },
}

export const Unavailable: Story = {
  args: {
    status: 'Waktu sembahyang tidak tersedia.',
    lead: { prayer: 'imsak', label: 'Seterusnya', name: 'Imsak', time: '', note: '' },
    upNext: null,
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('Waktu sembahyang tidak tersedia.'),
    ).toBeVisible()
  },
}

// The strip is an ordered list of names and times; the running stop is
// marked current and the next one is named for assistive tech.
export const DayStrip: Story = {
  play: async ({ canvasElement }) => {
    const list = within(canvasElement).getByRole('list', {
      name: 'Waktu sembahyang hari ini',
    })
    const items = within(list).getAllByRole('listitem')
    await expect(items).toHaveLength(8)
    await expect(items[4]).toHaveAttribute('aria-current', 'time')
    await expect(items[4]).toHaveClass('is-current')
    await expect(items[5]).toHaveClass('is-next')
    await expect(items[5]).toHaveTextContent('Seterusnya')
    await expect(items[0]).toHaveClass('is-past')
  },
}

// Before Subuh, today's Imsak and Subuh open the strip (core's order).
export const DayStripDawn: Story = {
  args: {
    lead: { prayer: 'imsak', label: 'Sedang berlangsung', name: 'Imsak', time: '04:39', note: '' },
    upNext: { prayer: 'subuh', label: 'Seterusnya', name: 'Subuh', time: '04:49', note: '6 minit lagi' },
    strip: stops([
      ['imsak', '04:39', 'current'], ['subuh', '04:49', 'next'], ['syuruk', '06:04', 'later'],
      ['doha', '06:29', 'later'], ['zuhur', '12:05', 'later'], ['asar', '15:18', 'later'],
      ['maghrib', '18:05', 'later'], ['isyak', '19:16', 'later'],
    ]),
  },
  play: async ({ canvasElement }) => {
    const items = within(canvasElement.querySelector('.strip') as HTMLElement).getAllByRole('listitem')
    await expect(items[0]).toHaveTextContent('Imsak')
    await expect(items[1]).toHaveClass('is-next')
  },
}

// After Isyak the strip ends with tomorrow's Imsak and Subuh, Imsak next.
export const DayStripNight: Story = {
  args: {
    background: 'tenunan',
    lead: { prayer: 'isyak', label: 'Sedang berlangsung', name: 'Isyak', time: '19:16', note: '' },
    upNext: { prayer: 'imsak', label: 'Seterusnya', name: 'Imsak', time: '04:40', note: '7 jam 20 minit lagi' },
    strip: stops([
      ['zuhur', '12:05', 'past'], ['asar', '15:18', 'past'], ['maghrib', '18:05', 'past'],
      ['isyak', '19:16', 'current'], ['imsak', '04:40', 'next'], ['subuh', '04:50', 'later'],
    ]),
  },
  play: async ({ canvasElement }) => {
    const items = within(canvasElement.querySelector('.strip') as HTMLElement).getAllByRole('listitem')
    await expect(items).toHaveLength(6)
    await expect(items[4]).toHaveClass('is-next')
    await expect(items[4]).toHaveTextContent('04:40')
  },
}

export const StripFillsBetweenStops: Story = {
  args: { elapsedShare: 0.5 },
  play: async ({ canvasElement }) => {
    // Zuhur is the fifth of eight stops; halfway to Asar is 4.5 of 7 gaps.
    const strip = canvasElement.querySelector<HTMLElement>('.strip')!
    await expect(Number(strip.style.getPropertyValue('--fill'))).toBeCloseTo(
      4.5 / 7,
      2,
    )
  },
}

export const NextStopSoon: Story = {
  args: { nextSoon: true },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('.stop.soon')).toHaveLength(1)
  },
}

// From three months before Ramadan its countdown stands beside the district.
export const RamadanCountdown: Story = {
  args: { districtLabel: 'Brunei dan Muara', headingNote: '43 hari lagi ke Ramadan' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Brunei dan Muara')).toBeVisible()
    await expect(canvas.getByText('43 hari lagi ke Ramadan')).toBeVisible()
  },
}
