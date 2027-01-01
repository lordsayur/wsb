// specs/yasin-tahlil/spec.md (Editing) — glue for `/admin/recitations`. The `admin`
// function decides and validates; this only asks and reflects the answer.
import { useI18n } from 'vue-i18n'
import { QURAN_INDEX } from '@wsb/data/quran/index'
import { RECITATION_TEXTS } from '@wsb/data/recitation'
import { DOA_TEXTS } from '@wsb/data/recitation/doa'
import { kindOf, toTexts, type TextContent, type TextKind } from '@wsb/data/recitation/text'
import { callAdmin, useAdminAuth } from '~/composables/useAdminAuth'
import { supabaseClient } from '~/utils/supabase'

interface Row {
  id: string
  stage: 'draft' | 'published'
  content: unknown
  updated_at: string
}

export interface AdminText {
  id: string
  kind: TextKind
  /** The booklet's own text; null for an admin's doa. */
  booklet: TextContent | null
  draft: TextContent | null
  published: TextContent | null
  /** The time of the newest row, which the function compares before it writes. */
  seen: string | null
}

const BOOKLET = [...RECITATION_TEXTS, ...DOA_TEXTS].map(({ id, blocks }) => ({
  id: id as string,
  content: { title: {}, hidden: false, blocks } satisfies TextContent,
}))

export function useAdminTexts() {
  const { t } = useI18n()
  const client = supabaseClient()
  const auth = useAdminAuth()
  const rows = ref<Row[] | null>(null)
  const busy = ref(false)
  const message = ref('')
  const failed = ref(false)

  function report(text: string, ok: boolean) {
    message.value = text
    failed.value = !ok
  }

  async function ask(action: string, extra: Record<string, unknown> = {}) {
    if (!client) throw new Error('admin.failed')
    const result = await callAdmin(client, { action: `recitations.${action}`, ...extra })
    if (result.error) {
      const known = { changed: 'admin.texts.changed', unauthorized: 'admin.unauthorized' }
      throw new Error(known[result.error as keyof typeof known] ?? 'admin.failed')
    }
    return result as Record<string, unknown>
  }
  async function read() {
    rows.value = (await ask('list')).texts as Row[]
  }
  const fail = (error: unknown) => {
    const key = error instanceof Error && error.message.startsWith('admin.') ? error.message : 'admin.failed'
    report(t(key), false)
  }

  async function load() {
    try {
      await read()
    } catch (error) {
      fail(error)
    }
  }

  /** Runs one change and reads everything again; null when it failed. */
  async function change(work: () => Promise<string>, done: string): Promise<string | null> {
    busy.value = true
    report('', true)
    try {
      const id = await work()
      await read()
      report(t(done), true)
      return id
    } catch (error) {
      fail(error)
      return null
    } finally {
      busy.value = false
    }
  }

  const texts = computed<AdminText[]>(() => {
    const all = rows.value ?? []
    const at = (id: string, stage: Row['stage']) => all.find((row) => row.id === id && row.stage === stage)
    const read = (row?: Row) => toTexts([row], QURAN_INDEX)[0]?.content ?? null
    const own = [...new Set(all.map(({ id }) => id))].filter((id) => kindOf(id) === 'own')
    return [...BOOKLET, ...own.map((id) => ({ id, content: null }))].map(({ id, content }) => {
      const [draft, published] = [at(id, 'draft'), at(id, 'published')]
      return {
        id,
        kind: kindOf(id),
        booklet: content,
        draft: read(draft),
        published: read(published),
        seen: (draft ?? published)?.updated_at ?? null,
      }
    })
  })
  const seenOf = (id: string | null) => texts.value.find((text) => text.id === id)?.seen ?? null

  return {
    ...auth,
    loaded: computed(() => rows.value !== null),
    texts,
    busy,
    message,
    failed,
    load,
    clearMessage: () => report('', true),
    /** A null id makes a new doa. Each answers with the id, or null when it failed. */
    save: (id: string | null, content: TextContent) =>
      change(async () => (await ask('save', { id, seen: seenOf(id), content })).id as string, 'admin.texts.saved'),
    /** The draft as it was last read, and no later one. */
    publish: (id: string) =>
      change(async () => (await ask('publish', { id, seen: seenOf(id) })).id as string, 'admin.texts.published'),
    discard: (id: string) => change(async () => (await ask('discard', { id })).id as string, 'admin.texts.discarded'),
    remove: (id: string) => change(async () => (await ask('delete', { id })).id as string, 'admin.texts.deleted'),
  }
}
