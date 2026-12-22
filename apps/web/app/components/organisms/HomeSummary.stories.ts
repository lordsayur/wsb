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

// specs/web/spec.md — organism: the dashboard slide, prop-driven. The next
// entry is the hero; the running one is a chip under it; the day strip closes
// the band. Over the
// wall the text takes the top cement band; the aurora keeps the old layout.
const meta: Meta<typeof HomeSummary> = {
  title: 'Organisms/HomeSummary',
  component: HomeSummary,
  // The card fills its deck in the app; give it the same full-height column
  // here, otherwise it collapses to its text and the wall bands have no room.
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
    currentName: 'Zuhur',
    currentTime: '12:05',
    currentSince: 'sejak 12:05',
    strip: DAY_STRIP,
    stripLabel: 'Waktu sembahyang hari ini',
    currentLabel: 'Sedang berlangsung',
    nextLabel: 'Seterusnya',
    nextName: 'Asar',
    nextTime: '15:18',
    countdown: '3 jam 13 minit lagi',
    pagesLabel: 'Halaman utama',
    passedNote: '',
    nextSoon: false,
    pendingTime: '--:--',
    background: 'aurora',
    pages: [
      { id: 'summary', label: 'Ringkasan' },
      { id: 'week', label: 'Mingguan' },
    ],
    current: 'summary',
  },
}
export default meta

type Story = StoryObj<typeof HomeSummary>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Isnin')).toBeVisible()
    await expect(canvasElement.querySelector('.current-name')).toHaveTextContent(
      'Zuhur',
    )
    await expect(canvasElement.querySelector('.next-name')).toHaveTextContent(
      'Asar',
    )
    await expect(canvas.getByText('3 jam 13 minit lagi')).toBeVisible()
  },
}

// The default backdrop: the wall. This story opts into the real client-only
// slot, so the Three.js scene mounts and the canvas is there. Without WebGL the
// CSS bands are the fallback; the browser test runs on WebGL, so it asserts the
// scene.
export const Wall: Story = {
  args: { background: 'wall' },
  parameters: { clientOnly: true },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.dashboard')).toHaveClass(
      'is-wall',
    )
    await expect(canvasElement.querySelector('.band-top')).toBeTruthy()
    await expect(canvasElement.querySelector('.band-bottom')).toBeTruthy()
    await expect(canvasElement.querySelector('.current-name')).toHaveTextContent(
      'Zuhur',
    )
    await waitFor(
      () => expect(canvasElement.querySelector('.wall canvas')).toBeTruthy(),
      { timeout: 10_000 },
    )
  },
}

// spec: the wall's light follows the reader's clock — warm sun by day, cool
// moon by night. The hour is pinned so each look is the same on every run.
export const WallMorning: Story = {
  args: { background: 'wall', hour: 9 },
  parameters: { clientOnly: true },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.dashboard')).toHaveClass(
      'is-wall',
    )
    await waitFor(
      () => expect(canvasElement.querySelector('.wall canvas')).toBeTruthy(),
      { timeout: 10_000 },
    )
    await expect(
      canvasElement.querySelector('.wall-scene')?.getAttribute('data-light'),
    ).toBe('sun')
    await expect(canvasElement.querySelector('.current-name')).toHaveTextContent(
      'Zuhur',
    )
  },
}

// spec: by night the clock replaces the sun with a hanging lamp instead of a
// moon arc; its falloff leaves the frame's edges unlit rather than reaching
// every corner evenly. `data-light` still reads 'moon' — it names the time of
// day, not which light rig renders it.
export const WallNight: Story = {
  args: {
    background: 'wall',
    hour: 21,
    weekday: 'Isnin',
    currentName: 'Isyak',
    currentTime: '19:12',
    currentLabel: 'Sedang berlangsung',
    nextLabel: 'Seterusnya',
    nextName: 'Imsak',
    nextTime: '04:39',
    countdown: '5 jam 27 minit lagi',
  },
  parameters: { clientOnly: true },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.dashboard')).toHaveClass(
      'is-wall',
    )
    await waitFor(
      () => expect(canvasElement.querySelector('.wall canvas')).toBeTruthy(),
      { timeout: 10_000 },
    )
    await expect(
      canvasElement.querySelector('.wall-scene')?.getAttribute('data-light'),
    ).toBe('moon')
    await expect(
      canvasElement
        .querySelector('.wall-scene')
        ?.getAttribute('data-night-light'),
    ).toBe('on')
    await expect(canvasElement.querySelector('.current-name')).toHaveTextContent(
      'Isyak',
    )
    await expect(canvasElement.querySelector('.next-name')).toHaveTextContent(
      'Imsak',
    )
  },
}

