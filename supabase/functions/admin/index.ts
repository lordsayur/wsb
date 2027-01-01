// specs/data/spec.md — admin import and correction surface.
// Google sign-in happens in the web shell; this function trusts only the
// caller's Supabase JWT and re-checks the allowlist server-side. The
// service-role key lives here as a function secret, never in a shell.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { bruneiNow, monthOf, type HijriMonth } from '@wsb/core'
import {
  HIJRI_MONTH_COLUMNS,
  recordSighting,
  toHijriMonthRows,
  toHijriMonths,
  validateSighting,
  withPublishedStarts,
} from '@wsb/data/hijri.ts'
import { MORA_PAGE_URL, fetchMoraItems, normalizeMoraItems } from '@wsb/data/mora.ts'
import { isMonth, validateRecordEdit, type AdminRecord } from '@wsb/data/admin.ts'
import { validateAnnouncement } from '@wsb/data/notifications.ts'
import { findCaller, mosqueAction } from './mosques.ts'
import { menuAction } from './menu.ts'
import { recitationAction } from './recitations.ts'

interface AdminRow {
  prayer_date: string
  prayer: string
  time: string
  hijri_date: string
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: corsHeaders })

function adminClient() {
  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) throw new Error('Missing Supabase secrets')
  return createClient(url, key, { auth: { persistSession: false } })
}

/** The signed-in email, or null when the token is missing/invalid. */
async function callerEmail(req: Request): Promise<string | null> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return null
  const anon = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { auth: { persistSession: false } },
  )
  const { data, error } = await anon.auth.getUser(token)
  return error ? null : (data.user?.email?.toLowerCase() ?? null)
}

async function loadHijriMonths(): Promise<HijriMonth[]> {
  const { data, error } = await adminClient()
    .from('hijri_months')
    .select(HIJRI_MONTH_COLUMNS)
  if (error) throw new Error(error.message)
  return toHijriMonths(data)
}

/** Stores the months and brings every prayer row's Hijri date in line. */
async function saveHijriMonths(months: readonly HijriMonth[]): Promise<number> {
  const { data, error } = await adminClient().rpc('save_hijri_months', {
    months: toHijriMonthRows(months),
  })
  if (error) throw new Error(error.message)
  return data as number
}

async function importMonth(month: string): Promise<number> {
  const normalized = normalizeMoraItems(await fetchMoraItems(month))
  const records = normalized.map((record) => ({
    prayer_date: record.prayerDate,
    prayer: record.prayer,
    time: record.time,
    hijri_date: record.hijriDate,
    source_url: record.sourceUrl,
  }))
  if (records.length === 0) throw new Error(`MORA has not published ${month}`)
  const { error } = await adminClient()
    .from('prayer_times')
    .upsert(records, { onConflict: 'prayer_date,prayer' })
  if (error) throw new Error(error.message)
  // The import wrote MORA's Hijri dates; a recorded sighting still wins.
  await saveHijriMonths(withPublishedStarts(await loadHijriMonths(), normalized))
  return records.length
}

async function listMonth(month: string): Promise<AdminRecord[]> {
  const [year, mon] = month.split('-').map(Number) as [number, number]
  const from = `${month}-01`
  const to = new Date(Date.UTC(year, mon, 1)).toISOString().slice(0, 10)
  const { data, error } = await adminClient()
    .from('prayer_times')
    .select('prayer_date,prayer,time,hijri_date')
    .gte('prayer_date', from)
    .lt('prayer_date', to)
    .order('prayer_date')
    .order('prayer')
  if (error) throw new Error(error.message)
  return ((data ?? []) as AdminRow[]).map((row) => ({
    prayerDate: row.prayer_date,
    prayer: row.prayer as AdminRecord['prayer'],
    time: row.time,
    hijriDate: row.hijri_date,
  }))
}

async function updateRecords(records: readonly AdminRecord[]): Promise<void> {
  const now = new Date().toISOString()
  const { error } = await adminClient()
    .from('prayer_times')
    .upsert(
      records.map((record) => ({
        prayer_date: record.prayerDate,
        prayer: record.prayer,
        time: record.time,
        hijri_date: record.hijriDate,
        source_url: MORA_PAGE_URL,
        updated_at: now,
      })),
      { onConflict: 'prayer_date,prayer' },
    )
  if (error) throw new Error(error.message)
  // The page may have been open since before a sighting; use the current months.
  await saveHijriMonths([])
}

