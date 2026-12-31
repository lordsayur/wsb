// specs/mosques/spec.md — mosques and activities, display-ready. Core decides what
// is on and what is near; this only names and formats it.
import {
  formatDate,
  formatNumber,
  formatTime,
  formatWeekday,
  isOpen,
  nearestMosques,
  shiftDate,
  type Mosque,
  type MosqueActivity,
  type MosqueDistrict,
  type Occurrence,
  type Position,
  type TimeFormat,
} from '@wsb/core'
import type { MosqueRecord } from '@wsb/data/mosques'
import type { Translate } from './importantDates'

export interface MosqueFormat {
  t: Translate
  locale: string
  timeFormat: TimeFormat
}

export interface ActivityItem {
  key: string
  title: string
  details: string
  /** "19:30 – 21:00" or "After Maghrib". */
  time: string
  weekly: boolean
  /** Its image and the small copy; both empty for none. */
  photo: string
  avatar: string
  mosque: { name: string; to: string; photo: string; avatar: string }
}

export interface ActivityDay {
  date: string
  title: string
  items: ActivityItem[]
}

export interface MosqueItem {
  id: string
  name: string
  to: string
  /** "2.1 km"; empty while the reader's position is not known. */
  distance: string
  place: string
  /** Empty while they are not known. */
  hours: string
  photo: string
  avatar: string
  position: Position | null
  favourite: boolean
  active: boolean
}

export const mosquePath = (mosque: { slug: string }) => `/mosques/${mosque.slug}`
/** Where its editors look after it: the mosque only, not the sender's search or tab. */
export const editorPath = ({ id }: { id: string }) => `/admin/mosques?mosque=${encodeURIComponent(id)}`
/** Where someone who looks after it asks to be its editor. */
export const requestEditorPath = ({ slug }: { slug: string }) =>
  `/mosques/request-editor?mosque=${encodeURIComponent(slug)}`
/** Opens the sender's own email app; an address cannot add fields of its own. */
export const mailto = (email: string, subject: string, body: string) =>
  `mailto:${encodeURIComponent(email).replace('%40', '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`

/** "04:30 – 21:30 · Open now"; empty while the hours are not known. */
export function hoursText(
  { hours }: Pick<Mosque, 'hours'>,
  minutes: number,
  { t, locale, timeFormat }: MosqueFormat,
): string {
  if (!hours) return ''
  const [opens, closes] = [hours.opens, hours.closes].map((time) => formatTime(time, locale, timeFormat))
  return `${opens} – ${closes} · ${t(isOpen(hours, minutes) ? 'mosques.openNow' : 'mosques.closedNow')}`
}

export type Destination = Pick<Mosque, 'name'> & Position

/**
 * The map apps to choose from; each is given the mosque alone. A web page cannot
 * open a phone's own chooser, except on Android: `other` names that choice there.
 */
export function directionsLinks({ name, lat, lng }: Destination, other?: string) {
  const at = `${lat},${lng}`
  return [
    { label: 'Google Maps', href: `https://www.google.com/maps/dir/?api=1&destination=${at}` },
    { label: 'Apple Maps', href: `https://maps.apple.com/?daddr=${at}` },
    { label: 'Waze', href: `https://waze.com/ul?ll=${at}&navigate=yes` },
    ...(other ? [{ label: other, href: `geo:${at}?q=${at}(${encodeURIComponent(name)})` }] : []),
  ]
}

export function activityTime(
  { start, afterPrayer, end }: Pick<MosqueActivity, 'start' | 'afterPrayer' | 'end'>,
  { t, locale, timeFormat }: MosqueFormat,
): string {
  const from = afterPrayer
    ? t('mosques.after', { prayer: t(`prayer.${afterPrayer}`) })
    : formatTime(start ?? 0, locale, timeFormat)
  return end === null ? from : `${from} – ${formatTime(end, locale, timeFormat)}`
}

