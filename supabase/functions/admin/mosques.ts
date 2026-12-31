// specs/mosques/spec.md — who may do what, and the mosque actions. An editor
// reaches only these, and only for their own mosques; the mosque of an activity is
// read from its stored row, never taken from the request.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import {
  ACTIVITY_COLUMNS,
  MOSQUE_COLUMNS,
  PHOTO_BUCKET,
  PHOTO_TYPES,
  SUGGESTION_COLUMNS,
  normalizeEmail,
  smallPhoto,
  toSlug,
  validateActivity,
  validateHours,
  validateMosque,
} from '@wsb/data/mosques.ts'

export interface Caller {
  email: string
  role: 'admin' | 'editor'
  /** The mosques an editor looks after; an admin looks after all of them. */
  mosques: string[]
}

type Body = Record<string, unknown>
export interface Reply {
  status: number
  body: unknown
}

const reply = (body: unknown, status = 200): Reply => ({ status, body })
const invalid = (error: string) => reply({ error }, 400)
const forbidden = () => reply({ error: 'Forbidden' }, 403)

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID.test(value)
const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

/** The value, or the database's own complaint as an error. */
function unwrap<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message)
  return data
}

/** Null for an account that is on neither list. */
export async function findCaller(db: SupabaseClient, email: string): Promise<Caller | null> {
  const admin = unwrap(
    await db.from('admin_allowlist').select('email').eq('email', email).maybeSingle(),
  )
  if (admin) return { email, role: 'admin', mosques: [] }
  const rows = unwrap(await db.from('mosque_editors').select('mosque_id').eq('email', email))
  const mosques = (rows ?? []).map((row) => row.mosque_id as string)
  return mosques.length ? { email, role: 'editor', mosques } : null
}

const mayEdit = (caller: Caller, mosqueId: string) =>
  caller.role === 'admin' || caller.mosques.includes(mosqueId)

type Action = (db: SupabaseClient, caller: Caller, body: Body) => Promise<Reply>

/** Open to editors; each checks the mosque itself. */
const SHARED: Record<string, Action> = {
  async 'mosques.list'(db, caller) {
    let mosques = db.from('mosques').select(MOSQUE_COLUMNS).order('name')
    let activities = db.from('mosque_activities').select(ACTIVITY_COLUMNS).order('activity_date')
    if (caller.role === 'editor') {
      mosques = mosques.in('id', caller.mosques)
      activities = activities.in('mosque_id', caller.mosques)
    }
    return reply({
      mosques: unwrap(await mosques),
      activities: unwrap(await activities),
      editors:
        caller.role === 'admin'
          ? unwrap(await db.from('mosque_editors').select('email,mosque_id').order('email'))
          : [],
      suggestions:
        caller.role === 'admin'
          ? unwrap(
              await db.from('mosque_suggestions').select(SUGGESTION_COLUMNS).order('created_at'),
            )
          : [],
    })
  },

  async 'activity.save'(db, caller, body) {
    const validated = validateActivity(body.activity)
    if (body.id === undefined) {
      if (!isUuid(body.mosqueId)) return invalid('Invalid mosque')
      if (!mayEdit(caller, body.mosqueId)) return forbidden()
      if (!validated.ok) return invalid(validated.error)
      unwrap(
        await db.from('mosque_activities').insert({ ...validated.value, mosque_id: body.mosqueId }),
      )
      return reply({ saved: true })
    }
    const stored = await ownActivity(db, caller, body.id)
    if ('status' in stored) return stored
    if (!validated.ok) return invalid(validated.error)
    unwrap(
      await db
        .from('mosque_activities')
        .update({ ...validated.value, updated_at: new Date().toISOString() })
        .eq('id', stored.id),
    )
    return reply({ saved: true })
  },

  async 'activity.delete'(db, caller, body) {
    const stored = await ownActivity(db, caller, body.id)
    if ('status' in stored) return stored
    unwrap(await db.from('mosque_activities').delete().eq('id', stored.id))
    return reply({ deleted: true })
  },

  /** Calls off one day of a weekly activity, or puts it back. */
  async 'activity.cancel'(db, caller, body) {
    const stored = await ownActivity(db, caller, body.id)
    if ('status' in stored) return stored
    const { date } = body
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return invalid('Invalid date')
    const kept = stored.cancelled_dates.filter((day) => day !== date)
    unwrap(
      await db
        .from('mosque_activities')
        .update({ cancelled_dates: body.cancelled === true ? [...kept, date].sort() : kept })
        .eq('id', stored.id),
    )
    return reply({ saved: true })
  },

  async 'hours.set'(db, caller, body) {
    const { mosqueId } = body
    if (!isUuid(mosqueId)) return invalid('Invalid mosque')
    if (!mayEdit(caller, mosqueId)) return forbidden()
    const validated = validateHours(body.hours)
    if (!validated.ok) return invalid(validated.error)
    unwrap(
      await db
        .from('mosques')
        .update({ ...validated.value, updated_at: new Date().toISOString() })
        .eq('id', mosqueId),
    )
    return reply({ saved: true })
  },

  /** Signed addresses for one new photo and its small copy; the bucket checks their type
      and size. */
  async 'photo.upload'(db, caller, body) {
    const { mosqueId, type } = body
    if (!isUuid(mosqueId)) return invalid('Invalid mosque')
    if (!mayEdit(caller, mosqueId)) return forbidden()
    if (!(PHOTO_TYPES as readonly unknown[]).includes(type)) return invalid('Invalid type')
    const path = `${mosqueId}/${crypto.randomUUID()}.${EXTENSIONS[type as string]}`
    const bucket = db.storage.from(PHOTO_BUCKET)
    const [full, small] = await Promise.all(
      [path, smallPhoto(path)].map(async (at) => {
        const signed = unwrap(await bucket.createSignedUploadUrl(at))
        return { path: at, token: signed!.token }
      }),
    )
    return reply({ ...full, small })
  },

  /** Puts an uploaded photo in place, or takes it away; the old files go. */
  async 'photo.set'(db, caller, body) {
    const { mosqueId, path } = body
    if (!isUuid(mosqueId)) return invalid('Invalid mosque')
    if (!mayEdit(caller, mosqueId)) return forbidden()
    const own = new RegExp(`^${mosqueId}/[0-9a-f-]{36}\\.(jpg|png|webp)$`)
    if (typeof path !== 'string' || (path !== '' && !own.test(path))) return invalid('Invalid path')
    const before = unwrap(
      await db.from('mosques').select('photo_path').eq('id', mosqueId).maybeSingle(),
    )
    if (!before) return invalid('Invalid mosque')
    unwrap(
      await db
        .from('mosques')
        .update({
          photo_path: path,
          // The credit was for the one that goes.
          photo_author: '',
          photo_license: '',
          photo_source: '',
          updated_at: new Date().toISOString(),
        })
        .eq('id', mosqueId),
    )
    // A file left behind harms nobody, so a failure here is not the caller's.
    if (before.photo_path && before.photo_path !== path) {
      await db.storage.from(PHOTO_BUCKET).remove([before.photo_path, smallPhoto(before.photo_path)])
    }
    return reply({ saved: true })
  },
}