/** specs/notifications/spec.md — publishes one validated announcement. */
async function publishAnnouncement(body: unknown): Promise<unknown> {
  const validated = validateAnnouncement(body)
  if (!validated.ok) return { error: validated.error }
  const { messages, link, expiresAt } = validated.value
  const { data, error } = await adminClient()
    .from('announcements')
    .insert({ messages, link, expires_at: expiresAt })
    .select('id,published_at')
    .single()
  if (error) throw new Error(error.message)
  return { announcement: data }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function deleteAnnouncement(id: unknown): Promise<boolean> {
  if (typeof id !== 'string' || !UUID.test(id)) return false
  const { error } = await adminClient()
    .from('announcements')
    .delete()
    .eq('id', id)
  if (error) throw new Error(error.message)
  return true
}

export default {
  fetch: async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders })
    }
    if (req.method !== 'POST') {
      return json({ error: 'Method not allowed' }, 405)
    }

    const email = await callerEmail(req)
    if (!email) return json({ error: 'Unauthorized' }, 401)

    try {
      const db = adminClient()
      const caller = await findCaller(db, email)
      if (!caller) return json({ error: 'Forbidden' }, 403)

      const body = (await req.json().catch(() => ({}))) as {
        action?: unknown
        month?: unknown
        records?: unknown
        record?: unknown
        messages?: unknown
        link?: unknown
        expiresAt?: unknown
        id?: unknown
        year?: unknown
        seen?: unknown
      }

      if (body.action === 'me') {
        return json({ email, role: caller.role })
      }

      const mosque = await mosqueAction(db, caller, body)
      if (mosque) return json(mosque.body, mosque.status)
      // specs/mosques/spec.md — everything below is for admins only.
      if (caller.role !== 'admin') return json({ error: 'Forbidden' }, 403)

      const recitation = await recitationAction(db, body)
      if (recitation) return json(recitation.body, recitation.status)
      const menu = await menuAction(db, body)
      if (menu) return json(menu.body, menu.status)

      if (body.action === 'import') {
        const target = isMonth(body.month) ? body.month : monthOf(bruneiNow().date)
        return json({ imported: await importMonth(target), month: target })
      }

      if (body.action === 'list') {
        if (!isMonth(body.month)) return json({ error: 'Invalid month' }, 400)
        return json({ records: await listMonth(body.month) })
      }

      if (body.action === 'update') {
        const input = Array.isArray(body.records)
          ? body.records
          : body.record === undefined
            ? []
            : [body.record]
        if (input.length === 0) return json({ error: 'No records' }, 400)
        const validated = input.map(validateRecordEdit)
        const invalid = validated.find((result) => !result.ok)
        if (invalid && !invalid.ok) return json({ error: invalid.error }, 400)
        const records = validated.flatMap((result) =>
          result.ok ? [result.value] : [],
        )
        await updateRecords(records)
        return json({ records })
      }

      if (body.action === 'sighting') {
        const months = await loadHijriMonths()
        const validated = validateSighting(body, months, bruneiNow().date)
        if (!validated.ok) return json({ error: validated.error }, 400)
        const next = recordSighting(months, validated.value)
        const changed = await saveHijriMonths(next)
        return json({ months: toHijriMonthRows(next), changed })
      }

      if (body.action === 'publish') {
        const result = await publishAnnouncement({
          messages: body.messages,
          link: body.link,
          expiresAt: body.expiresAt,
        })
        if (result && typeof result === 'object' && 'error' in result) {
          return json({ error: (result as { error: string }).error }, 400)
        }
        return json(result)
      }

      if (body.action === 'delete') {
        if (!(await deleteAnnouncement(body.id))) {
          return json({ error: 'Invalid id' }, 400)
        }
        return json({ deleted: true })
      }

      return json({ error: 'Unknown action' }, 400)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Import failed'
      return json({ error: message }, 500)
    }
  },
}
