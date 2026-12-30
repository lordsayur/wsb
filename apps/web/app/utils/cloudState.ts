// specs/personal-data/spec.md — what this device remembers about its cloud. No
// sign-in is kept here; that is in a cookie the page cannot read.
import { ref } from 'vue'
import { isCloudProvider, type CloudProblem, type CloudProvider } from '@wsb/data/cloud'

export interface CloudState {
  provider: CloudProvider
  /** The online copy joined; null until the first sync after connecting. */
  copy: string | null
  device: string
  /** ISO instant of the last sync that went through. */
  synced: string | null
  problem: CloudProblem | null
}

export const CLOUD_KEY = 'wsb.cloud.v1'
/** Told to the page that shows it; other tabs hear the storage event. */
export const CLOUD_EVENT = 'wsb:cloud'

export function readCloud(): CloudState | null {
  try {
    const value = JSON.parse(localStorage.getItem(CLOUD_KEY) ?? 'null')
    if (!isCloudProvider(value?.provider) || !/^[\w-]{8,64}$/.test(value.device)) return null
    return {
      provider: value.provider,
      copy: typeof value.copy === 'string' ? value.copy : null,
      device: value.device,
      synced: typeof value.synced === 'string' ? value.synced : null,
      problem: value.problem ?? null,
    }
  } catch {
    return null
  }
}

export function writeCloud(state: CloudState | null) {
  try {
    if (state) localStorage.setItem(CLOUD_KEY, JSON.stringify(state))
    else localStorage.removeItem(CLOUD_KEY)
  } catch {
    // Without storage there is nothing to keep in step either.
  }
  globalThis.dispatchEvent?.(new CustomEvent(CLOUD_EVENT))
}

/** In this tab, now. `waiting`: an edit goes out in a moment. */
export const cloudActivity = ref<'idle' | 'waiting' | 'syncing'>('idle')

export type SyncStatus = 'syncing' | 'synced' | 'offline' | 'problem'

/** What to tell the reader; null without a cloud. */
export function syncStatus(
  cloud: CloudState | null,
  activity: 'idle' | 'waiting' | 'syncing',
  online: boolean,
): SyncStatus | null {
  if (!cloud) return null
  // Only the reader can solve these two.
  if (cloud.problem === 'reconnect' || cloud.problem === 'deleted') return 'problem'
  if (!online) return 'offline'
  if (activity !== 'idle') return 'syncing'
  if (cloud.problem) return cloud.problem === 'offline' ? 'offline' : 'problem'
  return cloud.synced ? 'synced' : 'syncing'
}

/** A new sign-in: it joins the online copy there is, or starts one. */
export function startCloud(provider: CloudProvider) {
  const before = readCloud()
  const same = before?.provider === provider
  // An old link opened again: nothing was waiting for a sign-in.
  if (same && before.problem !== 'reconnect' && before.problem !== 'deleted') return
  // Signing in again goes on with this device's own file.
  const device = same ? before.device : crypto.randomUUID()
  writeCloud({ provider, copy: null, device, synced: null, problem: null })
}
