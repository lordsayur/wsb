// specs/personal-data/spec.md — personal data in the reader's own cloud. One
// port, a folder of small files, with an adapter each for Google Drive and
// OneDrive. Everything here runs in the browser and talks to the cloud directly.
import { cleanEntries, mergeEntries, parseEntries, type Entries, type PersonalData } from '@wsb/core'

export const CLOUD_PROVIDERS = ['google', 'microsoft'] as const
export type CloudProvider = (typeof CLOUD_PROVIDERS)[number]
export const isCloudProvider = (value: unknown): value is CloudProvider =>
  CLOUD_PROVIDERS.includes(value as CloudProvider)

export interface CloudFile {
  id: string
  name: string
}

/** The app's own folder in the reader's cloud. */
export interface CloudFolder {
  list: () => Promise<CloudFile[]>
  read: (file: CloudFile) => Promise<string>
  /** Creates the file, or replaces the one given. */
  write: (name: string, text: string, existing?: CloudFile) => Promise<void>
  remove: (file: CloudFile) => Promise<void>
}

/**
 * `reconnect`: the sign-in no longer holds. `full`: no room left. `deleted`: the
 * online copy this device joined is gone. `outdated`: a newer app wrote it.
 * `offline`: nothing answered. `failed`: anything else.
 */
export type CloudProblem = 'reconnect' | 'full' | 'deleted' | 'outdated' | 'offline' | 'failed'

export class CloudError extends Error {
  constructor(readonly problem: CloudProblem) {
    super(problem)
  }
}

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>

async function request(
  fetchImpl: Fetch,
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  let response: Response
  try {
    response = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(20_000) })
  } catch {
    throw new CloudError('offline')
  }
  if (response.ok) return response
  const detail = await response.text().catch(() => '')
  if (response.status === 401 || /insufficientPermissions|accessDenied/i.test(detail)) {
    throw new CloudError('reconnect')
  }
  if (response.status === 507 || /storageQuotaExceeded|quotaLimitReached/i.test(detail)) {
    throw new CloudError('full')
  }
  throw new CloudError('failed')
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` })

/** The hidden app folder of Google Drive. */
export function googleDrive(token: string, fetchImpl: Fetch = fetch): CloudFolder {
  const files = 'https://www.googleapis.com/drive/v3/files'
  const upload = 'https://www.googleapis.com/upload/drive/v3/files'
  const send = (url: string, init: RequestInit = {}) =>
    request(fetchImpl, url, { ...init, headers: { ...bearer(token), ...init.headers } })
  return {
    async list() {
      const found: CloudFile[] = []
      let page = ''
      do {
        const query = new URLSearchParams({
          spaces: 'appDataFolder',
          fields: 'nextPageToken,files(id,name)',
          pageSize: '1000',
          ...(page ? { pageToken: page } : {}),
        })
        const answer = await (await send(`${files}?${query}`)).json()
        found.push(...((answer.files ?? []) as CloudFile[]))
        page = answer.nextPageToken ?? ''
      } while (page)
      return found
    },
    async read({ id }) {
      return (await send(`${files}/${encodeURIComponent(id)}?alt=media`)).text()
    },
    async write(name, text, existing) {
      if (existing) {
        await send(`${upload}/${encodeURIComponent(existing.id)}?uploadType=media`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: text,
        })
        return
      }
      const edge = `wsb-${crypto.randomUUID()}`
      const part = (body: string) =>
        `--${edge}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${body}\r\n`
      await send(`${upload}?uploadType=multipart`, {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${edge}` },
        body: `${part(JSON.stringify({ name, parents: ['appDataFolder'] }))}${part(text)}--${edge}--`,
      })
    },
    async remove({ id }) {
      await send(`${files}/${encodeURIComponent(id)}`, { method: 'DELETE' })
    },
  }
}

/** The app's folder under Apps in a personal OneDrive. */
export function oneDrive(token: string, fetchImpl: Fetch = fetch): CloudFolder {
  const drive = 'https://graph.microsoft.com/v1.0/me/drive'
  const send = (url: string, init: RequestInit = {}) =>
    request(fetchImpl, url, { ...init, headers: { ...bearer(token), ...init.headers } })
  return {
    async list() {
      const found: CloudFile[] = []
      let next = `${drive}/special/approot/children?$select=id,name&$top=200`
      while (next) {
        const answer = await (await send(next)).json()
        found.push(...((answer.value ?? []) as CloudFile[]).map(({ id, name }) => ({ id, name })))
        next = answer['@odata.nextLink'] ?? ''
      }
      return found
    },
    async read({ id }) {
      // The contents sit at a short-lived address that takes no sign-in header.
      const item = await (await send(`${drive}/items/${encodeURIComponent(id)}`)).json()
      const url = item['@microsoft.graph.downloadUrl']
      if (typeof url !== 'string') throw new CloudError('failed')
      return (await request(fetchImpl, url)).text()
    },
    async write(name, text) {
      await send(`${drive}/special/approot:/${encodeURIComponent(name)}:/content`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: text,
      })
    },
    async remove({ id }) {
      await send(`${drive}/items/${encodeURIComponent(id)}`, { method: 'DELETE' })
    },
  }
}

