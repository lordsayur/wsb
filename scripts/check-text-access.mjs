#!/usr/bin/env node
// specs/yasin-tahlil/spec.md (Editing) and specs/web/spec.md (Admin menu) — who may read and
// write the texts and the list of hidden mini apps, against a LOCAL
// Supabase with the migrations loaded and the `admin` function served. It makes accounts
// and rows, so it refuses any other host.
//   API_URL=http://127.0.0.1:54321 ANON_KEY=… SERVICE_ROLE_KEY=… \
//   [ADMIN_URL=http://127.0.0.1:54321/functions/v1/admin] node scripts/check-text-access.mjs
import assert from 'node:assert/strict'

const { API_URL, ANON_KEY, SERVICE_ROLE_KEY } = process.env
const ADMIN_URL = process.env.ADMIN_URL ?? `${API_URL}/functions/v1/admin`
for (const url of [API_URL, ADMIN_URL]) {
  if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url ?? '')) throw new Error('Local Supabase only')
}

async function call(path, { key = ANON_KEY, token = key, method = 'POST', body } = {}) {
  const response = await fetch(path.startsWith('http') ? path : `${API_URL}/${path}`, {
    method,
    headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: body && JSON.stringify(body),
  })
  const text = await response.text()
  try {
    return { status: response.status, data: JSON.parse(text) }
  } catch {
    return { status: response.status, data: text }
  }
}
const root = { key: SERVICE_ROLE_KEY }
const stamp = Date.now()
async function account(name) {
  const login = { email: `${name}-${stamp}@example.com`, password: 'local-check-only' }
  await call('auth/v1/admin/users', { ...root, body: { ...login, email_confirm: true } })
  const { data } = await call('auth/v1/token?grant_type=password', { body: login })
  assert.ok(data.access_token, `sign in ${name}`)
  const token = data.access_token
  return { email: login.email, token, act: (action, more) => call(ADMIN_URL, { token, body: { action: `recitations.${action}`, ...more } }) }
}
const [admin, editor, stranger] = await Promise.all(['admin', 'editor', 'stranger'].map(account))
await call('rest/v1/admin_allowlist', { ...root, body: { email: admin.email } })
const { data: [mosque] } = await call('rest/v1/mosques', { ...root, body: { slug: `m-${stamp}`, name: 'M', kind: 'surau', district: 'belait', hidden: true } })
await call('rest/v1/mosque_editors', { ...root, body: { email: editor.email, mosque_id: mosque.id } })

const ok = async (promise, status, what) => {
  const result = await promise
  assert.equal(result.status, status, `${what}: ${result.status} ${JSON.stringify(result.data)}`)
  return result.data
}
const content = (text, more) => ({ title: {}, hidden: false, blocks: [{ id: 'a', text }], ...more })
const own = (text) => content(text, { title: { ms: `Doa Ujian ${stamp}` } })
const A = 'يَآ ٱللَّهُ'
const B = 'يَا كَرِيمُ'
const rows = async (who = {}) => (await ok(call('rest/v1/recitation_texts?select=*', { method: 'GET', ...who }), 200, 'read'))
const mine = async () => (await ok(admin.act('list'), 200, 'list')).texts.filter((row) => row.id === id)

// A new doa: kept as a draft, which only admins see.
const { id } = await ok(admin.act('save', { id: null, seen: null, content: own(A) }), 200, 'new doa')
assert.equal(id, `doa-ujian-${stamp}`)
for (const who of [{}, { token: stranger.token }, { token: admin.token }]) {
  assert.ok(!(await rows(who)).some((row) => row.id === id), 'a draft is readable')
}
let [draft] = await mine()
// Two with the same name are two doa.
const twin = await ok(admin.act('save', { id: null, seen: null, content: own(A) }), 200, 'same name')
assert.equal(twin.id, `${id}-2`)
await ok(admin.act('delete', { id: twin.id }), 200, 'delete a draft')

