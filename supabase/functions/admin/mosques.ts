// specs/mosques/spec.md — who may do what, and the mosque actions. An editor
// reaches only these, and only for their own mosques; the mosque of an activity is
// read from its stored row, never taken from the request.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import {
  ACTIVITY_COLUMNS,
  IMAM_EDITORS_MAX,
  MOSQUE_COLUMNS,
  PHOTO_BUCKET,
  PHOTO_TYPES,
  PROOF_BUCKET,
  REQUEST_COLUMNS,
  SUGGESTION_COLUMNS,
  isUuid,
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
  /** Those among them they are a main editor of (`imam` in the table). */
  imamOf: string[]
}

type Body = Record<string, unknown>
export interface Reply {
  status: number
  body: unknown
}

const reply = (body: unknown, status = 200): Reply => ({ status, body })
const invalid = (error: string) => reply({ error }, 400)
const forbidden = () => reply({ error: 'Forbidden' }, 403)

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

/** Whether the `admin` function signed this path for this mosque: its own photo, or an
    activity's image, which has a folder apart so that neither can stand for the other. */
function isPhotoPath(path: unknown, mosqueId: string, folder: '' | 'activities/'): path is string {
  return (
    typeof path === 'string' &&
    new RegExp(`^${mosqueId}/${folder}[0-9a-f-]{36}\\.(jpg|png|webp)$`).test(path)
  )
}

/** A file left behind harms nobody, so a failure here is not the caller's. */
async function removePhoto(db: SupabaseClient, path: string) {
  if (path) await db.storage.from(PHOTO_BUCKET).remove([path, smallPhoto(path)])
}

/** What a new mosque takes over from a suggestion. The photo is made public here, by an admin. */
async function publishPhoto(db: SupabaseClient, from: string, mosqueId: string): Promise<string> {
  const path = `${mosqueId}/${crypto.randomUUID()}.jpg`
  const copies = await Promise.all(
    [[from, path], [smallPhoto(from), smallPhoto(path)]].map(([source, target]) =>
      db.storage.from(PROOF_BUCKET).copy(source!, target!, { destinationBucket: PHOTO_BUCKET }),
    ),
  )
  const failed = copies.find(({ error }) => error)
  if (failed) {
    await removePhoto(db, path)
    throw new Error(failed.error!.message)
  }
  return path
}
/** The private photo of a suggestion, with its small copy. */
const suggestedPhotos = (path: string) => (path ? [path, smallPhoto(path)] : [])

/** How long the link to a document works. */
const PROOF_SECONDS = 10 * 60

/** Decided: the documents go first, so that none stays behind without its request. */
async function removeRequests(db: SupabaseClient, rows: { id: string; proof_paths: string[] }[]) {
  const paths = rows.flatMap((row) => row.proof_paths)
  if (paths.length) unwrap(await db.storage.from(PROOF_BUCKET).remove(paths))
  if (rows.length) {
    const ids = rows.map(({ id }) => id)
    unwrap(await db.from('mosque_editor_requests').delete().in('id', ids))
  }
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
  if (admin) return { email, role: 'admin', mosques: [], imamOf: [] }
  const rows = unwrap(await db.from('mosque_editors').select('mosque_id,imam').eq('email', email))
  const mosques = (rows ?? []).map((row) => row.mosque_id as string)
  const imamOf = (rows ?? []).filter((row) => row.imam).map((row) => row.mosque_id as string)
  return mosques.length ? { email, role: 'editor', mosques, imamOf } : null
}

const mayEdit = (caller: Caller, mosqueId: string) =>
  caller.role === 'admin' || caller.mosques.includes(mosqueId)
/** Who may choose its editors. */
const mayManage = (caller: Caller, mosqueId: string) =>
  caller.role === 'admin' || caller.imamOf.includes(mosqueId)

type Action = (db: SupabaseClient, caller: Caller, body: Body) => Promise<Reply>

