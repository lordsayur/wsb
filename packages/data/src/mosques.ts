// specs/mosques/spec.md — the public read, and the payloads the `admin` function
// and the admin page share. No vendor types and no secrets.
//
// `Validation` is restated for the same reason as in `./notifications.ts`.
import {
  ACTIVITY_PRAYERS,
  MOSQUE_DISTRICTS,
  MOSQUE_KINDS,
  type ActivityPrayer,
  type Mosque,
  type MosqueActivity,
  type MosqueDistrict,
  type MosqueKind,
  type PhotoCredit,
} from '@wsb/core'

export type Validation<T> =
  | { ok: true; value: T }
  | { ok: false; error: string }

export const MOSQUE_COLUMNS = 'id,slug,name,kind,district,address,lat,lng,photo_path,photo_author,photo_license,photo_source,hidden,opens,closes,privately_owned'
export const ACTIVITY_COLUMNS =
  'id,mosque_id,title,details,activity_date,weekly,until,start_time,after_prayer,end_time,cancelled_dates,photo_path'

export const PHOTO_BUCKET = 'mosques'
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export const NAME_MAX = 120
export const ADDRESS_MAX = 200
export const ACTIVITY_TITLE_MAX = 120
export const ACTIVITY_DETAILS_MAX = 1000
export const NOTE_MAX = 500
export const PERSON_MAX = 80
export const REQUEST_COLUMNS = 'id,mosque_id,suggestion_id,name,email,note,proof_paths,created_at'
export const SUGGESTION_COLUMNS = 'id,name,kind,district,address,lat,lng,opens,closes,privately_owned,photo_path,note,created_at'

/** The box around Brunei that the table accepts too. */
const BOUNDS = { lat: [4, 5.1], lng: [114, 115.4] } as const

/** One activity as the admin page sends it and the table keeps it. */
export interface ActivityRow {
  title: string
  details: string
  activity_date: string
  weekly: boolean
  until: string | null
  /** HH:MM */
  start_time: string | null
  after_prayer: ActivityPrayer | null
  end_time: string | null
}

/** One mosque as the table keeps it; null until its position is known. */
export interface MosqueRow {
  name: string
  kind: MosqueKind
  district: MosqueDistrict
  address: string
  lat: number | null
  lng: number | null
  hidden: boolean
}

/** A mosque a reader misses, as sent and as kept until an admin decides. */
export interface Suggestion
  extends Omit<MosqueRow, 'hidden'>,
    Pick<MosqueRecord, 'opens' | 'closes' | 'privately_owned'> {
  /** A map link, or how to find it. */
  note: string
}

export interface SuggestionRecord extends Suggestion {
  id: string
  /** In the private bucket; empty without one. */
  photo_path: string
  created_at: string
}

export interface MosqueRecord extends MosqueRow {
  id: string
  slug: string
  photo_path: string
  /** All three, or all empty for a photo of our own. */
  photo_author: string
  photo_license: string
  photo_source: string
  /** Both or neither. */
  opens: string | null
  closes: string | null
  privately_owned: boolean
}

const TIME = /^([01]\d|2[0-3]):([0-5]\d)(?::\d{2}(?:\.\d+)?)?$/

function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

