// specs/mosques/spec.md — a reader suggests a mosque that is missing. Open to
// anyone, so all it can do is add one row that only the main admins see.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { HONEYPOT_FIELD } from '@wsb/data/feedback.ts'
import { validateSuggestion } from '@wsb/data/mosques.ts'

// ponytail: one count for everyone, so a flood shuts the form for the hour it
// lasts; limit by sender when that happens.
const PER_HOUR = 30
const WAITING = 200
const BODY_MAX = 10_000

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: corsHeaders })

export default {
  fetch: async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

    const raw = await req.text()
    if (raw.length > BODY_MAX) return json({ error: 'Too long' }, 413)
    let body: Record<string, unknown>
    try {
      body = Object(JSON.parse(raw))
    } catch {
      return json({ error: 'Invalid request' }, 400)
    }
    // Only a bot fills it; answer as if it worked, but write nothing.
    if (body[HONEYPOT_FIELD]) return json({ sent: true })
    const checked = validateSuggestion(body)
    if (!checked.ok) return json({ error: checked.error }, 400)

    try {
      const db = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
        { auth: { persistSession: false } },
      )
      const count = async (since?: string) => {
        const rows = db.from('mosque_suggestions').select('id', { count: 'exact', head: true })
        const result = await (since ? rows.gte('created_at', since) : rows)
        if (result.error || result.count === null) throw new Error('count failed')
        return result.count
      }
      const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
      const [recent, waiting] = await Promise.all([count(hourAgo), count()])
      if (recent >= PER_HOUR || waiting >= WAITING) return json({ error: 'Too many' }, 429)
      const { error } = await db.from('mosque_suggestions').insert(checked.value)
      if (error) throw new Error(error.message)
      return json({ sent: true })
    } catch (cause) {
      console.error('suggest:', cause)
      return json({ error: 'Not saved' }, 500)
    }
  },
}
