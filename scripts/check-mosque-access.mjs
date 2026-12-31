#!/usr/bin/env node
// specs/mosques/spec.md — who may read and write mosques, against a LOCAL Supabase
// with the migrations and `supabase/seed/mosques.sql` loaded, and the `admin`
// and `suggest` functions served. It makes accounts and rows, so it refuses any other host.
//   API_URL=http://127.0.0.1:54321 ANON_KEY=… SERVICE_ROLE_KEY=… \
//   [ADMIN_URL=http://127.0.0.1:54321/functions/v1/admin SUGGEST_URL=…/suggest] node scripts/check-mosque-access.mjs
import assert from 'node:assert/strict'

const { API_URL, ANON_KEY, SERVICE_ROLE_KEY } = process.env
const ADMIN_URL = process.env.ADMIN_URL ?? `${API_URL}/functions/v1/admin`
const SUGGEST_URL = process.env.SUGGEST_URL ?? `${API_URL}/functions/v1/suggest`
for (const url of [API_URL, ADMIN_URL, SUGGEST_URL]) {
  if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url ?? '')) throw new Error('Local Supabase only')
}

async function call(url, { key = ANON_KEY, token = key, method = 'POST', body, headers } = {}) {
  const response = await fetch(url, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...headers,
    },
    body: body instanceof Uint8Array ? body : body && JSON.stringify(body),
  })
  const text = await response.text()
  let data = text
  try {
    data = JSON.parse(text)
  } catch {
    // Not every answer is JSON.
  }
  return { status: response.status, data }
}
const root = { key: SERVICE_ROLE_KEY }
const rest = (path, options) => call(`${API_URL}/rest/v1/${path}`, options)

const stamp = Date.now()
async function account(name) {
  const email = `${name}-${stamp}@example.com`
  const password = 'local-check-only'
  const body = { email, password, email_confirm: true }
  await call(`${API_URL}/auth/v1/admin/users`, { ...root, body })
  const { data } = await call(`${API_URL}/auth/v1/token?grant_type=password`, { body: { email, password } })
  assert.ok(data.access_token, `sign in ${name}`)
  return { email, act: (action, extra) => call(ADMIN_URL, { token: data.access_token, body: { action, ...extra } }) }
}
const [admin, editor, stranger] = await Promise.all(['admin', 'editor', 'stranger'].map(account))
await rest('admin_allowlist', { ...root, body: { email: admin.email } })

const { data: found } = await rest('mosques?select=id,slug&hidden=is.false&limit=2&order=slug', { method: 'GET' })
const [own, other] = found.map(({ id }) => id)
const { data: hidden } = await rest('mosques', {
  ...root,
  body: { slug: `hidden-${stamp}`, name: 'Hidden', kind: 'surau', district: 'belait', hidden: true },
})
const activity = { title: `Kelas ${stamp}`, activity_date: '2027-01-01', start_time: '19:30', weekly: true }
const status = async (promise, expected, what) => {
  const { status: got, data } = await promise
  assert.equal(got, expected, `${what}: ${got} ${JSON.stringify(data)}`)
  return data
}

// Neither list: nothing at all.
await status(editor.act('me'), 403, 'editor before being added')
await status(stranger.act('me'), 403, 'stranger')
await status(stranger.act('mosques.list'), 403, 'stranger lists')
await status(call(ADMIN_URL, { body: { action: 'mosques.list' } }), 401, 'signed out')

await status(admin.act('editor.add', { email: ` ${editor.email.toUpperCase()}`, mosqueId: own }), 200, 'add editor')
assert.equal((await status(admin.act('me'), 200, 'me')).role, 'admin')
assert.equal((await status(editor.act('me'), 200, 'me')).role, 'editor')

// An editor sees and changes their own mosque only.
const list = await status(editor.act('mosques.list'), 200, 'editor lists')
assert.deepEqual(list.mosques.map(({ id }) => id), [own])
assert.deepEqual(list.editors, [])
await status(editor.act('activity.save', { mosqueId: own, activity }), 200, 'own activity')
await status(editor.act('activity.save', { mosqueId: other, activity }), 403, "another's activity")
await status(editor.act('activity.save', { mosqueId: own, activity: { ...activity, title: '' } }), 400, 'bad activity')
await status(admin.act('activity.save', { mosqueId: other, activity }), 200, 'admin, any mosque')
const { data: rows } = await rest(`mosque_activities?title=eq.${encodeURIComponent(activity.title)}`, { method: 'GET' })
const mine = rows.find((row) => row.mosque_id === own)
const theirs = rows.find((row) => row.mosque_id === other)
for (const [action, extra] of [
  ['activity.save', { mosqueId: own, activity }],
  ['activity.cancel', { date: '2027-01-08', cancelled: true }],
  ['activity.delete', {}],
]) {
  await status(editor.act(action, { id: theirs.id, ...extra }), 403, `${action} on another's`)
}
// Naming another mosque does not move an activity there.
await status(editor.act('activity.save', { id: mine.id, mosqueId: other, activity }), 200, 'edit own')
await status(editor.act('activity.cancel', { id: mine.id, date: '2027-01-08', cancelled: true }), 200, 'cancel')
const { data: [after] } = await rest(`mosque_activities?id=eq.${mine.id}`, { method: 'GET' })
assert.equal(after.mosque_id, own)
assert.deepEqual(after.cancelled_dates, ['2027-01-08'])
await status(editor.act('activity.cancel', { id: mine.id, date: '2027-01-08', cancelled: false }), 200, 'put back')

