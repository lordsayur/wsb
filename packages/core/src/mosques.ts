// specs/mosques/spec.md — mosques, what happens there, and which come first for a
// reader. Pure: the position and the prayer times are handed in.
import { daysBetween } from './calendar.ts'
import type { PersonalData } from './personalData.ts'
import {
  districtOffsetMinutes,
  resolveDistrict,
  shiftDate,
  type District,
  type PrayerName,
} from './index.ts'

export const MOSQUE_KINDS = ['mosque', 'surau', 'hall'] as const
export type MosqueKind = (typeof MOSQUE_KINDS)[number]

/** All four: Temburong shares its prayer times with Brunei-Muara, not its mosques. */
export const MOSQUE_DISTRICTS = ['bruneiMuara', 'tutong', 'belait', 'temburong'] as const
export type MosqueDistrict = (typeof MOSQUE_DISTRICTS)[number]

/** The prayers an activity can follow. */
export const ACTIVITY_PRAYERS = [
  'subuh',
  'zuhur',
  'asar',
  'maghrib',
  'isyak',
] as const satisfies readonly PrayerName[]
export type ActivityPrayer = (typeof ACTIVITY_PRAYERS)[number]

export interface Position {
  lat: number
  lng: number
}

/** Minutes since midnight, the same every day. */
export interface OpeningHours {
  opens: number
  closes: number
}

/** The author, licence and original of a photo that is not our own. */
export interface PhotoCredit {
  author: string
  license: string
  /** The licence's own terms; empty when they are not known. */
  licenseUrl: string
  source: string
}

export interface Mosque {
  id: string
  slug: string
  name: string
  kind: MosqueKind
  district: MosqueDistrict
  address: string
  /** Null until someone has added it. */
  position: Position | null
  /** Null until someone has added them. */
  hours: OpeningHours | null
  /** Address of the photo; empty when there is none. */
  photo: string
  /** Address of its small copy. An older photo may have none there. */
  avatar: string
  /** Who to credit for it; null when it is our own. */
  photoCredit: PhotoCredit | null
  /** Not the government's. False until one of its editors has said so. */
  privatelyOwned: boolean
  /** One that is not is listed, but never offered as near, and nothing is on there. */
  active: boolean
}

export interface MosqueActivity {
  id: string
  mosqueId: string
  title: string
  details: string
  /** The day, or the first one of a weekly activity. */
  date: string
  weekly: boolean
  /** The last day a weekly activity may fall on; null while it goes on. */
  until: string | null
  /** Minutes since midnight; null when it follows a prayer. */
  start: number | null
  afterPrayer: ActivityPrayer | null
  end: number | null
  /** Days of a weekly activity that are called off. */
  cancelled: string[]
  /** The address of its image; empty when there is none. */
  photo: string
  /** The same, small. */
  avatar: string
}

/** One activity on one day. */
export interface Occurrence {
  activity: MosqueActivity
  mosque: Mosque
  date: string
  /** Minutes since midnight; for one after a prayer, that prayer's time. */
  startsAt: number
}

/** The base time of a prayer on a date, or null when it is not known. */
export type PrayerMinutes = (date: string, prayer: ActivityPrayer) => number | null

/**
 * ponytail: stands in for order only when that day's times are not on the device;
 * Brunei's times stay within about 20 minutes of these all year.
 */
const USUAL_MINUTES: Record<ActivityPrayer, number> = {
  subuh: 295,
  zuhur: 740,
  asar: 940,
  maghrib: 1105,
  isyak: 1180,
}

/** How long an activity without an end is taken to last. */
export const ACTIVITY_MINUTES = 120
/** Home: today and the three days after it. */
export const DIGEST_DAYS = 4
export const DIGEST_OTHERS = 5
/** With the one that leads, three. */
export const DIGEST_NEARBY = 2
/** Farther than this a mosque is not "close by". */
export const NEARBY_KM = 25
/** Farther than this from every mosque, the reader is not in Brunei. */
export const AWAY_KM = 150

const EARTH_KM = 6371
const rad = (degrees: number) => (degrees * Math.PI) / 180

/** In a straight line. */
export function distanceKm(from: Position, to: Position): number {
  const lat = Math.sin(rad(to.lat - from.lat) / 2) ** 2
  const lng = Math.sin(rad(to.lng - from.lng) / 2) ** 2
  const a = lat + Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * lng
  return 2 * EARTH_KM * Math.asin(Math.sqrt(a))
}

export interface NearMosque {
  mosque: Mosque
  position: Position
  km: number
}

/** Leaves out those whose position is not known. */
export function nearestMosques(mosques: readonly Mosque[], from: Position): NearMosque[] {
  return mosques
    .flatMap((mosque) => {
      const { position } = mosque
      return position ? [{ mosque, position, km: distanceKm(from, position) }] : []
    })
    .sort((left, right) => left.km - right.km)
}

/** The prayer-time district around a place, or null when it is not clear: the two
 *  nearest mosques must both be close by and agree. */
export function districtAt(mosques: readonly Mosque[], from: Position): District | null {
  const [first, second] = nearestMosques(mosques, from)
  if (!first || !second || second.km > NEARBY_KM) return null
  const district = resolveDistrict(first.mosque.district)
  return resolveDistrict(second.mosque.district) === district ? district : null
}

