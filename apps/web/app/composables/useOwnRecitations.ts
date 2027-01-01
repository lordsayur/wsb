// specs/recitations/spec.md — the reader's own recitations on this device, and in their
// cloud when one is connected.
import { newRecitationId, type OwnRecitation } from '@wsb/data/recitation/own'
import type { TextContent } from '@wsb/data/recitation/text'
import { usePersonalData } from '~/composables/usePersonalData'
import { recitationStore } from '~/utils/personalStore'

export function useOwnRecitations() {
  const { data: all, ready, saveFailed, save } = usePersonalData(recitationStore)
  const find = (id: string): OwnRecitation | undefined => all.value.find((item) => item.id === id)

  /** Without an id it is a new one. Answers with the id, or null when the device would not keep it. */
  function keep(id: string | null, content: TextContent): string | null {
    const kept = id ?? newRecitationId(Date.now())
    save([{ id: kept, content }, ...all.value.filter((item) => item.id !== kept)])
    return saveFailed.value ? null : kept
  }
  function remove(id: string) {
    save(all.value.filter((item) => item.id !== id))
  }
  return { all, ready, saveFailed, find, keep, remove }
}