export function toActivityDays(
  occurrences: readonly Occurrence[],
  today: string,
  format: MosqueFormat,
): ActivityDay[] {
  const { t, locale } = format
  const days = new Map<string, ActivityDay>()
  for (const { activity, mosque, date } of occurrences) {
    if (!days.has(date)) {
      const title =
        date === today
          ? t('dates.today')
          : date === shiftDate(today, 1)
            ? t('dates.tomorrow')
            : `${formatWeekday(date, locale)}, ${formatDate(date, locale)}`
      days.set(date, { date, title, items: [] })
    }
    days.get(date)!.items.push({
      key: `${activity.id} ${date}`,
      title: activity.title,
      details: activity.details,
      time: activityTime(activity, format),
      weekly: activity.weekly,
      photo: activity.photo,
      avatar: activity.avatar,
      mosque: {
        name: mosque.name,
        to: mosquePath(mosque),
        photo: mosque.photo,
        avatar: mosque.avatar,
      },
    })
  }
  return [...days.values()]
}

export function formatDistance(km: number, { t, locale }: MosqueFormat): string {
  // A phone's position is rarely better than 50 metres.
  if (km < 0.975) {
    return t('mosques.metres', { value: formatNumber(Math.max(50, Math.round(km * 20) * 50), locale) })
  }
  const value = km < 10 ? Math.round(km * 10) / 10 : Math.round(km)
  return t('mosques.km', { value: formatNumber(value, locale) })
}

const plain = (text: string) =>
  text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/['’‘\u0300-\u036f]/g, '')

/** Every typed word is somewhere in the name or the place. */
export function matchesWords({ name, address }: Pick<Mosque, 'name' | 'address'>, query: string): boolean {
  const text = plain(`${name} ${address}`)
  return plain(query)
    .split(/\s+/)
    .every((word) => text.includes(word))
}

export const GAPS = ['inactive', 'location', 'photo', 'hours'] as const
export type Gap = (typeof GAPS)[number]

/** What an admin or editor may still have to do for a mosque. */
export function gapsOf(row: Pick<MosqueRecord, 'hidden' | 'lat' | 'photo_path' | 'opens'>): Gap[] {
  const open: Record<Gap, boolean> = {
    inactive: row.hidden,
    location: row.lat === null,
    photo: !row.photo_path,
    hours: !row.opens,
  }
  return GAPS.filter((gap) => open[gap])
}

/** The list on `/mosques`: favourites first; then nearest first with a position,
    otherwise by name. Those whose own position is not known come after, and those not
    active last. */
export function toMosqueList(
  mosques: readonly Mosque[],
  filter: {
    query: string
    district: MosqueDistrict | 'all'
    position: Position | null
    favourites?: readonly string[]
  },
  format: MosqueFormat,
  /** The time in Brunei, for what is open now. */
  minutes = 0,
): MosqueItem[] {
  const found = mosques.filter((mosque) => {
    if (filter.district !== 'all' && mosque.district !== filter.district) return false
    return matchesWords(mosque, filter.query)
  })
  const near = filter.position ? nearestMosques(found, filter.position) : []
  const byName = found
    .filter((mosque) => !filter.position || !mosque.position)
    .toSorted((left, right) => left.name.localeCompare(right.name, 'ms'))
    .map((mosque) => ({ mosque, km: null }))
  const liked = new Set(filter.favourites)
  const rank = ({ mosque }: { mosque: Mosque }) => (liked.has(mosque.id) ? 0 : 2) + (mosque.active ? 0 : 1)
  const sorted = [...near, ...byName].toSorted((left, right) => rank(left) - rank(right))
  return sorted.map(({ mosque, km }) => ({
    id: mosque.id,
    name: mosque.name,
    to: mosquePath(mosque),
    distance: km === null ? '' : formatDistance(km, format),
    place: placeOf(mosque, format),
    hours: mosque.active ? hoursText(mosque, minutes, format) : '',
    photo: mosque.photo,
    avatar: mosque.avatar,
    position: mosque.position,
    favourite: liked.has(mosque.id),
    active: mosque.active,
  }))
}

/** "Kampong Beribi, Brunei-Muara" */
export const placeOf = (mosque: Mosque, { t }: MosqueFormat) =>
  [mosque.address, t(`mosques.district.${mosque.district}`)].filter(Boolean).join(', ')

/** Words so many names share that they tell none apart. */
const COMMON = /\b(masjid|surau|balai|ibadat|kampong|kampung|kg|mosque)\b/g

/** Up to three listed mosques that a typed name may mean. */
export function similarMosques(mosques: readonly Mosque[], name: string, format: MosqueFormat) {
  const query = plain(name).replace(COMMON, ' ').trim()
  if (query.length < 3) return []
  return toMosqueList(mosques, { query, district: 'all', position: null }, format).slice(0, 3)
}
