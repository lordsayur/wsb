import { describe, expect, it } from 'vitest'
import { buildShareCard, shareImageName } from './shareImage'

// specs/web/spec.md — share image: the day's times, nothing else.
describe('buildShareCard', () => {
  const card = buildShareCard({
    entries: [
      { prayer: 'imsak', minutes: 4 * 60 + 54 },
      { prayer: 'syuruk', minutes: 6 * 60 + 28 },
    ],
    date: '2026-12-31',
    hijri: ' 21 Rejab 1448 H ',
    locale: 'ms',
    url: 'https://wsb.example',
    t: (key) => key,
  })

  it('carries the dates, times, offset note and bare address', () => {
    expect(card).toEqual({
      weekday: 'Khamis',
      hijri: '21 Rejab 1448 H',
      masihi: '31 Disember 2026',
      rows: [
        { name: 'prayer.imsak', time: '04:54', strong: true },
        { name: 'prayer.syuruk', time: '06:28', strong: false },
      ],
      note: 'share.offsets',
      address: 'wsb.example',
    })
  })

  it('names the file after the day', () => {
    expect(shareImageName('2026-12-31')).toBe('prayer-times-2026-12-31.png')
  })
})
