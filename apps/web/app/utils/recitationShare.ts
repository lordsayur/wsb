// specs/recitations/spec.md (Sharing) — a recitation travels inside its own link, after the
// `#`, which a browser never sends to a server.
import { packRecitation } from '@wsb/data/recitation/own'
import type { TextContent } from '@wsb/data/recitation/text'
import { copyText } from '~/utils/clipboard'

export const SHARED_PATH = '/recitations/shared'
/** A chat app cuts a message after about 4,000 letters, so a longer one goes as a file. */
const LINK_MAX = 3500

export const sharedLink = (origin: string, code: string) => `${origin}${SHARED_PATH}#${code}`
/** The code in what someone was sent: a whole message, a link, a file, or the code alone. */
export const codeIn = (text: string) =>
  /\/recitations\/shared#([\w-]+)/.exec(text)?.[1] ?? /^\s*([\w-]{40,})\s*$/.exec(text)?.[1] ?? null

/**
 * To tap, and to copy: a link opens in the browser, which on an iPhone shares nothing with
 * the installed app, so the message says how to paste it there.
 */
export const messageFor = (title: string, link: string, hint: string) => `${title}\n${link}\n\n${hint}`
export const copyRecitation = async (content: TextContent, hint: string) =>
  copyText(messageFor(content.title.ms ?? '', sharedLink(window.location.origin, await packRecitation(content)), hint))

const fileName = (name: string) =>
  `${name.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'wsb'}.txt`

export type Shared = 'shared' | 'copied' | 'saved' | 'closed'

/** Through the phone's share sheet where there is one, else the clipboard or a download. */
export async function shareRecitation(content: TextContent, hint: string): Promise<Shared> {
  const title = content.title.ms ?? ''
  const link = sharedLink(window.location.origin, await packRecitation(content))
  const text = messageFor(title, link, hint)
  const file = link.length > LINK_MAX ? new File([text], fileName(title), { type: 'text/plain' }) : null
  const message: ShareData = file ? { files: [file] } : { title, text }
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
    await copyText(text)
    return 'copied'
  }
  const save = document.createElement('a')
  save.href = URL.createObjectURL(file)
  save.download = file.name
  save.click()
  setTimeout(() => URL.revokeObjectURL(save.href), 10_000)
  return 'saved'
}
