// specs/personal-data/spec.md — keeps this device and the reader's cloud in step.
// Loaded only on a device that is connected.
import { mergeEntries } from '@wsb/core'
import {
  CloudError,
  deleteCopy,
  joinCopy,
  openFolder,
  syncCopy,
  type CloudFolder,
  type CloudProvider,
} from '@wsb/data/cloud'
import { cloudActivity, readCloud, writeCloud, type CloudState } from './cloudState'
import { PERSONAL_STORES, readEntries, writeEntries } from './personalStore'

/** Kept in memory alone, and only while it lasts. */
let key: { provider: CloudProvider; token: string; until: number } | null = null

async function folderOf(provider: CloudProvider) {
  if (!key || key.provider !== provider || Date.now() > key.until) {
    let response: Response
    try {
      response = await fetch('/api/cloud/token', {
        method: 'POST',
        signal: AbortSignal.timeout(20_000),
      })
    } catch {
      throw new CloudError('offline')
    }
    if (response.status === 401) throw new CloudError('reconnect')
    if (!response.ok) throw new CloudError('failed')
    const answer = await response.json()
    if (answer.provider !== provider) throw new CloudError('reconnect')
    // A minute early, so that it does not run out on the way.
    key = { provider, token: answer.token, until: Date.now() + (answer.expiresIn - 60) * 1000 }
  }
  return openFolder(provider, key.token)
}

/** Merges what came in with what the device holds at that moment. */
function mergeIn(incoming: Record<string, ReturnType<typeof readEntries>>) {
  return Object.fromEntries(
    PERSONAL_STORES.map((store) => {
      const { id } = store.data
      const held = readEntries(store)
      const merged = mergeEntries(held, incoming[id] ?? {})
      const changed = Object.keys(merged).some((name) => merged[name] !== held[name])
      if (changed && !writeEntries(id, merged, 'sync')) throw new CloudError('failed')
      return [id, merged]
    }),
  )
}

const samePlace = (a: CloudState | null, b: CloudState) =>
  a?.device === b.device && a.provider === b.provider

/** One tab at a time, and never a sync while the online copy is being deleted. */
async function inTurn<T>(run: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request('wsb-cloud', run) : run()
}

/** A key can be turned down early; only when a new one is too has the sign-in ended. */
async function withFolder<T>(
  provider: CloudProvider,
  use: (folder: CloudFolder) => Promise<T>,
): Promise<T> {
  const held = key
  const folder = await folderOf(provider)
  try {
    return await use(folder)
  } catch (error) {
    const refused = error instanceof CloudError && error.problem === 'reconnect'
    if (refused) key = null
    if (!refused || !held) throw error
    return use(await folderOf(provider))
  }
}

/**
 * Syncs once. A connection that ended is left alone. A `quiet` one only looks for
 * changes from elsewhere, so the reader is not told each time.
 */
export async function syncNow({ quiet = false } = {}): Promise<void> {
  if (quiet) return syncOnce()
  cloudActivity.value = 'syncing'
  try {
    await syncOnce()
  } finally {
    // An edit made meanwhile is waiting for the next one.
    if (cloudActivity.value === 'syncing') cloudActivity.value = 'idle'
  }
}

async function syncOnce(): Promise<void> {
  await inTurn(async () => {
    const state = readCloud()
    // These two wait for the reader.
    if (!state || state.problem === 'deleted' || state.problem === 'reconnect') return
    let next = state
    try {
      await withFolder(state.provider, async (folder) => {
        const copy = state.copy ?? (await joinCopy(folder))
        next = { ...state, copy }
        if (!samePlace(readCloud(), state)) return
        await syncCopy(folder, {
          device: state.device,
          copy,
          apps: PERSONAL_STORES.map((store) => store.data),
          merge: mergeIn,
        })
      })
      next = { ...next, synced: new Date().toISOString(), problem: null }
    } catch (error) {
      const problem = error instanceof CloudError ? error.problem : 'failed'
      next = { ...next, problem }
    }
    // The reader may have disconnected meanwhile.
    if (samePlace(readCloud(), state)) writeCloud(next)
  })
}

/** Forgets the sign-in; the data on the device stays. */
export async function disconnect(): Promise<void> {
  writeCloud(null)
  key = null
  // Offline the cookie stays behind, unused, until the next connection.
  await fetch('/api/cloud/disconnect', { method: 'POST' }).catch(() => undefined)
}

/** Deletes the online copy, then disconnects. False when it could not be deleted. */
export async function deleteOnline(): Promise<boolean> {
  return inTurn(async () => {
    const state = readCloud()
    if (!state) return true
    try {
      await withFolder(state.provider, deleteCopy)
    } catch {
      return false
    }
    await disconnect()
    return true
  })
}
