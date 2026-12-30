import { describe, expect, it, vi } from 'vitest'
import {
  fastingData, liveValues, mergeEntries, stampEntries, type Entries, type FastingLog,
} from '@wsb/core'
import {
  CloudError, deleteCopy, googleDrive, joinCopy, oneDrive, syncCopy, type CloudFile,
  type CloudFolder, type PersonalCopy,
} from './cloud.js'

// specs/personal-data/spec.md — sync through the reader's own cloud.
function memoryFolder() {
  const files = new Map<string, { name: string; text: string }>()
  let next = 0
  let writes = 0
  const folder: CloudFolder = {
    list: async () => [...files].map(([id, { name }]) => ({ id, name })),
    read: async ({ id }) => files.get(id)!.text,
    write: async (name, text, existing) => {
      writes += 1
      files.set(existing?.id ?? `f${++next}`, { name, text })
    },
    remove: async ({ id }) => void files.delete(id),
  }
  return { folder, files, writes: () => writes }
}

const log = (undated: number, days: FastingLog['years'][0]['days'] = {}): FastingLog => ({
  years: [{ year: 1448, undated, days }], repayments: [],
})

function device(name: string) {
  let entries: Entries = {}
  return {
    save: (next: FastingLog, at: number) => {
      entries = stampEntries(entries, fastingData.toValues(next), at)
    },
    log: () => fastingData.fromValues(liveValues(entries)),
    sync: (folder: CloudFolder, copy: string) =>
      syncCopy(folder, {
        device: name,
        copy,
        apps: [fastingData],
        merge: (incoming: PersonalCopy) => {
          entries = mergeEntries(entries, incoming.fasting ?? {})
          return { fasting: entries }
        },
      }),
  }
}
const problem = async (work: Promise<unknown>) =>
  work.then(() => 'none', (error) => (error instanceof CloudError ? error.problem : String(error)))

describe('syncCopy', () => {
  it('brings two devices in step, deletions included', async () => {
    const { folder, writes } = memoryFolder()
    const copy = await joinCopy(folder)
    expect(await joinCopy(folder)).toBe(copy)
    const [a, b] = [device('a'), device('b')]
    a.save(log(1, { '2027-02-10': 'missed' }), 100)
    b.save(log(1, { '2027-02-11': 'missed' }), 90)
    for (const one of [a, b, a]) await one.sync(folder, copy)
    expect(a.log().years[0]!.days).toEqual({ '2027-02-10': 'missed', '2027-02-11': 'missed' })
    expect(b.log()).toEqual(a.log())

    b.save(log(1, { '2027-02-10': 'missed' }), 200)
    for (const one of [b, a, b]) await one.sync(folder, copy)
    expect(a.log().years[0]!.days).toEqual({ '2027-02-10': 'missed' })
    // Nothing changed: nothing is written.
    const before = writes()
    for (const one of [a, b]) await one.sync(folder, copy)
    expect(writes()).toBe(before)
  })

  it('does not bring a deleted copy back until the reader connects again', async () => {
    const { folder, files } = memoryFolder()
    const copy = await joinCopy(folder)
    const [a, b] = [device('a'), device('b')]
    a.save(log(3), 100)
    await a.sync(folder, copy)
    await deleteCopy(folder)
    expect(files.size).toBe(0)
    expect(await problem(b.sync(folder, copy))).toBe('deleted')
    expect(files.size).toBe(0)
    // What another device wrote too late does not come back with the new copy.
    await folder.write('device-late.json', 'x')
    const fresh = await joinCopy(folder)
    expect(fresh).not.toBe(copy)
    expect([...files.values()].map((file) => file.name)).toEqual(['copy.json'])
    expect(await problem(b.sync(folder, copy))).toBe('deleted')
    expect(a.log()).toEqual(log(3))
  })

  it('passes over a damaged file, and stops at one from a newer app', async () => {
    const { folder } = memoryFolder()
    const copy = await joinCopy(folder)
    const a = device('a')
    a.save(log(3), 100)
    await folder.write('device-b.json', '{"kind":"wsb-sync","ver')
    await folder.write('device-c.json', JSON.stringify({ kind: 'wsb-sync', version: 1, data: { fasting: { 'year/1448': { v: 'x', at: 900 }, 'year/1446': { v: 2, at: 5 } } } }))
    await a.sync(folder, copy)
    expect(a.log().years.map((item) => [item.year, item.undated]).sort()).toEqual([[1446, 2], [1448, 3]])
    await folder.write('device-d.json', JSON.stringify({ kind: 'wsb-sync', version: 2, data: {} }))
    expect(await problem(a.sync(folder, copy))).toBe('outdated')
  })
})

describe('adapters', () => {
  const answering = (...answers: (unknown | Response)[]) =>
    vi.fn(async (_url: string, _init?: RequestInit) => {
      const answer = answers.shift()
      return answer instanceof Response ? answer : Response.json(answer ?? {})
    })
  const file: CloudFile = { id: 'x/1', name: 'copy.json' }

  it('reads and writes the hidden folder of Google Drive', async () => {
    const calls = answering({ files: [file], nextPageToken: 'p2' }, { files: [file] })
    expect(await googleDrive('t', calls).list()).toHaveLength(2)
    expect(calls.mock.calls[0]![0]).toContain('spaces=appDataFolder')
    expect(calls.mock.calls[1]![0]).toContain('pageToken=p2')
    const writes = answering()
    await googleDrive('t', writes).write('a.json', '{"é":1}')
    expect(writes.mock.calls[0]![1]!.body).toContain('"parents":["appDataFolder"]')
    await googleDrive('t', writes).write('a.json', '{}', file)
    expect(writes.mock.calls[1]![0]).toContain('/files/x%2F1?uploadType=media')
    expect(new Headers(writes.mock.calls[1]![1]!.headers).get('Authorization')).toBe('Bearer t')
  })

  it('never sends the OneDrive sign-in to the download address', async () => {
    const calls = answering({ '@microsoft.graph.downloadUrl': 'https://cdn.example/x' }, new Response('hi'))
    expect(await oneDrive('t', calls).read(file)).toBe('hi')
    expect(new Headers(calls.mock.calls[1]![1]!.headers).has('Authorization')).toBe(false)
  })

  it('names what went wrong', async () => {
    const list = (response: Response) => problem(googleDrive('t', answering(response)).list())
    expect(await list(new Response('', { status: 401 }))).toBe('reconnect')
    expect(await list(new Response('{"reason":"insufficientPermissions"}', { status: 403 }))).toBe('reconnect')
    expect(await list(new Response('{"reason":"storageQuotaExceeded"}', { status: 403 }))).toBe('full')
    expect(await list(new Response('', { status: 507 }))).toBe('full')
    expect(await list(new Response('', { status: 500 }))).toBe('failed')
    const down = vi.fn(async () => { throw new TypeError('no network') })
    expect(await problem(oneDrive('t', down).list())).toBe('offline')
  })
})