// Somebody else's change is never overwritten.
await ok(admin.act('save', { id, seen: draft.updated_at, content: own(B) }), 200, 'save')
await ok(admin.act('save', { id, seen: draft.updated_at, content: own(A) }), 409, 'stale save')
await ok(admin.act('publish', { id, seen: draft.updated_at }), 409, 'stale publish')
;[draft] = await mine()
await ok(admin.act('publish', { id, seen: draft.updated_at }), 200, 'publish')
const live = (await rows()).filter((row) => row.id === id)
assert.deepEqual(live.map((row) => [row.stage, row.content.blocks[0].text]), [['published', B]])
assert.equal((await mine()).length, 1, 'the draft is gone')
await ok(admin.act('publish', { id, seen: draft.updated_at }), 409, 'publish twice')

// A draft beside the published text, then dropped.
await ok(admin.act('save', { id, seen: live[0].updated_at, content: own(A) }), 200, 'draft again')
assert.equal((await rows()).find((row) => row.id === id).content.blocks[0].text, B)
await ok(admin.act('discard', { id }), 200, 'discard')
assert.deepEqual((await mine()).map(({ stage }) => stage), ['published'])

// What is refused, whoever asks.
const typed = { id: 'hajat', seen: null, content: { title: {}, blocks: [{ id: 'a', text: A, passage: { surah: 112, from: 1, to: 4 } }] } }
await ok(admin.act('save', typed), 400, 'an ayah with words')
await ok(admin.act('save', { ...typed, content: content('abc') }), 400, 'Latin letters')
await ok(admin.act('save', { ...typed, id: '../x', content: content(A) }), 400, 'bad id')
await ok(admin.act('save', { id: `gone-${stamp}`, seen: null, content: own(A) }), 409, 'a doa that is gone')
await ok(admin.act('delete', { id: 'hajat' }), 400, "delete the booklet's")

// Nobody else reaches the function, and nobody at all the table.
for (const [name, who] of Object.entries({ editor, stranger })) {
  for (const action of ['list', 'save', 'publish', 'discard', 'delete']) {
    await ok(who.act(action, { id, seen: null, content: own(A) }), 403, `${name} ${action}`)
  }
}
await ok(call(ADMIN_URL, { body: { action: 'recitations.list' } }), 401, 'signed out')
for (const token of [ANON_KEY, stranger.token, admin.token]) {
  const row = { id: 'x', stage: 'published', content: content(A) }
  const path = `rest/v1/recitation_texts?id=eq.${id}`
  const refused = [401, 403]
  assert.ok(refused.includes((await call('rest/v1/recitation_texts', { token, body: row })).status), 'insert')
  assert.ok(refused.includes((await call(path, { token, method: 'PATCH', body: { stage: 'draft' } })).status), 'update')
  assert.ok(refused.includes((await call(path, { token, method: 'DELETE' })).status), 'delete')
}
await ok(admin.act('delete', { id }), 200, 'delete')
assert.equal((await mine()).length, 0)

// The menu: readable by all, written by admins through the function only.
const menu = (who, action, more) => call(ADMIN_URL, { token: who.token, body: { action: `menu.${action}`, ...more } })
const hidden = async () => (await ok(call('rest/v1/hidden_apps?select=id', { method: 'GET' }), 200, 'read menu')).map((row) => row.id)
for (let twice = 0; twice < 2; twice += 1) await ok(menu(admin, 'set', { id: 'doa', shown: false }), 200, 'hide')
assert.deepEqual(await hidden(), ['doa'])
for (const body of [{ id: 'help', shown: false }, { id: 'doa' }, { shown: false }]) await ok(menu(admin, 'set', body), 400, 'bad app')
for (const who of [editor, stranger]) {
  await ok(menu(who, 'list'), 403, 'menu list')
  await ok(menu(who, 'set', { id: 'doa', shown: true }), 403, 'menu set')
}
await ok(menu({ token: ANON_KEY }, 'set', { id: 'doa', shown: true }), 401, 'menu signed out')
for (const token of [ANON_KEY, admin.token]) {
  assert.ok([401, 403].includes((await call('rest/v1/hidden_apps', { token, body: { id: 'tasbih' } })).status), 'menu insert')
  assert.ok([401, 403].includes((await call('rest/v1/hidden_apps?id=eq.doa', { token, method: 'DELETE' })).status), 'menu delete')
}
assert.deepEqual((await ok(menu(admin, 'set', { id: 'doa', shown: true }), 200, 'show')).hidden, [])
console.log('texts and menu: all access checks passed')