function toMinutes(value: unknown): number | null {
  const match = typeof value === 'string' ? TIME.exec(value) : null
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

/** Minutes since midnight as the `HH:MM` a time field takes. */
export function toTimeField(minutes: number | null): string {
  if (minutes === null) return ''
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

const oneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
  (list as readonly unknown[]).includes(value)

export function photoUrl(url: string, path: string): string {
  return path ? `${url}/storage/v1/object/public/${PHOTO_BUCKET}/${path}` : ''
}

/** Where the small copy of a photo is kept. */
export const smallPhoto = (path: string) => path.replace(/\.\w+$/, '-s.jpg')

/** The terms of a Creative Commons licence, from its short name: "CC BY-SA 4.0". */
function licenseUrl(license: string): string {
  const [, kind, version] = /^CC (BY(?:-SA)?) (\d\.\d)$/.exec(license) ?? []
  return kind ? `https://creativecommons.org/licenses/${kind.toLowerCase()}/${version}/` : ''
}

function toCredit(row: Partial<MosqueRecord>): PhotoCredit | null {
  const { photo_author: author, photo_license: license, photo_source: source } = row
  if (!row.photo_path || !author || !license || !source?.startsWith('https://')) return null
  return { author, license, source, licenseUrl: licenseUrl(license) }
}

/** Rows (from the database or a device cache) to mosques; bad ones are dropped. */
export function toMosques(rows: unknown, url: string): Mosque[] {
  if (!Array.isArray(rows)) return []
  return rows.flatMap((value) => {
    const row = (value ?? {}) as Partial<MosqueRecord>
    if (
      typeof row.id !== 'string' ||
      typeof row.slug !== 'string' ||
      typeof row.name !== 'string' ||
      !oneOf(MOSQUE_KINDS, row.kind) ||
      !oneOf(MOSQUE_DISTRICTS, row.district)
    ) {
      return []
    }
    const { id, slug, name, kind, district, lat, lng } = row
    const opens = toMinutes(row.opens)
    const closes = toMinutes(row.closes)
    const placed = typeof lat === 'number' && typeof lng === 'number'
    return [
      {
        id,
        slug,
        name,
        kind,
        district,
        address: row.address ?? '',
        position: placed ? { lat, lng } : null,
        hours: opens === null || closes === null ? null : { opens, closes },
        photo: photoUrl(url, row.photo_path ?? ''),
        avatar: photoUrl(url, smallPhoto(row.photo_path ?? '')),
        photoCredit: toCredit(row),
        privatelyOwned: row.privately_owned === true,
        active: row.hidden !== true,
      },
    ]
  })
}

export function toActivities(rows: unknown, url: string): MosqueActivity[] {
  if (!Array.isArray(rows)) return []
  return rows.flatMap((value) => {
    const row = (value ?? {}) as Partial<ActivityRow> & {
      id?: unknown
      mosque_id?: unknown
      cancelled_dates?: unknown
      photo_path?: unknown
    }
    // Rows a device kept from before there were images have none.
    const photo = typeof row.photo_path === 'string' ? row.photo_path : ''
    const start = toMinutes(row.start_time)
    const afterPrayer = oneOf(ACTIVITY_PRAYERS, row.after_prayer) ? row.after_prayer : null
    if (
      typeof row.id !== 'string' ||
      typeof row.mosque_id !== 'string' ||
      typeof row.title !== 'string' ||
      !isDate(row.activity_date) ||
      (start === null) === (afterPrayer === null)
    ) {
      return []
    }
    return [
      {
        id: row.id,
        mosqueId: row.mosque_id,
        title: row.title,
        details: row.details ?? '',
        date: row.activity_date,
        weekly: row.weekly === true,
        until: isDate(row.until) ? row.until : null,
        start,
        afterPrayer,
        end: toMinutes(row.end_time),
        cancelled: Array.isArray(row.cancelled_dates) ? row.cancelled_dates.filter(isDate) : [],
        photo: photoUrl(url, photo),
        avatar: photoUrl(url, smallPhoto(photo)),
      },
    ]
  })
}

/** What the device keeps between visits: the rows as they came. */
export interface MosqueRows {
  mosques: unknown[]
  activities: unknown[]
}

/** Every mosque, the ones not active too, and every activity from `today` on. */
export async function fetchMosqueRows(
  { url, anonKey }: { url: string; anonKey: string },
  today: string,
  fetchImpl: typeof fetch = (...args) => fetch(...args),
): Promise<MosqueRows> {
  async function read(table: string, params: Record<string, string>): Promise<unknown[]> {
    const response = await fetchImpl(`${url}/rest/v1/${table}?${new URLSearchParams(params)}`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    })
    if (!response.ok) throw new Error(`${table}: ${response.status}`)
    const rows: unknown = await response.json()
    if (!Array.isArray(rows)) throw new Error(`${table}: not a list`)
    return rows
  }
  // ponytail: PostgREST answers with at most 1000 rows; soonest first, so far-off
  // activities are the ones cut. Page the read if there are ever that many.
  const [mosques, activities] = await Promise.all([
    read('mosques', { select: MOSQUE_COLUMNS, order: 'name' }),
    read('mosque_activities', {
      select: ACTIVITY_COLUMNS,
      or: `(activity_date.gte.${today},and(weekly.is.true,or(until.is.null,until.gte.${today})))`,
      order: 'activity_date',
    }),
  ])
  return { mosques, activities }
}

const invalid = (error: string) => ({ ok: false, error }) as const
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

export function validateActivity(value: unknown): Validation<ActivityRow> {
  const input = (value ?? {}) as Record<string, unknown>
  const title = text(input.title)
  const details = text(input.details)
  if (!title || title.length > ACTIVITY_TITLE_MAX) return invalid('Invalid title')
  if (details.length > ACTIVITY_DETAILS_MAX) return invalid('Invalid details')
  if (!isDate(input.activity_date)) return invalid('Invalid date')

  const weekly = input.weekly === true
  const until = input.until || null
  if (until !== null && (!weekly || !isDate(until) || until < input.activity_date)) {
    return invalid('Invalid until')
  }

  const start = toMinutes(input.start_time)
  const after = input.after_prayer || null
  if (input.start_time && start === null) return invalid('Invalid start')
  if (after !== null && !oneOf(ACTIVITY_PRAYERS, after)) return invalid('Invalid start')
  if ((start === null) === (after === null)) return invalid('Invalid start')

  const end = toMinutes(input.end_time)
  if (input.end_time && end === null) return invalid('Invalid end')
  if (end !== null && start !== null && end <= start) return invalid('Invalid end')

  return {
    ok: true,
    value: {
      title,
      details,
      activity_date: input.activity_date,
      weekly,
      until: until as string | null,
      start_time: toTimeField(start) || null,
      after_prayer: after,
      end_time: toTimeField(end) || null,
    },
  }
}

function inBounds(value: unknown, [low, high]: readonly [number, number]): value is number {
  return typeof value === 'number' && value >= low && value <= high
}

export function isInBrunei(lat: unknown, lng: unknown): boolean {
  return inBounds(lat, BOUNDS.lat) && inBounds(lng, BOUNDS.lng)
}

export function validateMosque(value: unknown): Validation<MosqueRow> {
  const input = (value ?? {}) as Record<string, unknown>
  const name = text(input.name)
  const address = text(input.address)
  if (!name || name.length > NAME_MAX) return invalid('Invalid name')
  if (address.length > ADDRESS_MAX) return invalid('Invalid address')
  if (!oneOf(MOSQUE_KINDS, input.kind)) return invalid('Invalid kind')
  if (!oneOf(MOSQUE_DISTRICTS, input.district)) return invalid('Invalid district')
  const { lat = null, lng = null } = input
  if (!isInBrunei(lat, lng) && !(lat === null && lng === null)) return invalid('Invalid position')
  return {
    ok: true,
    value: {
      name,
      kind: input.kind,
      district: input.district,
      address,
      lat: lat as number | null,
      lng: lng as number | null,
      hidden: input.hidden === true,
    },
  }
}

export type HoursRow = Pick<MosqueRecord, 'opens' | 'closes'>

/** Both times empty clears them. */
export function validateHours(value: unknown): Validation<HoursRow> {
  const { opens, closes } = Object(value) as Record<string, unknown>
  if (!opens && !closes) return { ok: true, value: { opens: null, closes: null } }
  const [from, to] = [toMinutes(opens), toMinutes(closes)]
  if (from === null || to === null) return invalid('Invalid hours')
  if (to <= from) return invalid('Invalid order')
  return { ok: true, value: { opens: toTimeField(from), closes: toTimeField(to) } }
}

export function validateSuggestion(value: unknown): Validation<Suggestion> {
  const checked = validateMosque(value)
  if (!checked.ok) return checked
  const hours = validateHours(value)
  if (!hours.ok) return hours
  const { hidden: _, ...mosque } = checked.value
  const privately_owned = Object(value).privately_owned === true
  const note = text(Object(value).note)
  if (note.length > NOTE_MAX) return invalid('Invalid note')
  return { ok: true, value: { ...mosque, ...hours.value, privately_owned, note } }
}

/** Who asks to manage a mosque. */
export interface Applicant {
  name: string
  email: string
  note: string
}
/** The same, for a mosque that is listed. */
export interface EditorRequest extends Applicant {
  mosque_id: string
}
/** About a mosque, or about a suggestion until that has become one. */
export type EditorRequestRecord = Applicant & {
  id: string
  mosque_id: string | null
  suggestion_id: string | null
  created_at: string
  proof_paths: string[]
}

/** How many editors a main editor can have, so that a stolen account cannot add without end. */
export const IMAM_EDITORS_MAX = 10

/** Private: opened only through a link the `admin` function signs. */
export const PROOF_BUCKET = 'editor-proofs'
export const PROOF_FILES_MAX = 3
/** All of them together. */
export const PROOF_BYTES_MAX = 5 * 1024 * 1024
export const PROOF_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
} as const
export type ProofType = keyof typeof PROOF_TYPES
/** The photo of a suggested mosque and its small copy, together. */
export const SUGGESTED_PHOTO_BYTES_MAX = 1024 * 1024