// spec: the night light can be switched off — a moonlit ambient and the
// moon's own reflection on the glaze, instead of the hanging lamp.
export const WallNightLampOff: Story = {
  args: {
    background: 'wall',
    hour: 21,
    nightLightOn: false,
    nightUnlit: true,
    weekday: 'Isnin',
    currentName: 'Isyak',
    currentTime: '19:12',
    currentLabel: 'Sedang berlangsung',
    nextLabel: 'Seterusnya',
    nextName: 'Imsak',
    nextTime: '04:39',
    countdown: '5 jam 27 minit lagi',
  },
  parameters: { clientOnly: true },
  play: async ({ canvasElement }) => {
    await waitFor(
      () => expect(canvasElement.querySelector('.wall canvas')).toBeTruthy(),
      { timeout: 10_000 },
    )
    await expect(
      canvasElement.querySelector('.wall-scene')?.getAttribute('data-light'),
    ).toBe('moon')
    await expect(
      canvasElement
        .querySelector('.wall-scene')
        ?.getAttribute('data-night-light'),
    ).toBe('off')
    await expect(canvasElement.querySelector('.dashboard')).toHaveClass(
      'night-unlit',
    )
  },
}

export const NextSoon: Story = {
  args: { countdown: '10 minit lagi', nextSoon: true },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.next')).toHaveClass('soon')
    await expect(canvasElement.querySelector('.current')).toHaveClass('soon')
  },
}

export const JustPassed: Story = {
  args: { passedNote: '2 minit 5 saat lalu' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvasElement.querySelector('.current-note'),
    ).toHaveTextContent('2 minit 5 saat lalu')
    await expect(canvas.queryByText('3 jam 13 minit lagi')).toBeNull()
  },
}

export const Morning: Story = {
  args: {
    weekday: 'Selasa',
    currentName: '',
    currentTime: '',
    currentSince: '',
    nextName: 'Imsak',
    nextTime: '04:39',
    countdown: '5 jam lagi',
    strip: DAY_STRIP.map((stop, index) => ({
      ...stop,
      state: index === 0 ? ('next' as const) : ('later' as const),
    })),
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.current')).toBeNull()
    await expect(canvasElement.querySelector('.next-name')).toHaveTextContent(
      'Imsak',
    )
  },
}

// The card carries the deck's dots at its own top, under the basmalah.
export const WithPages: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('button')).toHaveLength(2)
    await expect(
      canvas.getByRole('button', { name: 'Ringkasan' }),
    ).toHaveAttribute('aria-current', 'page')
  },
}

export const Loading: Story = {
  args: {
    status: 'Memuatkan…',
    busy: true,
    currentName: '',
    currentTime: '',
    currentSince: '',
    nextTime: '',
    countdown: '',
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
    currentName: '',
    currentTime: '',
    nextTime: '',
    countdown: '',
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
    await expect(canvasElement.querySelector('.current-since')).toHaveTextContent(
      'sejak 12:05',
    )
  },
}

// Before Subuh, today's Imsak and Subuh open the strip (core's order).
export const DayStripDawn: Story = {
  args: {
    currentName: 'Imsak',
    currentTime: '04:39',
    currentSince: 'sejak 04:39',
    nextName: 'Subuh',
    nextTime: '04:49',
    countdown: '6 minit lagi',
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
    background: 'wall',
    hour: 21,
    currentName: 'Isyak',
    currentTime: '19:16',
    currentSince: 'sejak 19:16',
    nextName: 'Imsak',
    nextTime: '04:40',
    countdown: '7 jam 20 minit lagi',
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
