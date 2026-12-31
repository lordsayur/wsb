// specs/mosques/spec.md — a reader suggests a mosque that is missing, asks to manage one, or
// both at once. Open to anyone, so all it can do is add what only the main admins see.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { HONEYPOT_FIELD } from '@wsb/data/feedback.ts'
import {
  PROOF_BUCKET,
  PROOF_BYTES_MAX,
  PROOF_TYPES,
  proofType,
  validateApplicant,
  validateEditorRequest,
  validateProofs,
  validateSuggestion,
  type Applicant,
  type ProofType,
} from '@wsb/data/mosques.ts'

// ponytail: one count for everyone, so a flood shuts the form for the hour it
// lasts; limit by sender when that happens.
const PER_HOUR = 30
const WAITING = 200
/** Fewer, as each may bring 5 MB. */
const REQUESTS_WAITING = 50
const BODY_MAX = 10_000

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: corsHeaders })

/** Null when it is longer than `max`. The rest is read but not kept: the host answers 503 for
    a request that is left half read. */
async function readBody(req: Request, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const parts: Uint8Array[] = []
  let size = 0
  for await (const part of req.body ?? []) {
    size += part.length
    if (size <= max) parts.push(part)
  }
  if (size > max) return null
  const all = new Uint8Array(size)
  let at = 0
  for (const part of parts) {
    all.set(part, at)
    at += part.length
  }
  return all
}

/** A suggestion alone is JSON; with a request to manage a mosque it is a form, for the files. */
async function parse(type: string, raw: Uint8Array<ArrayBuffer>) {
  if (!type.startsWith('multipart/form-data')) {
    return { body: Object(JSON.parse(new TextDecoder().decode(raw))), files: [] as File[] }
  }
  const form = await new Response(raw, { headers: { 'Content-Type': type } }).formData()
  return {
    body: Object(JSON.parse(String(form.get('request')))),
    files: form.getAll('proof').filter((item) => item instanceof File),
  }
}

/** All of it or nothing: files without their request would be kept for nobody. */
async function addRequest(
  db: SupabaseClient,
  request: Applicant,
  about: { mosque_id: string } | { suggestion_id: string },
  proofs: { bytes: Uint8Array<ArrayBuffer>; type: ProofType | null }[],
) {
  const bucket = db.storage.from(PROOF_BUCKET)
  const paths = proofs.map(
    ({ type }) => `${Object.values(about)[0]}/${crypto.randomUUID()}.${PROOF_TYPES[type!]}`,
  )
  const stored = await Promise.all(
    proofs.map(({ bytes, type }, index) => bucket.upload(paths[index]!, bytes, { contentType: type! })),
  )
  const error =
    stored.find((result) => result.error)?.error ??
    (await db.from('mosque_editor_requests').insert({ ...request, ...about, proof_paths: paths })).error
  if (!error) return
  await bucket.remove(paths)
  throw new Error(error.message)
}

export default {
  fetch: async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

    const type = req.headers.get('Content-Type') ?? ''
    const withFiles = type.startsWith('multipart/form-data')
    const raw = await readBody(req, withFiles ? PROOF_BYTES_MAX + BODY_MAX : BODY_MAX)
    if (!raw) return json({ error: 'Too long' }, 413)
    let body: Record<string, unknown>
    let files: File[]
    try {
      ;({ body, files } = await parse(type, raw))
    } catch {
      return json({ error: 'Invalid request' }, 400)
    }
    // Only a bot fills it; answer as if it worked, but write nothing.
    if (body[HONEYPOT_FIELD]) return json({ sent: true })
    const asks = 'mosque_id' in body
    const suggestion = asks ? null : validateSuggestion(body)
    const listed = asks ? validateEditorRequest(body) : null
    // With a suggestion, whoever sends it may ask to manage it.
    const request = listed ?? (body.editor === undefined ? null : validateApplicant(body.editor))
    for (const checked of [suggestion, request]) {
      if (checked && !checked.ok) return json({ error: checked.error }, 400)
    }
    const proofs = await Promise.all(
      files.map(async (file) => {
        const bytes = new Uint8Array(await file.arrayBuffer())
        return { bytes, type: proofType(bytes) }
      }),
    )
    if (request) {
      const allowed = validateProofs(proofs.map(({ bytes }) => bytes.length))
      if (!allowed.ok) return json({ error: allowed.error }, 400)
      if (proofs.some((proof) => !proof.type)) return json({ error: 'Invalid proof' }, 400)
    }

    try {
      const db = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
        { auth: { persistSession: false } },
      )
      const count = async (table: string, since?: string) => {
        const rows = db.from(table).select('id', { count: 'exact', head: true })
        const result = await (since ? rows.gte('created_at', since) : rows)
        if (result.error || result.count === null) throw new Error('count failed')
        return result.count
      }
      const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
      const full = async (table: string, most: number) => {
        const [recent, waiting] = await Promise.all([count(table, hourAgo), count(table)])
        return recent >= PER_HOUR || waiting >= most
      }
      const limits = await Promise.all([
        suggestion && full('mosque_suggestions', WAITING),
        request && full('mosque_editor_requests', REQUESTS_WAITING),
      ])
      if (limits.some(Boolean)) return json({ error: 'Too many' }, 429)
      if (listed?.ok) {
        const { mosque_id, ...applicant } = listed.value
        const { data, error } = await db
          .from('mosques')
          .select('id')
          .eq('id', mosque_id)
          .eq('hidden', false)
          .maybeSingle()
        if (error) throw new Error(error.message)
        if (!data) return json({ error: 'Invalid mosque' }, 400)
        await addRequest(db, applicant, { mosque_id }, proofs)
      } else if (suggestion?.ok) {
        const suggestions = db.from('mosque_suggestions')
        const { data, error } = await suggestions.insert(suggestion.value).select('id').single()
        if (error) throw new Error(error.message)
        if (request?.ok) {
          try {
            await addRequest(db, request.value, { suggestion_id: data.id }, proofs)
          } catch (cause) {
            // They are told it failed and send it again, so it is not to be here twice.
            await suggestions.delete().eq('id', data.id)
            throw cause
          }
        }
      }
      return json({ sent: true })
    } catch (cause) {
      console.error('suggest:', cause)
      return json({ error: 'Not saved' }, 500)
    }
  },
}
