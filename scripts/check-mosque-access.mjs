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
  return { email, token: data.access_token, act: (action, extra) => call(ADMIN_URL, { token: data.access_token, body: { action, ...extra } }) }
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
const refused = async (promise, what) => {
  const { status: got } = await promise
  assert.ok(got === 401 || got === 403, `${what}: ${got}`)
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
const ADMIN_ONLY = ['import', 'list', 'update', 'sighting', 'publish', 'delete', 'mosque.save', 'suggestion.delete', 'suggestion.photo', 'request.delete', 'request.proof', 'nothing']
for (const action of [...ADMIN_ONLY, 'editor.add', 'editor.remove']) {
  await status(editor.act(action, { month: '2027-01', mosqueId: own, email: stranger.email }), 403, `editor: ${action}`)
}

/** Nor is there a way around the `admin` function, with the same sign-in. */
async function noWayAround({ email, token }, who) {
  await status(rest('rpc/analytics_stats', { token, body: { days: 30, environment: 'all' } }), 403, `${who}: analytics`)
  await refused(rest('rpc/save_hijri_months', { token, body: { months: [] } }), `${who}: Hijri months`)
  for (const table of ['mosque_editors', 'mosque_editor_requests', 'mosque_suggestions', 'analytics_events', 'analytics_daily']) {
    await refused(rest(`${table}?limit=1`, { token, method: 'GET' }), `${who} reads ${table}`)
  }
  const time = { prayer_date: '2099-01-01', prayer: 'subuh', time: '05:00', source_url: 'check' }
  const rows = {
    admin_allowlist: { email },
    mosque_editors: { email, mosque_id: other, imam: true },
    mosque_editor_requests: { email, mosque_id: other, name: 'x' },
    mosque_suggestions: { name: 'x', kind: 'surau', district: 'belait' },
    mosques: { slug: 'x', name: 'x', kind: 'surau', district: 'belait' },
    mosque_activities: { ...activity, mosque_id: own },
    prayer_times: { ...time, prayer: 'isyak' },
    hijri_months: { hijri_year: 1500, hijri_month: 1, label: 'x', published_start: '2076-01-01', start_date: '2076-01-01' },
    announcements: { messages: { ms: { title: 'x', body: 'x' } } },
  }
  for (const [table, body] of Object.entries(rows)) {
    await refused(rest(table, { token, body }), `${who} writes ${table}`)
  }
  assert.deepEqual((await rest('admin_allowlist', { token, method: 'GET' })).data, [], `${who} reads the admins`)
  await refused(rest(`mosque_editors?email=eq.${email}`, { token, method: 'PATCH', body: { imam: true } }), `${who} makes themselves imam`)
  // These rows can be read, so a change that is not allowed finds none and says nothing.
  await status(rest('prayer_times', { ...root, body: time }), 201, 'a prayer time')
  const stored = `prayer_times?prayer_date=eq.${time.prayer_date}`
  await rest(stored, { token, method: 'PATCH', body: { time: '06:00' } })
  await rest(stored, { token, method: 'DELETE' })
  assert.equal((await rest(stored, { ...root, method: 'GET' })).data[0]?.time, '05:00:00', `${who} changes a prayer time`)
  await rest(stored, { ...root, method: 'DELETE' })
}
await status(rest('rpc/analytics_stats', { token: admin.token, body: { days: 30, environment: 'all' } }), 200, 'admin: analytics')
await noWayAround(editor, 'editor')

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

// An activity's image: for the own mosque only, apart from the mosque's photo, and gone
// with what it belonged to.
async function image() {
  const signed = await status(editor.act('photo.upload', { mosqueId: own, type: 'image/png', for: 'activity' }), 200, 'sign image')
  for (const file of [signed, signed.small]) {
    const url = `${API_URL}/storage/v1/object/upload/sign/mosques/${file.path}?token=${file.token}`
    await status(call(url, { method: 'PUT', body: new Uint8Array(png), headers: { 'Content-Type': 'image/png' } }), 200, 'upload image')
  }
  return signed.path
}
const images = async () =>
  (await call(`${API_URL}/storage/v1/object/list/mosques`, { ...root, body: { prefix: `${own}/activities` } })).data.map(({ name }) => `${own}/activities/${name}`)
const pair = (at) => [at.replace('.png', '-s.jpg'), at].sort()
const stored = async () => (await rest(`mosque_activities?id=eq.${mine.id}&select=photo_path`, { method: 'GET' })).data[0].photo_path
const save = (extra) => editor.act('activity.save', { id: mine.id, activity, ...extra })
await status(editor.act('photo.upload', { mosqueId: other, type: 'image/png', for: 'activity' }), 403, "another's image")
const first = await image()
assert.ok(first.startsWith(`${own}/activities/`))
await status(save({ photoPath: first.replace(own, other) }), 400, 'image elsewhere')
await status(save({ mosqueId: other, photoPath: first.replace(own, other) }), 400, 'image elsewhere, naming that mosque')
await status(save({ photoPath: path }), 400, "the mosque's photo as an image")
await status(save({ photoPath: first.replace('.png', '-s.jpg') }), 400, 'small copy as the image')
await status(save({ photoPath: 5 }), 400, 'no path at all')
await status(editor.act('photo.set', { mosqueId: own, path: first }), 400, "an image as the mosque's photo")
await status(editor.act('activity.save', { id: theirs.id, activity, photoPath: first }), 403, "image on another's")
await status(save({ photoPath: first }), 200, 'set image')
await status(save({}), 200, 'save without naming it')
assert.equal(await stored(), first)
assert.deepEqual((await images()).sort(), pair(first))
const second = await image()
await status(save({ photoPath: second }), 200, 'replace image')
assert.deepEqual((await images()).sort(), pair(second))
await status(save({ photoPath: '' }), 200, 'remove image')
assert.equal(await stored(), '')
assert.deepEqual(await images(), [])
const third = await image()
await status(editor.act('activity.save', { mosqueId: own, activity: { ...activity, title: `Poster ${stamp}` }, photoPath: third }), 200, 'new, with an image')
const { data: [poster] } = await rest(`mosque_activities?title=eq.${encodeURIComponent(`Poster ${stamp}`)}`, { method: 'GET' })
assert.equal(poster.photo_path, third)
await refused(rest(`mosque_activities?id=eq.${poster.id}`, { method: 'PATCH', body: { photo_path: '' } }), 'public removes an image')
await status(editor.act('activity.delete', { id: poster.id }), 200, 'delete with its image')
assert.deepEqual(await images(), [])

// The public reads what is shown and writes nothing.
await refused(rest('mosque_editors?select=email', { method: 'GET' }), 'public reads editors')
await refused(rest('mosques', { body: { slug: 'x', name: 'x', kind: 'surau', district: 'belait', hidden: true } }), 'public adds')
await refused(rest(`mosques?id=eq.${own}`, { method: 'PATCH', body: { name: 'x' } }), 'public edits')
await refused(rest(`mosque_activities?id=eq.${mine.id}`, { method: 'DELETE' }), 'public deletes')
await status(admin.act('activity.save', { mosqueId: hidden[0].id, activity }), 200, 'activity at a hidden mosque')
// One that is not active is seen, but not what is on there.
assert.equal((await rest(`mosques?id=eq.${hidden[0].id}`, { method: 'GET' })).data[0].hidden, true)
await refused(rest(`mosques?id=eq.${hidden[0].id}`, { method: 'PATCH', body: { hidden: false } }), 'public makes it active')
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

// Whose it is: the government's until one of its own editors says otherwise.
const isPrivate = async () => (await rest(`mosques?id=eq.${own}&select=privately_owned`, { method: 'GET' })).data[0].privately_owned
assert.equal(await isPrivate(), false)
await status(editor.act('owner.set', { mosqueId: other, privatelyOwned: true }), 403, "another's owner")
await status(stranger.act('owner.set', { mosqueId: own, privatelyOwned: true }), 403, 'stranger sets the owner')
for (const privatelyOwned of [undefined, null, 'true', 1]) {
  await status(editor.act('owner.set', { mosqueId: own, privatelyOwned }), 400, `owner: ${privatelyOwned}`)
}
await status(editor.act('owner.set', { mosqueId: 'x', privatelyOwned: true }), 400, 'owner of nothing')
await status(editor.act('owner.set', { mosqueId: own, privatelyOwned: true }), 200, 'own owner')
await refused(rest(`mosques?id=eq.${own}`, { method: 'PATCH', body: { privately_owned: false } }), 'public sets the owner')
await status(admin.act('mosque.save', { id: own, mosque: { ...whole, privately_owned: false } }), 200, 'save the details')
assert.equal(await isPrivate(), true, 'which leaves the owner')
await status(admin.act('owner.set', { mosqueId: own, privatelyOwned: false }), 200, 'admin, any mosque')
assert.equal(await isPrivate(), false)

// Half a position is refused; none at all is not.
await status(admin.act('mosque.save', { mosque: { name: 'Half', kind: 'surau', district: 'belait', lat: 4.5, lng: null } }), 400, 'half a position')

// Suggestions: anyone adds, only admins see, and one leaves when it is added.
const suggest = (body) => call(SUGGEST_URL, { body })
const waiting = async () => (await rest('mosque_suggestions?select=id,name,note,lat,lng', { ...root, method: 'GET' })).data
const suggestion = { name: `Surau ${stamp}`, kind: 'surau', district: 'belait', address: '', note: 'x' }
await rest('mosque_suggestions?id=not.is.null', { ...root, method: 'DELETE' })
await refused(rest('mosque_suggestions', { method: 'GET' }), 'public reads suggestions')
await refused(rest('mosque_suggestions', { body: suggestion }), 'public writes suggestions directly')
await status(call(SUGGEST_URL, { method: 'GET' }), 405, 'suggest by GET')
await status(suggest({ ...suggestion, name: '' }), 400, 'suggestion without a name')
await status(suggest({ ...suggestion, lat: 4.58 }), 400, 'half a pin')
await status(suggest({ ...suggestion, lat: 3.14, lng: 101.69 }), 400, 'a pin outside Brunei')
await status(suggest({ ...suggestion, website: 'x' }), 200, 'a bot is told it worked')
await status(suggest({ ...suggestion, note: 'x'.repeat(20_000) }), 413, 'a huge suggestion')
assert.deepEqual(await waiting(), [])
await status(suggest({ ...suggestion, id: own, hidden: false, action: 'mosque.save', lat: 4.58, lng: 114.23 }), 200, 'suggest')
const [sent] = await waiting()
assert.equal(sent.name, suggestion.name)
assert.notEqual(sent.id, own)
assert.deepEqual([sent.lat, sent.lng], [4.58, 114.23])
assert.deepEqual((await rest(`mosques?name=eq.${encodeURIComponent(suggestion.name)}`, { ...root, method: 'GET' })).data, [])
assert.deepEqual((await status(editor.act('mosques.list'), 200, 'editor lists')).suggestions, [])
const [shown] = (await status(admin.act('mosques.list'), 200, 'admin lists')).suggestions
assert.deepEqual([shown.id, shown.lat, shown.lng], [sent.id, 4.58, 114.23])
const row = { ...suggestion, lat: null, lng: null, hidden: false }
const { id: added } = await status(admin.act('mosque.save', { mosque: row, suggestionId: sent.id }), 200, 'add it')
assert.deepEqual(await waiting(), [])
assert.equal((await rest(`mosques?id=eq.${added}`, { method: 'GET' })).data[0].lat, null)
for (let i = 0; i < 30; i++) await status(suggest(suggestion), 200, `suggestion ${i}`)
await status(suggest(suggestion), 429, 'the 31st in an hour')
await status(admin.act('suggestion.delete', { id: (await waiting())[0].id }), 200, 'drop one')
const old = await waiting()
assert.equal(old.length, 29)
assert.deepEqual([old[0].lat, old[0].lng], [null, null])
await rest('mosque_suggestions?id=not.is.null', { ...root, method: 'DELETE' })
await rest(`mosques?id=in.(${added},${hidden[0].id})`, { ...root, method: 'DELETE' })

// Asking to manage a mosque: anyone asks, with proof; only admins see it, and it gives nothing
// by itself.
const asked = async () => (await rest('mosque_editor_requests?select=id,mosque_id,name,email,note,proof_paths&order=created_at', { ...root, method: 'GET' })).data
const request = { mosque_id: own, name: 'Stranger', email: stranger.email, note: 'Bilal' }
const pdf = new TextEncoder().encode('%PDF-1.4 proof')
const ask = async (body, files = [pdf], photos = []) => {
  const form = new FormData()
  form.set('request', JSON.stringify(body))
  for (const file of files) form.append('proof', new Blob([file], { type: 'application/pdf' }), 'proof.pdf')
  for (const photo of photos) form.append('photo', new Blob([photo], { type: 'image/jpeg' }), 'photo')
  const response = await fetch(SUGGEST_URL, { method: 'POST', headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` }, body: form })
  return { status: response.status, data: await response.json() }
}
const proofs = async (of = own) => (await call(`${API_URL}/storage/v1/object/list/editor-proofs`, { ...root, body: { prefix: of } })).data.map(({ name }) => `${of}/${name}`).sort()
const clear = async () => {
  const all = await proofs()
  if (all.length) await call(`${API_URL}/storage/v1/object/editor-proofs`, { ...root, method: 'DELETE', body: { prefixes: all } })
  await rest('mosque_editor_requests?id=not.is.null', { ...root, method: 'DELETE' })
}
await clear()
await refused(rest('mosque_editor_requests', { method: 'GET' }), 'public reads requests')
await refused(rest('mosque_editor_requests', { body: request }), 'public writes requests directly')
await status(ask({ ...request, name: '' }), 400, 'request without a name')
await status(ask({ ...request, email: 'x' }), 400, 'request without an email')
await status(ask({ ...request, mosque_id: 'x' }), 400, 'request for nothing')
await status(ask({ ...request, mosque_id: '00000000-0000-4000-8000-000000000000' }), 400, 'request for an unknown mosque')
await rest(`mosques?id=eq.${other}`, { ...root, method: 'PATCH', body: { hidden: true } })
await status(ask({ ...request, mosque_id: other }), 400, 'request for a hidden mosque')
await rest(`mosques?id=eq.${other}`, { ...root, method: 'PATCH', body: { hidden: false } })
await status(suggest(request), 400, 'request without files, as JSON')
await status(ask(request, []), 400, 'request without proof')
await status(ask(request, [new Uint8Array()]), 400, 'an empty file')
await status(ask(request, [new TextEncoder().encode('<script>')]), 400, 'a disguised file')
await status(ask(request, [pdf, new TextEncoder().encode('MZ')]), 400, 'one good, one disguised')
await status(ask(request, [pdf, pdf, pdf, pdf]), 400, 'four files')
const big = (size) => { const file = new Uint8Array(size); file.set(pdf); return file }
assert.ok([400, 413].includes((await ask(request, [big(5 * 1024 * 1024), pdf])).status), 'more than 5 MB')
await status(ask({ ...request, website: 'x' }, [big(5 * 1024 * 1024)]), 200, 'a bot is told it worked')
assert.deepEqual([await asked(), await proofs()], [[], []], 'nothing was kept')
await status(ask({ ...request, email: stranger.email.toUpperCase(), role: 'admin', proof_paths: ['x'] }, [pdf, new Uint8Array(png)]), 200, 'ask')
await status(ask({ ...request, name: 'Better' }), 200, 'ask again')
await status(ask({ ...request, email: editor.email }, [big(5 * 1024 * 1024)]), 200, 'an editor asks, with 5 MB')
const [one, two, three] = await asked()
assert.deepEqual([one, two, three].map(({ name, email }) => [name, email]), [['Stranger', stranger.email], ['Better', stranger.email], ['Stranger', editor.email]])
assert.deepEqual(one.proof_paths.map((at) => at.split('.').pop()), ['pdf', 'png'])
assert.deepEqual([one, two, three].flatMap((row) => row.proof_paths).sort(), await proofs())
await status(stranger.act('me'), 403, 'asking gives nothing')
assert.deepEqual((await status(editor.act('mosques.list'), 200, 'editor lists')).requests, [])
assert.equal((await status(admin.act('mosques.list'), 200, 'admin lists')).requests.length, 3)

// The documents: a link an admin was given, and no other way.
const file = `${API_URL}/storage/v1/object`
const { data: session } = await call(`${API_URL}/auth/v1/token?grant_type=password`, { body: { email: editor.email, password: 'local-check-only' } })
for (const [who, token] of [['public', ANON_KEY], ['editor', session.access_token]]) {
  for (const way of ['public/editor-proofs', 'editor-proofs', 'authenticated/editor-proofs']) {
    const got = await call(`${file}/${way}/${one.proof_paths[0]}`, { token, method: 'GET' })
    assert.ok(got.status >= 400, `${who} opens by ${way}: ${got.status}`)
  }
  const seen = await call(`${file}/list/editor-proofs`, { token, body: { prefix: own } })
  assert.ok(seen.status >= 400 || seen.data.length === 0, `${who} lists documents`)
  const put = await call(`${file}/editor-proofs/${own}/x.pdf`, { token, body: pdf, headers: { 'Content-Type': 'application/pdf' } })
  assert.ok(put.status >= 400, `${who} uploads a document`)
  const sign = await call(`${file}/sign/editor-proofs/${one.proof_paths[0]}`, { token, body: { expiresIn: 60 } })
  assert.ok(sign.status >= 400, `${who} signs a link`)
}
const { url } = await status(admin.act('request.proof', { id: one.id, index: 0 }), 200, 'admin opens')
const opened = await fetch(url)
assert.equal(opened.headers.get('content-type'), 'application/pdf')
assert.equal(await opened.text(), '%PDF-1.4 proof')
assert.equal((JSON.parse(Buffer.from(new URL(url).searchParams.get('token').split('.')[1], 'base64url')).exp - Date.now() / 1000 - 600 + 30) >> 6, 0, 'ten minutes')
const { data: brief } = await call(`${file}/sign/editor-proofs/${one.proof_paths[0]}`, { ...root, body: { expiresIn: 1 } })
await new Promise((resolve) => setTimeout(resolve, 2500))
assert.ok((await fetch(`${API_URL}/storage/v1${brief.signedURL}`)).status >= 400, 'a link stops working')
for (const extra of [{ id: one.id, index: 9 }, { id: one.id }, { id: own, index: 0 }, { id: 'x', index: 0 }]) {
  await status(admin.act('request.proof', extra), 400, `no such document ${JSON.stringify(extra)}`)
}

await status(admin.act('request.delete', { id: three.id }), 200, 'decline')
await status(admin.act('request.delete', { id: 'x' }), 400, 'decline nothing')
assert.deepEqual(await proofs(), [...one.proof_paths, ...two.proof_paths].sort(), 'its document is gone')
await status(admin.act('editor.add', { email: stranger.email, mosqueId: own }), 200, 'added by hand')
assert.equal((await asked()).length, 2, 'which decides no request')
await status(admin.act('editor.add', { email: stranger.email, mosqueId: own, imam: true }), 200, 'approve')
assert.deepEqual([await asked(), await proofs()], [[], []], 'both of theirs are gone')
assert.ok((await fetch(url)).status >= 400, 'and the link with them')
assert.deepEqual((await status(stranger.act('mosques.list'), 200, 'approved')).mosques.map(({ id }) => id), [own])
await status(stranger.act('activity.save', { mosqueId: other, activity }), 403, 'approved for one mosque only')

// The stranger is now the imam of one mosque, and an editor of another.
const imam = stranger
const who = async (mosqueId) => (await rest(`mosque_editors?mosque_id=eq.${mosqueId}&select=email,imam&order=email`, { ...root, method: 'GET' })).data
const plain = { email: `helper-${stamp}@example.com`, mosqueId: own }
await status(admin.act('editor.add', { email: imam.email, mosqueId: other }), 200, 'editor of another')
for (const action of ['editor.add', 'editor.remove']) {
  await status(editor.act(action, plain), 403, `editor: ${action}`)
  await status(imam.act(action, { ...plain, mosqueId: other }), 403, `imam elsewhere: ${action}`)
  await status(imam.act(action, { ...plain, mosqueId: 'x' }), 400, `imam nowhere: ${action}`)
}
await status(imam.act('editor.add', plain), 200, 'imam adds an editor')
await status(imam.act('editor.add', { ...plain, imam: true }), 403, 'imam makes an imam')
await status(imam.act('editor.add', { email: imam.email, mosqueId: other, imam: true }), 403, 'imam makes themselves one elsewhere')
assert.deepEqual((await who(own)).filter((row) => row.imam).map(({ email }) => email), [imam.email])
await status(admin.act('editor.add', { email: editor.email, mosqueId: own, imam: true }), 200, 'a second imam')
await status(admin.act('editor.add', { email: editor.email, mosqueId: own, imam: 'yes' }), 400, 'neither yes nor no')
await status(imam.act('editor.add', { email: editor.email, mosqueId: own }), 200, 'add who is there')
await status(imam.act('editor.add', { email: editor.email, mosqueId: own, imam: false }), 403, 'imam demotes an imam')
await status(imam.act('editor.remove', { email: editor.email, mosqueId: own }), 403, 'imam removes an imam')
await status(imam.act('editor.remove', { email: imam.email, mosqueId: own }), 403, 'imam removes themselves')
assert.equal((await who(own)).filter((row) => row.imam).length, 2, 'both still are')
const view = await status(imam.act('mosques.list'), 200, 'imam lists')
assert.equal(view.mosques.length, 2)
assert.deepEqual([...new Set(view.editors.map(({ mosque_id }) => mosque_id))], [own], 'editors of their own mosque only')
assert.equal(view.editors.length, 3)
assert.equal(view.editors.at(-1).email, plain.email, 'imams first')
assert.deepEqual([view.requests, view.suggestions], [[], []])
await status(ask(request), 200, 'someone asks')
for (const action of ADMIN_ONLY) {
  await status(imam.act(action, { id: (await asked())[0].id, index: 0, month: '2027-01', mosqueId: own }), 403, `imam: ${action}`)
}
await noWayAround(imam, 'imam')
await status(admin.act('editor.add', { email: editor.email, mosqueId: own, imam: false }), 200, 'an editor again')
await status(editor.act('editor.add', { ...plain, email: 'y@example.com' }), 403, 'and no longer an imam')
assert.deepEqual((await status(editor.act('mosques.list'), 200, 'editor lists')).editors, [])
// The editor and the helper make two.
for (let i = 0; i < 8; i++) await status(imam.act('editor.add', { email: `h${i}-${stamp}@example.com`, mosqueId: own }), 200, `editor ${i}`)
await status(imam.act('editor.add', { email: `h9-${stamp}@example.com`, mosqueId: own }), 400, 'the 11th editor')
await status(imam.act('editor.add', plain), 200, 'one of the ten again')
for (let i = 0; i < 8; i++) await status(imam.act('editor.remove', { email: `h${i}-${stamp}@example.com`, mosqueId: own }), 200, `remove ${i}`)
await status(imam.act('editor.remove', plain), 200, 'imam removes an editor')
await status(admin.act('editor.remove', { email: imam.email, mosqueId: own }), 200, 'remove the imam')
await status(imam.act('editor.add', plain), 403, 'who is out at once')
await status(admin.act('editor.remove', { email: imam.email, mosqueId: other }), 200, 'remove again')
await clear()
for (let i = 0; i < 30; i++) await status(ask({ ...request, email: `a${i}@example.com` }), 200, `request ${i}`)
await status(ask({ ...request, email: 'last@example.com' }), 429, 'the 31st request in an hour')
await status(suggest(suggestion), 200, 'suggestions are counted apart')
await clear()
await rest('mosque_editor_requests', { ...root, body: Array.from({ length: 50 }, (_, i) => ({ ...request, email: `b${i}@example.com`, created_at: '2026-01-01T00:00:00Z' })) })
await status(ask(request), 429, 'the 51st waiting')
await rest('mosque_suggestions?id=not.is.null', { ...root, method: 'DELETE' })
await clear()

// Suggesting a mosque and asking to manage it, at once: both are kept or neither.
const wish = { ...suggestion, editor: { name: 'Owner', email: stranger.email.toUpperCase(), note: '', mosque_id: own } }
await status(suggest(wish), 400, 'owner without proof, as JSON')
await status(ask(wish, []), 400, 'owner without proof')
await status(ask({ ...wish, editor: { ...wish.editor, email: 'x' } }), 400, 'owner without an email')
await status(ask({ ...wish, editor: null }), 400, 'nobody')
await status(ask({ ...wish, name: '' }), 400, 'owner of nothing')
await status(ask(wish, [new TextEncoder().encode('MZ')]), 400, 'owner with a disguised file')
await status(ask({ ...wish, website: 'x' }), 200, 'a bot is told it worked')
assert.deepEqual([await waiting(), await asked()], [[], []], 'nothing was kept')
await status(ask(wish, [pdf, new Uint8Array(png)]), 200, 'suggest and ask')
await status(ask({ ...wish, name: 'Dropped' }), 200, 'another')
const [mineToo, dropped] = await waiting()
const [ownerAsks, droppedAsks] = await asked()
assert.deepEqual([ownerAsks.mosque_id, ownerAsks.email, ownerAsks.proof_paths.length], [null, stranger.email, 2])
assert.deepEqual(await proofs(mineToo.id), ownerAsks.proof_paths.toSorted())
await status(stranger.act('me'), 403, 'suggesting gives nothing')
await status(editor.act('request.proof', { id: ownerAsks.id, index: 0 }), 403, "editor opens an owner's document")
const { requests: seen } = await status(admin.act('mosques.list'), 200, 'admin lists')
assert.deepEqual(seen.map((item) => item.suggestion_id), [mineToo.id, dropped.id])
await status(admin.act('suggestion.delete', { id: dropped.id }), 200, 'drop the suggestion')
assert.deepEqual(await proofs(dropped.id), [], 'its documents go too')
assert.deepEqual((await asked()).map(({ id }) => id), [ownerAsks.id])
assert.equal(droppedAsks.proof_paths.length, 1)
const { id: theirs2 } = await status(admin.act('mosque.save', { mosque: row, suggestionId: mineToo.id }), 200, 'add the mosque')
assert.deepEqual([await waiting(), (await asked()).map((item) => item.mosque_id)], [[], [theirs2]], 'the request is now for the mosque')
await status(stranger.act('me'), 403, 'adding the mosque gives nothing')
await status(admin.act('request.proof', { id: ownerAsks.id, index: 1 }), 200, 'its documents still open')
await status(admin.act('editor.add', { email: stranger.email, mosqueId: theirs2, imam: true }), 200, 'approve the owner')
assert.deepEqual([await asked(), await proofs(mineToo.id)], [[], []], 'decided, so all of it goes')
assert.deepEqual((await status(stranger.act('mosques.list'), 200, 'owner lists')).mosques.map(({ id }) => id), [theirs2])
await status(stranger.act('editor.add', { email: plain.email, mosqueId: theirs2 }), 200, 'owner adds an editor')
await status(stranger.act('editor.add', plain), 403, 'at their own only')
// Each has its limit, and either one stops it.
const fill = (n) => ({ ...root, body: Array.from({ length: n }, (_, i) => ({ mosque_id: own, name: 'x', email: `c${i}@example.com`, note: '', created_at: '2026-01-01T00:00:00Z' })) })
await rest('mosque_editor_requests', fill(50))
await status(ask(wish), 429, 'too many requests wait')
await status(suggest(suggestion), 200, 'a suggestion alone still goes')
await clear()
await rest('mosque_suggestions', { ...root, body: Array.from({ length: 200 }, () => suggestion) })
await status(ask(wish), 429, 'too many suggestions wait')
assert.deepEqual(await asked(), [])
await rest('mosque_suggestions?id=not.is.null', { ...root, method: 'DELETE' })
await rest(`mosques?id=eq.${theirs2}`, { ...root, method: 'DELETE' })

// All the details with a suggestion, and a photo that is private until an admin adds it.
const jpeg = Uint8Array.of(0xff, 0xd8, 0xff, 0xe0, 1, 2, 3)
const details = { ...suggestion, name: `Full ${stamp}`, opens: '04:30', closes: '21:30', privately_owned: true, photo_path: 'x/y.jpg' }
const suggested = async () => (await rest('mosque_suggestions?select=id,opens,closes,privately_owned,photo_path&order=created_at', { ...root, method: 'GET' })).data
await status(suggest({ ...details, closes: null }), 400, 'half the hours')
await status(suggest({ ...details, closes: '04:00' }), 400, 'closes before it opens')
await status(ask(details, [], [jpeg]), 400, 'a photo without its small copy')
await status(ask(details, [], [jpeg, jpeg, jpeg]), 400, 'three photos')
await status(ask(details, [], [jpeg, new Uint8Array(png)]), 400, 'not a JPEG')
await status(ask(details, [], [pdf, pdf]), 400, 'a disguised photo')
const heavy = new Uint8Array(1024 * 1024)
heavy.set(jpeg)
await status(ask(details, [], [heavy, jpeg]), 400, 'a photo over 1 MB')
await status(ask({ ...details, editor: wish.editor }, [], [jpeg, jpeg]), 400, 'a photo is no proof')
assert.deepEqual(await suggested(), [], 'nothing was kept')
await status(suggest(details), 200, 'details without a photo')
assert.deepEqual((await suggested()).map((item) => [item.opens, item.closes, item.privately_owned, item.photo_path]), [['04:30:00', '21:30:00', true, '']], 'a path is not taken from the sender')
await rest('mosque_suggestions?id=not.is.null', { ...root, method: 'DELETE' })
for (const name of ['Full', 'Bare', 'Gone']) await status(ask({ ...details, name: `${name} ${stamp}` }, [], [jpeg, jpeg]), 200, 'with a photo')
const [fullOne, bareOne, goneOne] = await suggested()
const photosOf = ({ id }) => proofs(`${id}/photo`)
assert.equal((await photosOf(fullOne)).length, 2)
for (const token of [ANON_KEY, stranger.token, editor.token]) {
  const at = `${API_URL}/storage/v1/object`
  assert.ok((await call(`${at}/editor-proofs/${fullOne.photo_path}`, { token, method: 'GET' })).status >= 400, 'photo opened')
  assert.ok((await call(`${at}/public/editor-proofs/${fullOne.photo_path}`, { token, method: 'GET' })).status >= 400, 'photo opened as public')
  assert.deepEqual((await call(`${at}/list/editor-proofs`, { token, body: { prefix: `${fullOne.id}/photo` } })).data, [], 'photo listed')
}
await status(editor.act('suggestion.photo', { id: fullOne.id }), 403, 'editor opens the photo')
const { url: photoLink } = await status(admin.act('suggestion.photo', { id: fullOne.id }), 200, 'admin opens the photo')
assert.equal((await fetch(photoLink)).status, 200)
await status(admin.act('suggestion.delete', { id: goneOne.id }), 200, 'drop one with a photo')
assert.deepEqual(await photosOf(goneOne), [], 'its photo goes too')
const readBack = async (id) => (await rest(`mosques?id=eq.${id}`, { method: 'GET' })).data[0]
const named = { ...row, name: details.name }
await status(admin.act('mosque.save', { mosque: named, suggestionId: fullOne.id, hours: { opens: '05:00', closes: '' } }), 400, 'bad hours')
await status(admin.act('mosque.save', { mosque: named, suggestionId: fullOne.id, privatelyOwned: 'yes' }), 400, 'bad owner')
// Not named, all of it is as suggested.
const { id: fullId } = await status(admin.act('mosque.save', { mosque: named, suggestionId: fullOne.id }), 200, 'add it')
const listed = await readBack(fullId)
assert.deepEqual([listed.opens, listed.closes, listed.privately_owned], ['04:30:00', '21:30:00', true])
for (const path of [listed.photo_path, listed.photo_path.replace('.jpg', '-s.jpg')]) {
  assert.equal((await fetch(`${API_URL}/storage/v1/object/public/mosques/${path}`)).status, 200, 'the photo is public now')
}
assert.deepEqual(await photosOf(fullOne), [], 'no private copy stays')
const { id: bareId } = await status(admin.act('mosque.save', { mosque: { ...named, name: `Bare ${stamp}` }, suggestionId: bareOne.id, hours: { opens: '', closes: '' }, privatelyOwned: false, photo: false }), 200, 'add it changed')
const bare = await readBack(bareId)
assert.deepEqual([bare.opens, bare.privately_owned, bare.photo_path], [null, false, ''])
assert.deepEqual([await photosOf(bareOne), await suggested()], [[], []], 'an unwanted photo goes')
// Saving the details of a listed one leaves the rest alone, whatever is sent along.
await status(admin.act('mosque.save', { id: fullId, mosque: named, hours: { opens: '', closes: '' }, privatelyOwned: false, photo: false }), 200, 'save it again')
assert.deepEqual({ ...(await readBack(fullId)), updated_at: 0 }, { ...listed, updated_at: 0 })
await rest(`mosques?id=in.(${fullId},${bareId})`, { ...root, method: 'DELETE' })

// An editor who is removed is out at once.
await status(admin.act('editor.remove', { email: editor.email, mosqueId: own }), 200, 'remove editor')
await status(editor.act('mosques.list'), 403, 'removed editor')

await rest(`mosque_activities?title=eq.${encodeURIComponent(activity.title)}`, { ...root, method: 'DELETE' })
await rest(`admin_allowlist?email=eq.${admin.email}`, { ...root, method: 'DELETE' })
console.log('mosque access: all checks passed')
