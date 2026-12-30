import { describe, expect, it } from 'vitest'
import { syncStatus, type CloudState } from './cloudState'

// specs/personal-data/spec.md — what the reader is told about sync.
const cloud: CloudState = {
  provider: 'google', copy: 'c', device: 'device-1', synced: '2026-12-30T00:00:00Z', problem: null,
}

describe('syncStatus', () => {
  it('says nothing without a cloud', () => {
    expect(syncStatus(null, 'waiting', true)).toBeNull()
  })
  it('is syncing from the edit until it is sent, and until the first sync', () => {
    expect(syncStatus(cloud, 'waiting', true)).toBe('syncing')
    expect(syncStatus(cloud, 'syncing', true)).toBe('syncing')
    expect(syncStatus({ ...cloud, synced: null }, 'idle', true)).toBe('syncing')
    expect(syncStatus(cloud, 'idle', true)).toBe('synced')
  })
  it('puts what the reader must do first', () => {
    expect(syncStatus({ ...cloud, problem: 'reconnect' }, 'waiting', false)).toBe('problem')
    expect(syncStatus({ ...cloud, problem: 'deleted' }, 'syncing', true)).toBe('problem')
  })
  it('is offline without a connection, whatever waits', () => {
    expect(syncStatus(cloud, 'waiting', false)).toBe('offline')
    expect(syncStatus({ ...cloud, problem: 'offline' }, 'idle', true)).toBe('offline')
  })
  it('shows a new try after a failure', () => {
    expect(syncStatus({ ...cloud, problem: 'full' }, 'idle', true)).toBe('problem')
    expect(syncStatus({ ...cloud, problem: 'full' }, 'syncing', true)).toBe('syncing')
  })
})