export const openFolder = (provider: CloudProvider, token: string, fetchImpl?: Fetch) =>
  (provider === 'google' ? googleDrive : oneDrive)(token, fetchImpl)

// --- Sync ---

const FILE_KIND = 'wsb-sync'
const FILE_VERSION = 1
/** Names the online copy; without it there is none to join. */
const COPY_FILE = 'copy.json'
const DEVICE_FILE = /^device-[\w-]+\.json$/
const deviceFile = (device: string) => `device-${device}.json`

export type PersonalCopy = Record<string, Entries>

/** The same text for the same entries, whatever order they came in. */
function fileText(data: PersonalCopy): string {
  const sorted = <T>(record: Record<string, T>) =>
    Object.entries(record).sort(([a], [b]) => (a < b ? -1 : 1))
  return JSON.stringify({
    kind: FILE_KIND,
    version: FILE_VERSION,
    data: Object.fromEntries(
      sorted(data).map(([id, entries]) => [id, Object.fromEntries(sorted(entries))]),
    ),
  })
}

/** Null for a damaged file: its device writes it again. */
function parseFile(text: string): Record<string, unknown> | null {
  let value: Record<string, unknown> | null
  try {
    value = JSON.parse(text)
  } catch {
    return null
  }
  if (value?.kind !== FILE_KIND) return null
  if (typeof value.version === 'number' && value.version > FILE_VERSION) {
    throw new CloudError('outdated')
  }
  return typeof value.data === 'object' ? (value.data as Record<string, unknown> | null) : null
}

async function copyIds(folder: CloudFolder, files: CloudFile[]): Promise<string[]> {
  const texts = await Promise.all(
    files.filter((file) => file.name === COPY_FILE).map((file) => folder.read(file)),
  )
  return texts
    .flatMap((text) => {
      try {
        const id = JSON.parse(text)?.copy
        return typeof id === 'string' && id ? [id] : []
      } catch {
        return []
      }
    })
    .sort()
}

/** Joins the online copy there is, or starts one. Only on the reader's own request. */
export async function joinCopy(folder: CloudFolder): Promise<string> {
  const files = await folder.list()
  const [found] = await copyIds(folder, files)
  if (found) return found
  // Left over from a copy that was deleted; it must not come back with the new one.
  for (const file of files) await folder.remove(file)
  await folder.write(COPY_FILE, JSON.stringify({ copy: crypto.randomUUID() }))
  // Another device may have started one at the same moment: all take the same.
  const [copy] = await copyIds(folder, await folder.list())
  if (!copy) throw new CloudError('failed')
  return copy
}

/**
 * Brings this device and the online copy in step. Each device writes only its own
 * file and reads them all, so two can never overwrite each other.
 * ponytail: files of devices no longer used stay; sweep them if folders grow.
 */
export async function syncCopy(
  folder: CloudFolder,
  options: {
    device: string
    /** The copy this device joined. */
    copy: string
    apps: readonly PersonalData<unknown>[]
    /** Merges what came in with what the device holds now, and gives the result. */
    merge: (incoming: PersonalCopy) => PersonalCopy
  },
): Promise<void> {
  const files = await folder.list()
  if (!(await copyIds(folder, files)).includes(options.copy)) throw new CloudError('deleted')

  const own = files.find((file) => file.name === deviceFile(options.device))
  const contents = await Promise.all(
    files
      .filter((file) => DEVICE_FILE.test(file.name))
      .map(async (file) => ({ file, text: await folder.read(file) })),
  )
  const parsed = contents
    .map(({ text }) => parseFile(text))
    .filter((data): data is Record<string, unknown> => data !== null)
  const incoming = Object.fromEntries(
    options.apps.map((app) => [
      app.id,
      parsed
        .map((data) => cleanEntries(app, parseEntries(data[app.id])))
        .reduce(mergeEntries, {} as Entries),
    ]),
  )
  const text = fileText(options.merge(incoming))
  if (contents.find(({ file }) => file === own)?.text !== text) {
    await folder.write(deviceFile(options.device), text, own)
  }
}

/** Deletes the online copy. Its name goes first, so no device adds to it again. */
export async function deleteCopy(folder: CloudFolder): Promise<void> {
  const files = await folder.list()
  const named = files.filter((file) => file.name === COPY_FILE)
  for (const file of [...named, ...files.filter((item) => !named.includes(item))]) {
    await folder.remove(file)
  }
}
