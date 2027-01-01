// specs/recitations/spec.md (Sharing) — a recitation travels inside its own link, after the
// `#`, which a browser never sends to a server.
import { packRecitation } from '@wsb/data/recitation/own'
import type { TextContent } from '@wsb/data/recitation/text'
import { copyText } from '~/utils/clipboard'

export const SHARED_PATH = '/recitations/shared'
/** A chat app cuts a message after about 4,000 letters, so a longer one goes as a file. */
const LINK_MAX = 3500

export const sharedLink = (origin: string, code: string) => `${origin}${SHARED_PATH}#${code}`
/** The code in what someone was sent: a link, or a file with one in it. */
export const codeIn = (text: string) => /#([\w-]+)/.exec(text)?.[1] ?? null

const fileName = (name: string) =>
  `${name.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'wsb'}.txt`

export type Shared = 'shared' | 'copied' | 'saved' | 'closed'

/** Through the phone's share sheet where there is one, else the clipboard or a download. */
export async function shareRecitation(content: TextContent): Promise<Shared> {
  const title = content.title.ms ?? ''
  const link = sharedLink(window.location.origin, await packRecitation(content))
  const file = link.length > LINK_MAX ? new File([link], fileName(title), { type: 'text/plain' }) : null
  const message: ShareData = file ? { files: [file] } : { title, url: link }
  if (navigator.canShare?.(message)) {
    try {
      await navigator.share(message)
      return 'shared'
    } catch (error) {
      // Closing the share sheet is a choice, not a failure.
      if ((error as Error).name === 'AbortError') return 'closed'
    }
  }
  if (!file) {
    await copyText(link)
    return 'copied'
  }
  const save = document.createElement('a')
  save.href = URL.createObjectURL(file)
  save.download = file.name
  save.click()
  setTimeout(() => URL.revokeObjectURL(save.href), 10_000)
  return 'saved'
}