function fallsOn(activity: MosqueActivity, date: string): boolean {
  if (activity.cancelled.includes(date)) return false
  if (!activity.weekly) return activity.date === date
  if (date < activity.date || (activity.until && date > activity.until)) return false
  return daysBetween(activity.date, date) % 7 === 0
}

/** Everything on in the `days` days from `from`, in time order. */
export function activityOccurrences(
  mosques: readonly Mosque[],
  activities: readonly MosqueActivity[],
  from: string,
  days: number,
  prayerMinutes: PrayerMinutes = () => null,
): Occurrence[] {
  const byId = new Map(mosques.map((mosque) => [mosque.id, mosque]))
  const dates = Array.from({ length: days }, (_, index) => shiftDate(from, index))
  return activities
    .flatMap((activity) => {
      const mosque = byId.get(activity.mosqueId)
      if (!mosque) return []
      return dates
        .filter((date) => fallsOn(activity, date))
        .map((date) => ({
          activity,
          mosque,
          date,
          startsAt: startOf(activity, mosque, date, prayerMinutes),
        }))
    })
    .sort(
      (left, right) =>
        left.date.localeCompare(right.date) ||
        left.startsAt - right.startsAt ||
        left.activity.title.localeCompare(right.activity.title),
    )
}

function startOf(
  { start, afterPrayer }: MosqueActivity,
  mosque: Mosque,
  date: string,
  prayerMinutes: PrayerMinutes,
): number {
  if (!afterPrayer) return start ?? 0
  const base = prayerMinutes(date, afterPrayer) ?? USUAL_MINUTES[afterPrayer]
  return base + districtOffsetMinutes(resolveDistrict(mosque.district))
}

const LAST_MINUTE = 23 * 60 + 59

/** From the opening minute until the closing one; 23:59 is the end of the day. */
export function isOpen({ opens, closes }: OpeningHours, minutes: number): boolean {
  return minutes >= opens && (minutes < closes || closes === LAST_MINUTE)
}

/** Whether it has finished, on Brunei's clock. */
export function isOver(
  { activity, date, startsAt }: Occurrence,
  now: { date: string; minutes: number },
): boolean {
  if (date !== now.date) return date < now.date
  return (activity.end ?? startsAt + ACTIVITY_MINUTES) <= now.minutes
}

export interface MosqueDigest {
  /** The one that leads: the nearest favourite close by, or else the nearest. Null
      without a position, and for a reader outside Brunei. */
  nearest: NearMosque | null
  /** The next nearest ones close by, at most two. */
  nearby: NearMosque[]
  /** At the leading mosque. */
  own: Occurrence[]
  /** At the others close by; without a position, at favourites and in the reader's
      district. */
  others: Occurrence[]
  /** There is a position, and it is not in Brunei. */
  away: boolean
}

/** What Home shows: today and the next three days, without what is over. */
export function mosqueDigest(input: {
  mosques: readonly Mosque[]
  activities: readonly MosqueActivity[]
  now: { date: string; minutes: number }
  position: Position | null
  district: District
  /** Ids. Those not among the mosques count for nothing. */
  favourites?: readonly string[]
  prayerMinutes?: PrayerMinutes
}): MosqueDigest {
  const { activities, now, position, district, prayerMinutes } = input
  const mosques = input.mosques.filter(({ active }) => active)
  const favourites = new Set(input.favourites)
  const liked = ({ mosque }: { mosque: Mosque }) => favourites.has(mosque.id)
  /** Favourites first, at most five of them all, told in time order. */
  const pick = (items: Occurrence[]) => {
    const picked = new Set(
      [...items.filter(liked), ...items.filter((item) => !liked(item))].slice(0, DIGEST_OTHERS),
    )
    return coming.filter((item) => picked.has(item))
  }
  const coming = activityOccurrences(
    mosques,
    activities,
    now.date,
    DIGEST_DAYS,
    prayerMinutes,
  ).filter((item) => !isOver(item, now))

  const near = position ? nearestMosques(mosques, position) : []
  const first = near[0] && near[0].km <= AWAY_KM ? near[0] : null
  if (!first) {
    return {
      nearest: null,
      nearby: [],
      own: [],
      others: pick(
        coming.filter((item) => liked(item) || resolveDistrict(item.mosque.district) === district),
      ),
      away: near.length > 0,
    }
  }
  const nearest = near.find((item) => item.km <= NEARBY_KM && liked(item)) ?? first
  // Chosen by distance.
  const rest = near.filter((item) => item !== nearest && item.km <= NEARBY_KM)
  const others = rest.flatMap(({ mosque }) =>
    coming.filter((item) => item.mosque.id === mosque.id),
  )
  return {
    nearest,
    nearby: rest.slice(0, DIGEST_NEARBY),
    own: coming.filter(({ mosque }) => mosque.id === nearest.mosque.id),
    others: pick(others),
    away: false,
  }
}

const MOSQUE_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

/** The reader's favourites as personal data: one entry for each mosque's id. */
export const favouriteMosques: PersonalData<string[]> = {
  id: 'mosques',
  toValues: (ids) => Object.fromEntries(ids.map((id) => [id, true])),
  fromValues: (values) =>
    Object.keys(values)
      .filter((id) => values[id] === true && MOSQUE_ID.test(id))
      .sort(),
}
