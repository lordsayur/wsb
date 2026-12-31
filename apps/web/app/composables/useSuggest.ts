// specs/mosques/spec.md — sends a suggestion, a request to manage a mosque, or both to
// the `suggest` function.
import { HONEYPOT_FIELD } from '@wsb/data/feedback'

export type SendState = 'idle' | 'busy' | 'sent' | 'failed' | 'full'

export function useSuggest() {
  const { supabaseUrl, supabaseAnonKey } = useRuntimeConfig().public
  const state = ref<SendState>('idle')

  async function send(body: object, trap: string, proofs?: Blob[]) {
    state.value = 'busy'
    const request = JSON.stringify({ ...body, [HONEYPOT_FIELD]: trap })
    const form = new FormData()
    form.set('request', request)
    for (const proof of proofs ?? []) form.append('proof', proof, 'proof')
    try {
      const { ok, status } = await fetch(`${supabaseUrl}/functions/v1/suggest`, {
        method: 'POST',
        headers: {
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${supabaseAnonKey}`,
          // A form names its own type, with the mark between its parts.
          ...(!proofs && { 'Content-Type': 'application/json' }),
        },
        body: proofs ? form : request,
      })
      state.value = ok ? 'sent' : status === 429 ? 'full' : 'failed'
    } catch {
      state.value = 'failed'
    }
  }

  return { state, send }
}