const ADMIN_ONLY: Record<string, Action> = {
  async 'mosque.save'(db, _caller, body) {
    const validated = validateMosque(body.mosque)
    if (!validated.ok) return invalid(validated.error)
    const { suggestionId } = body
    if (suggestionId !== undefined && !isUuid(suggestionId)) return invalid('Invalid suggestion')
    if (body.id === undefined) {
      const slug = toSlug(validated.value.name)
      if (!slug) return invalid('Invalid name')
      const taken = unwrap(await db.from('mosques').select('id').eq('slug', slug).maybeSingle())
      const unique = taken ? `${slug}-${crypto.randomUUID().slice(0, 4)}` : slug
      const created = unwrap(
        await db
          .from('mosques')
          .insert({ ...validated.value, slug: unique })
          .select('id')
          .single(),
      )
      // Added, so it is no longer waiting.
      if (suggestionId) {
        unwrap(await db.from('mosque_suggestions').delete().eq('id', suggestionId))
      }
      return reply({ id: created!.id })
    }
    if (!isUuid(body.id)) return invalid('Invalid mosque')
    // The slug stays, so shared links keep working.
    unwrap(
      await db
        .from('mosques')
        .update({ ...validated.value, updated_at: new Date().toISOString() })
        .eq('id', body.id),
    )
    return reply({ id: body.id })
  },

  async 'suggestion.delete'(db, _caller, body) {
    if (!isUuid(body.id)) return invalid('Invalid suggestion')
    unwrap(await db.from('mosque_suggestions').delete().eq('id', body.id))
    return reply({ deleted: true })
  },

  async 'editor.add'(db, _caller, body) {
    const email = normalizeEmail(body.email)
    if (!email) return invalid('Invalid email')
    if (!isUuid(body.mosqueId)) return invalid('Invalid mosque')
    unwrap(await db.from('mosque_editors').upsert({ email, mosque_id: body.mosqueId }))
    return reply({ saved: true })
  },

  async 'editor.remove'(db, _caller, body) {
    const email = normalizeEmail(body.email)
    if (!email || !isUuid(body.mosqueId)) return invalid('Invalid editor')
    unwrap(
      await db.from('mosque_editors').delete().eq('email', email).eq('mosque_id', body.mosqueId),
    )
    return reply({ deleted: true })
  },
}

/** The stored activity, or the reply that refuses it. */
async function ownActivity(
  db: SupabaseClient,
  caller: Caller,
  id: unknown,
): Promise<Reply | { id: string; cancelled_dates: string[] }> {
  if (!isUuid(id)) return invalid('Invalid activity')
  const row = unwrap(
    await db
      .from('mosque_activities')
      .select('id,mosque_id,cancelled_dates')
      .eq('id', id)
      .maybeSingle(),
  )
  // The same answer for a missing one, so an editor learns nothing of others.
  if (!row || !mayEdit(caller, row.mosque_id)) return forbidden()
  return { id: row.id, cancelled_dates: row.cancelled_dates }
}

/** Null when it is not a mosque action. */
export function mosqueAction(
  db: SupabaseClient,
  caller: Caller,
  body: Body,
): Promise<Reply> | null {
  const name = typeof body.action === 'string' ? body.action : ''
  if (Object.hasOwn(SHARED, name)) return SHARED[name]!(db, caller, body)
  if (!Object.hasOwn(ADMIN_ONLY, name)) return null
  return caller.role === 'admin' ? ADMIN_ONLY[name]!(db, caller, body) : Promise.resolve(forbidden())
}
