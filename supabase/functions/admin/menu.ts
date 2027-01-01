// specs/web/spec.md (Admin menu) — shows or hides a mini app. Admins only: the caller's
// role is checked before this is reached.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { isMiniAppId, toHiddenApps } from '@wsb/data/menu.ts'
import type { Reply } from './mosques.ts'

const TABLE = 'hidden_apps'

/** Null for an action that is not about the menu. Each answers with what is hidden now. */
export async function menuAction(
  db: SupabaseClient,
  body: Record<string, unknown>,
): Promise<Reply | null> {
  if (body.action === 'menu.set') {
    const { id, shown } = body
    if (!isMiniAppId(id) || typeof shown !== 'boolean') {
      return { status: 400, body: { error: 'Invalid app' } }
    }
    const { error } = shown
      ? await db.from(TABLE).delete().eq('id', id)
      : await db.from(TABLE).upsert({ id })
    if (error) throw new Error(error.message)
  } else if (body.action !== 'menu.list') return null

  const { data, error } = await db.from(TABLE).select('id')
  if (error) throw new Error(error.message)
  return { status: 200, body: { hidden: toHiddenApps(data) } }
}
