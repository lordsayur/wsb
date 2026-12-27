import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { importantDates, type HijriMonth } from '@wsb/core'
import {
  groupByMonth,
  isDateFilter,
  matchesFilter,
  toDateItem,
  toNextDate,
  toRamadanNote,
  toThisMonth,
  type DateFormat,
} from './importantDates'

// specs/web/spec.md — important dates page, display-ready values.
const en = JSON.parse(
  readFileSync(new URL('../../i18n/locales/en.json', import.meta.url), 'utf8'),
)
const format: DateFormat = {
  locale: 'en',
  timeFormat: '24h',
  t: (key, params = {}) => {
    const text = key.split('.').reduce((node, part) => node?.[part], en)
    if (typeof text !== 'string') throw new Error(`Missing key ${key}`)
    return text.replace(/\{(\w+)\}/g, (_, name) => params[name] ?? `{${name}}`)
  },
}

const month = (year: number, number: number, start: string): HijriMonth => ({
  year,
  month: number,
  published: start,
  start,
  moonSeen: null,
})
const dates = importantDates(
  [
    month(1448, 9, '2027-02-08'),
    month(1448, 10, '2027-03-10'),
    month(1448, 11, '2027-04-09'),
    month(1448, 12, '2027-05-08'),
    month(1449, 1, '2027-06-06'),
  ],
  { from: '2027-01-01', to: '2027-12-31', today: '2027-01-01' },
)
const item = (id: string) => toDateItem(dates.find((date) => date.id === id)!, format)

describe('toDateItem', () => {
  it('names a run of days and the one day off in it', () => {
    expect(item('ramadan')).toMatchObject({
      name: 'Ramadan',
      day: '8',
      range: 'Feb 8 – Mar 9',
      daysOff: 'Holiday on Mon Feb 8',
    })
    expect(item('ramadan').tags.map((tag) => tag.id)).toEqual(['holiday', 'tentative'])
  })

  it('names replacement days, and nothing when the day itself is off', () => {
    expect(item('newYear').daysOff).toBe('Holiday on Sat Jan 2')
    expect(item('nationalDay').daysOff).toBe('')
    expect(item('aidilfitri').daysOff).toBe('Holiday on Wed Mar 10, Thu Mar 11, Sat Mar 13')
  })

  it('fills in years, ages and the time of day', () => {
    expect(item('hijriNewYear').name).toBe('Islamic New Year 1449')
    expect(item('nationalDay').about).toBe('43 years of independence.')
    expect(item('istiwa').about).toContain('17:16')
  })

  it('has every string it asks for', () => {
    for (const date of dates) expect(toDateItem(date, format).name).not.toMatch(/[{}]/)
  })
})

describe('filters', () => {
  it('narrow the list by kind', () => {
    const ids = (filter: Parameters<typeof matchesFilter>[1]) =>
      new Set(dates.filter((date) => matchesFilter(date, filter)).map((date) => date.id))
    expect(ids('holidays')).toContain('christmas')
    expect(ids('holidays')).not.toContain('arafah')
    expect(ids('islamic')).toContain('arafah')
    expect([...ids('school')]).toEqual(['schoolHoliday'])
    expect(isDateFilter('school')).toBe(true)
    expect(isDateFilter('x')).toBe(false)
  })
})

describe('groupByMonth', () => {
  it('keeps the order and starts a group per month', () => {
    const groups = groupByMonth(dates, format)
    expect(groups[0]).toMatchObject({ month: '2027-01', title: 'January 2027' })
    expect(new Set(groups.map((group) => group.month)).size).toBe(groups.length)
  })
})

describe('toNextDate', () => {
  it('counts the days left', () => {
    const newYear = dates.find((date) => date.id === 'newYear')!
    const when = (today: string) => toNextDate(newYear, today, format).when
    expect(when('2026-12-27')).toBe('In 5 days')
    expect(when('2026-12-31')).toBe('Tomorrow')
    expect(when('2027-01-01')).toBe('Today')
  })
})

describe('toThisMonth', () => {
  it('keeps a run that began last month, and marks what is over', () => {
    const march = toThisMonth(dates, '2027-03-11', format)
    expect(march.title).toBe('March 2027')
    const ramadan = march.items.find((entry) => entry.name === 'Ramadan')
    expect(ramadan).toMatchObject({ date: '2027-02-08', past: true })
    const raya = march.items.find((entry) => entry.key.startsWith('aidilfitri'))
    expect(raya).toMatchObject({ date: '2027-03-10', past: false })
    expect(march.items.every((entry) => entry.date < '2027-04-01')).toBe(true)
  })

  it('leaves out other months', () => {
    const names = toThisMonth(dates, '2027-02-01', format).items.map((entry) => entry.name)
    expect(names).toContain('National Day')
    expect(names).not.toContain("New Year's Day")
  })
})

describe('toRamadanNote', () => {
  it('counts the days, and is careful on the eve', () => {
    const note = (days: number, tentative: boolean) =>
      toRamadanNote({ days, tentative }, format)
    expect(toRamadanNote(null, format)).toBe('')
    expect(note(43, true)).toBe('43 days to Ramadan')
    expect(note(1, true)).toBe('Ramadan may start tomorrow')
    expect(note(1, false)).toBe('Ramadan starts tomorrow')
  })
})