/** Open to editors; each checks the mosque itself. */
const SHARED: Record<string, Action> = {
  async 'mosques.list'(db, caller) {
    let mosques = db.from('mosques').select(MOSQUE_COLUMNS).order('name')
    let editors = db
      .from('mosque_editors')
      .select('email,mosque_id,imam')
      .order('imam', { ascending: false })
      .order('email')
    let activities = db.from('mosque_activities').select(ACTIVITY_COLUMNS).order('activity_date')
    if (caller.role === 'editor') {
      mosques = mosques.in('id', caller.mosques)
      activities = activities.in('mosque_id', caller.mosques)
      editors = editors.in('mosque_id', caller.imamOf)
    }
    return reply({
      mosques: unwrap(await mosques),
      activities: unwrap(await activities),
      editors: caller.role === 'admin' || caller.imamOf.length ? unwrap(await editors) : [],
      suggestions:
        caller.role === 'admin'
          ? unwrap(
              await db.from('mosque_suggestions').select(SUGGESTION_COLUMNS).order('created_at'),
            )
          : [],
      requests:
        caller.role === 'admin'
          ? unwrap(
              await db.from('mosque_editor_requests').select(REQUEST_COLUMNS).order('created_at'),
            )
          : [],
    })
  },

  async 'activity.save'(db, caller, body) {
    const validated = validateActivity(body.activity)
    // Not named: a new one has no image, and a stored one keeps its own.
    const { photoPath } = body
    const wrong = (mosqueId: string) =>
      photoPath !== undefined && photoPath !== '' && !isPhotoPath(photoPath, mosqueId, 'activities/')
    if (body.id === undefined) {
      if (!isUuid(body.mosqueId)) return invalid('Invalid mosque')
      if (!mayEdit(caller, body.mosqueId)) return forbidden()
      if (!validated.ok) return invalid(validated.error)
      if (wrong(body.mosqueId)) return invalid('Invalid path')
      unwrap(
        await db
          .from('mosque_activities')
          .insert({ ...validated.value, mosque_id: body.mosqueId, photo_path: photoPath ?? '' }),
      )
      return reply({ saved: true })
    }
    const stored = await ownActivity(db, caller, body.id)
    if ('status' in stored) return stored
    if (!validated.ok) return invalid(validated.error)
    if (wrong(stored.mosque_id)) return invalid('Invalid path')
    unwrap(
      await db
        .from('mosque_activities')
        .update({
          ...validated.value,
          ...(photoPath !== undefined && { photo_path: photoPath }),
          updated_at: new Date().toISOString(),
        })
        .eq('id', stored.id),
    )
    if (photoPath !== undefined && photoPath !== stored.photo_path) {
      await removePhoto(db, stored.photo_path)
    }
    return reply({ saved: true })
  },

  async 'activity.delete'(db, caller, body) {
    const stored = await ownActivity(db, caller, body.id)
    if ('status' in stored) return stored
    unwrap(await db.from('mosque_activities').delete().eq('id', stored.id))
    await removePhoto(db, stored.photo_path)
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

  /** Apart from the details, which only admins save. */
  async 'owner.set'(db, caller, body) {
    const { mosqueId, privatelyOwned } = body
    if (!isUuid(mosqueId)) return invalid('Invalid mosque')
    if (!mayEdit(caller, mosqueId)) return forbidden()
    if (typeof privatelyOwned !== 'boolean') return invalid('Invalid owner')
    unwrap(
      await db
        .from('mosques')
        .update({ privately_owned: privatelyOwned, updated_at: new Date().toISOString() })
        .eq('id', mosqueId),
    )
    return reply({ saved: true })
  },

  /** Signed addresses for one new photo, of the mosque or `for` an activity, and its small copy; the bucket checks their type
      and size. */
  async 'photo.upload'(db, caller, body) {
    const { mosqueId, type } = body
    if (!isUuid(mosqueId)) return invalid('Invalid mosque')
    if (!mayEdit(caller, mosqueId)) return forbidden()
    if (!(PHOTO_TYPES as readonly unknown[]).includes(type)) return invalid('Invalid type')
    const folder = body.for === 'activity' ? 'activities/' : ''
    const path = `${mosqueId}/${folder}${crypto.randomUUID()}.${EXTENSIONS[type as string]}`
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
    if (path !== '' && !isPhotoPath(path, mosqueId, '')) return invalid('Invalid path')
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
    if (before.photo_path !== path) await removePhoto(db, before.photo_path)
    return reply({ saved: true })
  },

  /** Adds an editor; whoever is there already stays as they are. With `imam`, an admin also
      says whether they are a main editor, which is how a request is approved. */
  async 'editor.add'(db, caller, body) {
    const email = normalizeEmail(body.email)
    const { mosqueId, imam } = body
    if (!email) return invalid('Invalid email')
    if (!isUuid(mosqueId)) return invalid('Invalid mosque')
    if (!mayManage(caller, mosqueId)) return forbidden()
    const editors = db.from('mosque_editors')
    if (imam === undefined) {
      if (caller.role !== 'admin') {
        const rows = unwrap(await editors.select('email,imam').eq('mosque_id', mosqueId)) ?? []
        const known = rows.some((row) => row.email === email)
        if (!known && rows.filter((row) => !row.imam).length >= IMAM_EDITORS_MAX) {
          return invalid('Too many editors')
        }
      }
      unwrap(await editors.upsert({ email, mosque_id: mosqueId }, { ignoreDuplicates: true }))
      return reply({ saved: true })
    }
    if (caller.role !== 'admin') return forbidden()
    if (typeof imam !== 'boolean') return invalid('Invalid imam')
    unwrap(await editors.upsert({ email, mosque_id: mosqueId, imam }))
    if (imam) {
      const waiting = await db
        .from('mosque_editor_requests')
        .select('id,proof_paths')
        .eq('email', email)
        .eq('mosque_id', mosqueId)
      await removeRequests(db, unwrap(waiting) ?? [])
    }
    return reply({ saved: true })
  },

  /** A main editor removes editors only, never a main one. */
  async 'editor.remove'(db, caller, body) {
    const email = normalizeEmail(body.email)
    const { mosqueId } = body
    if (!email || !isUuid(mosqueId)) return invalid('Invalid editor')
    if (!mayManage(caller, mosqueId)) return forbidden()
    const row = unwrap(
      await db
        .from('mosque_editors')
        .select('imam')
        .eq('email', email)
        .eq('mosque_id', mosqueId)
        .maybeSingle(),
    )
    if (row?.imam && caller.role !== 'admin') return forbidden()
    unwrap(await db.from('mosque_editors').delete().eq('email', email).eq('mosque_id', mosqueId))
    return reply({ deleted: true })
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
      const suggestion = suggestionId
        ? unwrap(
            await db
              .from('mosque_suggestions')
              .select('opens,closes,privately_owned,photo_path')
              .eq('id', suggestionId)
              .maybeSingle(),
          )
        : null
      // Not named: as it was suggested.
      const hours = validateHours(body.hours ?? suggestion)
      if (!hours.ok) return invalid(hours.error)
      const privatelyOwned = body.privatelyOwned ?? suggestion?.privately_owned ?? false
      if (typeof privatelyOwned !== 'boolean') return invalid('Invalid owner')
      const taken = unwrap(await db.from('mosques').select('id').eq('slug', slug).maybeSingle())
      const unique = taken ? `${slug}-${crypto.randomUUID().slice(0, 4)}` : slug
      const id = crypto.randomUUID()
      const suggested: string = suggestion?.photo_path ?? ''
      const photo = suggested && body.photo !== false ? await publishPhoto(db, suggested, id) : ''
      const { error } = await db.from('mosques').insert({
        ...validated.value,
        ...hours.value,
        id,
        slug: unique,
        privately_owned: privatelyOwned,
        photo_path: photo,
      })
      if (error) {
        await removePhoto(db, photo)
        throw new Error(error.message)
      }
      // Added, so it is no longer waiting.
      if (suggestionId) {
        // Who asked to manage it waits on, now for the mosque.
        unwrap(
          await db
            .from('mosque_editor_requests')
            .update({ mosque_id: id, suggestion_id: null })
            .eq('suggestion_id', suggestionId),
        )
        unwrap(await db.from('mosque_suggestions').delete().eq('id', suggestionId))
        // The mosque is there, so a private copy that stays is not the caller's failure.
        if (suggested) await db.storage.from(PROOF_BUCKET).remove(suggestedPhotos(suggested))
      }
      return reply({ id })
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
    const asked = await db
      .from('mosque_editor_requests')
      .select('id,proof_paths')
      .eq('suggestion_id', body.id)
    await removeRequests(db, unwrap(asked) ?? [])
    const suggestions = db.from('mosque_suggestions')
    const row = unwrap(await suggestions.select('photo_path').eq('id', body.id).maybeSingle())
    const photos = suggestedPhotos(row?.photo_path ?? '')
    if (photos.length) unwrap(await db.storage.from(PROOF_BUCKET).remove(photos))
    unwrap(await db.from('mosque_suggestions').delete().eq('id', body.id))
    return reply({ deleted: true })
  },

  /** A link to the photo of a suggestion, which works for a while. */
  async 'suggestion.photo'(db, _caller, body) {
    if (!isUuid(body.id)) return invalid('Invalid suggestion')
    const row = unwrap(
      await db.from('mosque_suggestions').select('photo_path').eq('id', body.id).maybeSingle(),
    )
    if (!row?.photo_path) return invalid('Invalid photo')
    const signed = unwrap(
      await db.storage.from(PROOF_BUCKET).createSignedUrl(row.photo_path, PROOF_SECONDS),
    )
    return reply({ url: signed!.signedUrl })
  },

  async 'request.delete'(db, _caller, body) {
    if (!isUuid(body.id)) return invalid('Invalid request')
    const rows = await db.from('mosque_editor_requests').select('id,proof_paths').eq('id', body.id)
    await removeRequests(db, unwrap(rows) ?? [])
    return reply({ deleted: true })
  },

  /** A link to one document of a request, which works for a while. */
  async 'request.proof'(db, _caller, body) {
    if (!isUuid(body.id)) return invalid('Invalid request')
    const row = unwrap(
      await db.from('mosque_editor_requests').select('proof_paths').eq('id', body.id).maybeSingle(),
    )
    const path = (row?.proof_paths as string[] | undefined)?.[Number(body.index)]
    if (!path) return invalid('Invalid document')
    const signed = unwrap(await db.storage.from(PROOF_BUCKET).createSignedUrl(path, PROOF_SECONDS))
    return reply({ url: signed!.signedUrl })
  },
}

/** The stored activity, or the reply that refuses it. */
async function ownActivity(
  db: SupabaseClient,
  caller: Caller,
  id: unknown,
): Promise<Reply | { id: string; mosque_id: string; cancelled_dates: string[]; photo_path: string }> {
  if (!isUuid(id)) return invalid('Invalid activity')
  const row = unwrap(
    await db
      .from('mosque_activities')
      .select('id,mosque_id,cancelled_dates,photo_path')
      .eq('id', id)
      .maybeSingle(),
  )
  // The same answer for a missing one, so an editor learns nothing of others.
  if (!row || !mayEdit(caller, row.mosque_id)) return forbidden()
  return row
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
