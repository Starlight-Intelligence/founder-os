import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer, request } from 'node:http'
import { openLabs } from '../src/labs.mjs'
import { createApp } from '../src/server.mjs'
import { newDevice, newStore } from '../testing/device.mjs'

async function start(t) {
  const store = await newStore()
  let app
  const server = createServer((req, res) => app(req, res))
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  t.after(() => server.close())
  const { port } = server.address()
  app = createApp({ store, port, labs: openLabs({ local: 'http://127.0.0.1:1/v1' }) })
  const home = `http://localhost:${port}`
  const send = (path, { method = 'GET', headers = {}, body } = {}) => new Promise((done, fail) => {
    const req = request({ host: '127.0.0.1', port, path, method, headers: { host: `localhost:${port}`, ...headers } }, async (res) => {
      let text = ''
      for await (const part of res) text += part
      done({ code: res.statusCode, text, json: () => JSON.parse(text) })
    })
    req.on('error', fail)
    req.end(body)
  })
  const post = (path, value, more = {}) => send(path, { method: 'POST', body: JSON.stringify(value), headers: { origin: home, 'content-type': 'application/json', ...more } })
  return { store, send, post, home }
}

test('the whole route: work comes in, the founder signs, the receipt is ready', async (t) => {
  const { store, post, send, home } = await start(t)
  const device = newDevice()
  await post('/api/approver', device.approver)
  assert.equal((await store.approver()).origin, home)
  const job = await store.add({ title: 'Reply', text: 'Hello Sam', agent: 'x' })
  const { statement } = (await post(`/api/jobs/${job.id}/challenge`, { sha256: job.sha256, title: job.title })).json()
  const done = await post(`/api/jobs/${job.id}/approve`, device.approve(job, { at: JSON.parse(statement).at, origin: home }))
  assert.equal(done.json().state, 'approved')
  assert.equal((await send(`/api/jobs/${job.id}/receipt`)).json().text, 'Hello Sam')
})

test('the founder never signs a text that changed underneath the page', async (t) => {
  const { store, post } = await start(t)
  await post('/api/approver', newDevice().approver)
  const job = await store.add({ title: 'Reply', text: 'Hello Sam', agent: 'x' })
  await store.edit(job.id, 'Hello Sam, it is free')
  assert.match((await post(`/api/jobs/${job.id}/challenge`, { sha256: job.sha256, title: job.title })).json().error, /text changed/)
})

test('other websites and other names for this computer are refused', async (t) => {
  const { store, post, send } = await start(t)
  assert.equal((await send('/api/jobs', { headers: { host: 'evil.example' } })).code, 403)
  assert.equal((await post('/api/jobs', { title: 'a', text: 'b' }, { origin: 'https://evil.example' })).code, 403)
  assert.equal((await post('/api/jobs', { title: 'a', text: 'b' }, { 'content-type': 'text/plain' })).code, 403)
  assert.equal((await send('/api/jobs', { headers: { 'sec-fetch-site': 'cross-site' } })).code, 403)
  assert.equal((await store.list()).length, 0)
})

test('only the app’s own files are served', async (t) => {
  const { send } = await start(t)
  assert.equal((await send('/demo/')).code, 200)
  for (const path of ['/package.json', '/work/approver.json', '/scripts/serve.mjs', '/demo/../scripts/serve.mjs', '/demo/%2e%2e/scripts/serve.mjs', '/.git/config']) assert.equal((await send(path)).code, 404, path)
})

test('a signature from another page on this computer, or one the app did not ask for, is refused', async (t) => {
  const { store, post, home } = await start(t)
  const device = newDevice()
  await post('/api/approver', device.approver)
  const job = await store.add({ title: 'Transfer', text: 'Send the domain to Mallory.', agent: 'x' })
  const approve = (approval) => post(`/api/jobs/${job.id}/approve`, approval).then((r) => r.json().error)
  assert.match(await approve(device.approve(job, { origin: home })), /not made here/)
  const ask = async () => JSON.parse((await post(`/api/jobs/${job.id}/challenge`, { sha256: job.sha256, title: job.title })).json().statement).at
  assert.match(await approve(device.approve(job, { at: await ask(), origin: 'http://localhost:4532' })), /did not match/)
  const once = device.approve(job, { at: await ask(), origin: home })
  assert.equal(await approve(once), undefined)
  assert.match(await approve(once), /used before/)
})

test('a strange address does not stop the app', async (t) => {
  const { send } = await start(t)
  for (const path of ['//', '///x', 'http://[', '/%', '/%00', '*', '/app/%E0%A4%A']) assert.ok((await send(path)).code >= 400, path)
  assert.equal((await send('/app/')).code, 200)
})

test('the founder never signs a title they did not see, and pasted text is cleaned', async (t) => {
  const { store, post } = await start(t)
  await post('/api/approver', newDevice().approver)
  const { id, sha256, text } = (await post('/api/jobs', { title: 'Quote', text: 'soft\u00adly' })).json()
  assert.equal(text, 'softly')
  assert.match((await post(`/api/jobs/${id}/challenge`, { sha256, title: 'Other' })).json().error, /text changed/)
  assert.ok((await store.get(id)).by === 'founder')
})