// Everything else is for admins.
for (const action of ['import', 'list', 'update', 'sighting', 'publish', 'delete', 'mosque.save', 'suggestion.delete', 'editor.add', 'editor.remove', 'nothing']) {
  await status(editor.act(action, { month: '2027-01', mosqueId: own, email: stranger.email }), 403, `editor: ${action}`)
}

// Photos: only for the own mosque, only at the signed path, only images.
await status(editor.act('photo.upload', { mosqueId: other, type: 'image/png' }), 403, "another's photo")
await status(editor.act('photo.set', { mosqueId: other, path: '' }), 403, "another's photo")
await status(editor.act('photo.upload', { mosqueId: own, type: 'text/html' }), 400, 'not an image')
const { path, token, small } = await status(editor.act('photo.upload', { mosqueId: own, type: 'image/png' }), 200, 'sign')
await status(editor.act('photo.set', { mosqueId: own, path: path.replace(own, other) }), 400, 'path elsewhere')
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const target = `${API_URL}/storage/v1/object/upload/sign/mosques/${path}?token=${token}`
await status(call(target, { method: 'PUT', body: new Uint8Array(png), headers: { 'Content-Type': 'image/png' } }), 200, 'upload')
const smallTarget = `${API_URL}/storage/v1/object/upload/sign/mosques/${small.path}?token=${small.token}`
await status(call(smallTarget, { method: 'PUT', body: new Uint8Array(png), headers: { 'Content-Type': 'image/png' } }), 200, 'upload small')
assert.equal(small.path, path.replace('.png', '-s.jpg'))
await status(editor.act('photo.set', { mosqueId: own, path: small.path }), 400, 'small copy as the photo')
await status(editor.act('photo.set', { mosqueId: own, path }), 200, 'set photo')
assert.equal((await fetch(`${API_URL}/storage/v1/object/public/mosques/${path}`)).status, 200)
// The credit is for one photo and goes with it.
const credit = { photo_author: 'Someone', photo_license: 'CC BY 4.0', photo_source: 'https://example.org/a' }
await status(rest(`mosques?id=eq.${own}`, { ...root, method: 'PATCH', body: { photo_author: 'Someone', photo_license: '' } }), 400, 'half a credit')
await status(rest(`mosques?id=eq.${own}`, { ...root, method: 'PATCH', body: credit }), 200, 'credit')
await status(editor.act('photo.set', { mosqueId: own, path: '' }), 200, 'remove photo')
const { data: left } = await call(`${API_URL}/storage/v1/object/list/mosques`, { ...root, body: { prefix: own } })
assert.deepEqual(left, [], 'both files are gone')
const { data: cleared } = await rest(`mosques?id=eq.${own}&select=${Object.keys(credit)}`, { ...root, method: 'GET' })
assert.deepEqual(Object.values(cleared[0]), ['', '', ''])

// The public reads what is shown and writes nothing.
const refused = async (promise, what) => {
  const { status: got } = await promise
  assert.ok(got === 401 || got === 403, `${what}: ${got}`)
}
await refused(rest('mosque_editors?select=email', { method: 'GET' }), 'public reads editors')
await refused(rest('mosques', { body: { slug: 'x', name: 'x', kind: 'surau', district: 'belait', hidden: true } }), 'public adds')
await refused(rest(`mosques?id=eq.${own}`, { method: 'PATCH', body: { name: 'x' } }), 'public edits')
await refused(rest(`mosque_activities?id=eq.${mine.id}`, { method: 'DELETE' }), 'public deletes')
await status(admin.act('activity.save', { mosqueId: hidden[0].id, activity }), 200, 'activity at a hidden mosque')
assert.deepEqual((await rest(`mosques?id=eq.${hidden[0].id}`, { method: 'GET' })).data, [])
assert.deepEqual((await rest(`mosque_activities?mosque_id=eq.${hidden[0].id}`, { method: 'GET' })).data, [])

