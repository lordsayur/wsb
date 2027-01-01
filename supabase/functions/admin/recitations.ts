// specs/yasin-tahlil/spec.md (Editing) — drafts and published texts. Admins only: the
// caller's role is checked before this is reached.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { QURAN_INDEX } from '@wsb/data/quran/index.ts'
import { isTextId, kindOf, validateText } from '@wsb/data/recitation/text.ts'
import { toSlug } from '@wsb/data/mosques.ts'
import type { Reply } from './mosques.ts'

type Body = Record<string, unknown>
interface Row {
  id: string
  stage: 'draft' | 'published'
  content: unknown
  created_at: string
  updated_at: string
}

const TABLE = 'recitation_texts'
const COLUMNS = 'id,stage,content,created_at,updated_at'
const UNIQUE_VIOLATION = '23505'

const reply = (body: unknown, status = 200): Reply => ({ status, body })
const invalid = (error: string) => reply({ error }, 400)
/** Another admin was here since the caller read it. */
const changed = () => reply({ error: 'changed' }, 409)

async function rowsOf(db: SupabaseClient, id: string) {
  const { data, error } = await db.from(TABLE).select(COLUMNS).eq('id', id)
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as Row[]
  const at = (stage: Row['stage']) => rows.find((row) => row.stage === stage) ?? null
  return { draft: at('draft'), published: at('published') }
}

async function freeSlug(db: SupabaseClient, title: string): Promise<string> {
  const base = toSlug(title).slice(0, 60).replace(/-+$/, '') || 'doa'
  const { data, error } = await db.from(TABLE).select('id').like('id', `${base}%`)
  if (error) throw new Error(error.message)
  const taken = new Set((data ?? []).map(({ id }) => id as string))
  let slug = base
  for (let n = 2; taken.has(slug) || kindOf(slug) !== 'own'; n += 1) slug = `${base}-${n}`
  return slug
}

/** `seen` is the time of the row the caller's text came from; null for the booklet's. */
async function save(db: SupabaseClient, body: Body): Promise<Reply> {
  const isNew = body.id === null
  if (!isNew && !isTextId(body.id)) return invalid('Invalid id')
  const kind = isNew ? 'own' : kindOf(body.id as string)
  const checked = validateText(body.content, kind, QURAN_INDEX)
  if (!checked.ok) return invalid(checked.error)
  const content = checked.value
  const updated_at = new Date().toISOString()

  const id = isNew ? await freeSlug(db, content.title.ms!) : (body.id as string)
  const { draft, published } = await rowsOf(db, id)
  if (((draft ?? published)?.updated_at ?? null) !== (body.seen ?? null)) return changed()

  if (draft) {
    const { data, error } = await db
      .from(TABLE)
      .update({ content, updated_at })
      .match({ id, stage: 'draft', updated_at: draft.updated_at })
      .select('id')
    if (error) throw new Error(error.message)
    return data.length ? reply({ id }) : changed()
  }
  // A doa of an admin's own exists only by its rows.
  if (kind === 'own' && !isNew && !published) return changed()
  const { error } = await db.from(TABLE).insert({ id, stage: 'draft', content, updated_at })
  if (error?.code === UNIQUE_VIOLATION) return changed()
  if (error) throw new Error(error.message)
  return reply({ id })
}

/** The published row first, so a failure in between loses nothing. */
async function publish(db: SupabaseClient, id: string, seen: unknown): Promise<Reply> {
  const { draft } = await rowsOf(db, id)
  if (!draft || (seen !== undefined && draft.updated_at !== seen)) return changed()
  const { error } = await db
    .from(TABLE)
    .upsert(
      { id, stage: 'published', content: draft.content, updated_at: new Date().toISOString() },
      { onConflict: 'id,stage' },
    )
  if (error) throw new Error(error.message)
  await remove(db, { id, stage: 'draft', updated_at: draft.updated_at })
  return reply({ id })
}

async function remove(db: SupabaseClient, match: Partial<Row>) {
  const { error } = await db.from(TABLE).delete().match(match)
  if (error) throw new Error(error.message)
}

/** Null for an action that is not about these texts. */
export async function recitationAction(db: SupabaseClient, body: Body): Promise<Reply | null> {
  if (body.action === 'recitations.list') {
    const { data, error } = await db.from(TABLE).select(COLUMNS).order('created_at').order('id')
    if (error) throw new Error(error.message)
    return reply({ texts: data })
  }
  if (body.action === 'recitations.save') return save(db, body)

  const actions = ['recitations.publish', 'recitations.discard', 'recitations.delete']
  if (!actions.includes(body.action as string)) return null
  if (!isTextId(body.id)) return invalid('Invalid id')
  const { id } = body
  if (body.action === 'recitations.publish') return publish(db, id, body.seen)
  if (body.action === 'recitations.discard') {
    await remove(db, { id, stage: 'draft' })
    return reply({ id })
  }
  // The booklet's can only be hidden.
  if (kindOf(id) !== 'own') return invalid('Invalid id')
  await remove(db, { id })
  return reply({ id })
}
