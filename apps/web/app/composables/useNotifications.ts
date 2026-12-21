// specs/notifications/spec.md — reads announcements from Supabase and keeps
// the device's seen mark. Announcements are public read; publishing is the
// `admin` Edge Function's job, never this shell's.
//
// The read is one PostgREST request over plain `fetch`, like the prayer-time
// adapter: the home deck runs it on every slide, so it must not pull the whole
// `supabase-js` client (about 200 KB) into the first-paint path.
import {
  activeAnnouncements,
  unreadCount,
  versionNotices,
  type Announcement,
  type AnnouncementLocale,
  type AnnouncementInput,
  type VersionNotice,
} from '@wsb/data/notifications'
import { CHANGELOG } from '~/utils/changelog'

export const SEEN_COOKIE = 'wsb.notificationsSeen'
const SEEN_MAX_AGE = 60 * 60 * 24 * 365

/** What the device last acknowledged: when, and which version was running. */
export interface SeenMark {
  at: string
  version: string
}

function isLocale(value: string): value is AnnouncementLocale {
  return value === 'ms' || value === 'en' || value === 'ar' || value === 'ms-Arab'
}

export function toAnnouncement(row: {
  id: string
  published_at: string
  expires_at: string | null
  link: string | null
  messages: unknown
}): Announcement | null {
  const raw = row.messages as Record<string, unknown> | null
  if (!raw || typeof raw !== 'object') return null
  const messages: Announcement['messages'] = {}
  for (const [locale, message] of Object.entries(raw)) {
    if (!isLocale(locale)) continue
    const fields = message as { title?: unknown; body?: unknown }
    if (typeof fields.title !== 'string' || typeof fields.body !== 'string') {
      continue
    }
    messages[locale] = { title: fields.title, body: fields.body }
  }
  if (!messages.ms) return null
  return {
    id: row.id,
    publishedAt: row.published_at,
    expiresAt: row.expires_at,
    link: row.link ?? '',
    messages,
  }
}

/** Where announcements are read from: the public project URL and anon key. */
export interface AnnouncementSource {
  url: string
  anonKey: string
}

/** Browser only; a server render has nothing to read and no need to. */
export function announcementSource(): AnnouncementSource | null {
  if (import.meta.server) return null
  const { supabaseUrl, supabaseAnonKey } = useRuntimeConfig().public
  return supabaseUrl && supabaseAnonKey
    ? { url: supabaseUrl, anonKey: supabaseAnonKey }
    : null
}

export async function fetchAnnouncements(
  source: AnnouncementSource | null = announcementSource(),
  fetchImpl: typeof fetch = (...args) => fetch(...args),
): Promise<Announcement[]> {
  if (!source) return []
  const query = new URLSearchParams({
    select: 'id,published_at,expires_at,link,messages',
    order: 'published_at.desc',
    limit: '50',
  })
  try {
    const response = await fetchImpl(`${source.url}/rest/v1/announcements?${query}`, {
      headers: { apikey: source.anonKey, Authorization: `Bearer ${source.anonKey}` },
    })
    if (!response.ok) return []
    const data: unknown = await response.json()
    if (!Array.isArray(data)) return []
    return data
      .map((row) => toAnnouncement(row as Parameters<typeof toAnnouncement>[0]))
      .filter((item): item is Announcement => item !== null)
  } catch {
    // Offline or unreachable: the version notices still show.
    return []
  }
}

export interface NotificationFeed {
  announcements: Announcement[]
  versions: VersionNotice[]
  unread: number
}

/**
 * The page's whole state: active announcements, version notices newer than the
 * seen mark, and the unread total. A failed read yields version notices only.
 */
export async function loadFeed(
  options: {
    at?: Date
    seen?: SeenMark | null
    source?: AnnouncementSource | null
  } = {},
): Promise<NotificationFeed> {
  const at = options.at ?? new Date()
  const seen = options.seen ?? null
  const announcements = activeAnnouncements(
    await fetchAnnouncements(options.source),
    at,
  )
  const versions = versionNotices(
    CHANGELOG.entries,
    CHANGELOG.version,
    seen?.version ?? null,
  )
  return {
    announcements,
    versions,
    unread: unreadCount({ announcements, versions, seenAt: seen?.at ?? null }),
  }
}

/**
 * The device's seen mark. Created in setup, so the cookie ref outlives the
 * async work that follows it.
 */
export function useSeenMark() {
  const cookie = useCookie<SeenMark | null>(SEEN_COOKIE, {
    maxAge: SEEN_MAX_AGE,
    sameSite: 'lax',
  })

  function read(): SeenMark | null {
    const value = cookie.value
    if (!value || typeof value !== 'object') return null
    if (typeof value.at !== 'string' || Number.isNaN(Date.parse(value.at))) {
      return null
    }
    return { at: value.at, version: String(value.version ?? '') }
  }

  function write(at: Date = new Date(), version: string = CHANGELOG.version) {
    cookie.value = { at: at.toISOString(), version }
  }

  return { read, write }
}

export function useNotifications() {
  const source = announcementSource()
  const seenMark = useSeenMark()
  const feed = ref<NotificationFeed>({
    announcements: [],
    versions: [],
    unread: 0,
  })
  const state = ref<'idle' | 'loading' | 'ready'>('idle')

  /**
   * Loads what was new when the page opened, then acknowledges it. The list
   * stays on screen afterwards; only the unread dot clears on the next visit.
   */
  async function open() {
    state.value = 'loading'
    const seen = seenMark.read()
    feed.value = await loadFeed({ seen, source })
    state.value = 'ready'
    seenMark.write()
  }

  async function load() {
    state.value = 'loading'
    feed.value = await loadFeed({ seen: seenMark.read(), source })
    state.value = 'ready'
  }

  return { feed, state, open, load, seenMark }
}

/** The publish payload the admin page sends. */
export type PublishInput = AnnouncementInput