// Opening hours: the own mosque only, both or neither, and apart from the details.
const hours = { opens: '04:30', closes: '21:30' }
const kept = async () => (await rest(`mosques?id=eq.${own}&select=opens,closes`, { method: 'GET' })).data[0]
await status(editor.act('hours.set', { mosqueId: other, hours }), 403, "another's hours")
await status(editor.act('hours.set', { mosqueId: own, hours: { opens: '04:30' } }), 400, 'half the hours')
await status(editor.act('hours.set', { mosqueId: own, hours }), 200, 'own hours')
await refused(rest(`mosques?id=eq.${own}`, { method: 'PATCH', body: { opens: '01:00' } }), 'public sets hours')
const { data: [whole] } = await rest(`mosques?id=eq.${own}`, { method: 'GET' })
await status(admin.act('mosque.save', { id: own, mosque: whole }), 200, 'save the details')
assert.deepEqual(await kept(), { opens: '04:30:00', closes: '21:30:00' })
await status(editor.act('hours.set', { mosqueId: own, hours: {} }), 200, 'clear hours')
assert.deepEqual(await kept(), { opens: null, closes: null })

// Half a position is refused; none at all is not.
await status(admin.act('mosque.save', { mosque: { name: 'Half', kind: 'surau', district: 'belait', lat: 4.5, lng: null } }), 400, 'half a position')

// Suggestions: anyone adds, only admins see, and one leaves when it is added.
const suggest = (body) => call(SUGGEST_URL, { body })
const waiting = async () => (await rest('mosque_suggestions?select=id,name,note', { ...root, method: 'GET' })).data
const suggestion = { name: `Surau ${stamp}`, kind: 'surau', district: 'belait', address: '', note: 'x' }
await rest('mosque_suggestions?id=not.is.null', { ...root, method: 'DELETE' })
await refused(rest('mosque_suggestions', { method: 'GET' }), 'public reads suggestions')
await refused(rest('mosque_suggestions', { body: suggestion }), 'public writes suggestions directly')
await status(call(SUGGEST_URL, { method: 'GET' }), 405, 'suggest by GET')
await status(suggest({ ...suggestion, name: '' }), 400, 'suggestion without a name')
await status(suggest({ ...suggestion, website: 'x' }), 200, 'a bot is told it worked')
await status(suggest({ ...suggestion, note: 'x'.repeat(20_000) }), 413, 'a huge suggestion')
assert.deepEqual(await waiting(), [])
await status(suggest({ ...suggestion, id: own, hidden: false, action: 'mosque.save' }), 200, 'suggest')
const [sent] = await waiting()
assert.equal(sent.name, suggestion.name)
assert.notEqual(sent.id, own)
assert.deepEqual((await rest(`mosques?name=eq.${encodeURIComponent(suggestion.name)}`, { ...root, method: 'GET' })).data, [])
assert.deepEqual((await status(editor.act('mosques.list'), 200, 'editor lists')).suggestions, [])
assert.equal((await status(admin.act('mosques.list'), 200, 'admin lists')).suggestions[0].id, sent.id)
const row = { ...suggestion, lat: null, lng: null, hidden: false }
const { id: added } = await status(admin.act('mosque.save', { mosque: row, suggestionId: sent.id }), 200, 'add it')
assert.deepEqual(await waiting(), [])
assert.equal((await rest(`mosques?id=eq.${added}`, { method: 'GET' })).data[0].lat, null)
for (let i = 0; i < 30; i++) await status(suggest(suggestion), 200, `suggestion ${i}`)
await status(suggest(suggestion), 429, 'the 31st in an hour')
await status(admin.act('suggestion.delete', { id: (await waiting())[0].id }), 200, 'drop one')
assert.equal((await waiting()).length, 29)
await rest('mosque_suggestions?id=not.is.null', { ...root, method: 'DELETE' })
await rest(`mosques?id=in.(${added},${hidden[0].id})`, { ...root, method: 'DELETE' })

// An editor who is removed is out at once.
await status(admin.act('editor.remove', { email: editor.email, mosqueId: own }), 200, 'remove editor')
await status(editor.act('mosques.list'), 403, 'removed editor')

await rest(`mosque_activities?title=eq.${encodeURIComponent(activity.title)}`, { ...root, method: 'DELETE' })
await rest(`admin_allowlist?email=eq.${admin.email}`, { ...root, method: 'DELETE' })
console.log('mosque access: all checks passed')