/** What a file is by its first bytes, whatever it calls itself; null for anything else. */
export function proofType(bytes: Uint8Array): ProofType | null {
  const at = (start: number, text: string) =>
    [...text].every((char, index) => bytes[start + index] === char.charCodeAt(0))
  if (at(0, '\xff\xd8\xff')) return 'image/jpeg'
  if (at(0, '\x89PNG\r\n\x1a\n')) return 'image/png'
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp'
  return at(0, '%PDF-') ? 'application/pdf' : null
}

/** Whether these many files of these sizes may be sent. */
export function validateProofs(sizes: readonly number[]): Validation<null> {
  if (!sizes.length) return invalid('Missing proof')
  if (sizes.length > PROOF_FILES_MAX) return invalid('Too many proofs')
  if (sizes.reduce((sum, size) => sum + size, 0) > PROOF_BYTES_MAX) return invalid('Proof too large')
  return { ok: true, value: null }
}

export function validateApplicant(value: unknown): Validation<Applicant> {
  const input = Object(value) as Record<string, unknown>
  const name = text(input.name)
  const email = normalizeEmail(input.email)
  const note = text(input.note)
  if (!name || name.length > PERSON_MAX) return invalid('Invalid name')
  if (!email) return invalid('Invalid email')
  if (note.length > NOTE_MAX) return invalid('Invalid note')
  return { ok: true, value: { name, email, note } }
}

/** Whether there is such a mosque is for the `suggest` function to find out. */
export function validateEditorRequest(value: unknown): Validation<EditorRequest> {
  const { mosque_id } = Object(value) as Record<string, unknown>
  if (!isUuid(mosque_id)) return invalid('Invalid mosque')
  const checked = validateApplicant(value)
  return checked.ok ? { ok: true, value: { mosque_id, ...checked.value } } : checked
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
export const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID.test(value)

/** The part of the address that names a mosque. */
export function toSlug(name: string): string {
  return name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/['’‘\u0300-\u036f]/g, '')
    .replace(/^masjid (kampong )?/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 100)
    .replace(/^-+|-+$/g, '')
}

export function normalizeEmail(value: unknown): string | null {
  const email = text(value).toLowerCase()
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null
}
