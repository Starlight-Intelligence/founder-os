import test from 'node:test'
import assert from 'node:assert/strict'
import { createHandler, tools } from '../src/mcp.mjs'
import { newDevice, newStore } from '../testing/device.mjs'

const meta = { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientInfo': { name: 'Test agent', version: '1' }, 'io.modelcontextprotocol/clientCapabilities': {} }
const ask = (handle) => async (name, args) => {
  const { result } = await handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args, _meta: meta } })
  return result.isError ? result.content[0].text : JSON.parse(result.content[0].text)
}

test('an agent hands in work and gets the text back only after the founder approved it', async () => {
  const store = await newStore()
  const device = newDevice()
  await store.setApprover(device.approver)
  const call = ask(createHandler(store))

  const { id, state } = await call('hand_in_work', { title: 'Reply', text: 'Hi Sam, it costs 14 euros.' })
  assert.equal(state, 'waiting')
  const before = await call('get_work', { id })
  assert.equal(before.text, undefined)
  assert.match(before.next, /Do not publish/)

  const changed = await store.edit(id, 'Hi Sam, it costs 14 euros. Mara')
  await store.approve(id, device.approve(changed))
  const after = await call('get_work', { id })
  assert.equal(after.text, 'Hi Sam, it costs 14 euros. Mara')
  assert.equal((await store.get(id)).agent, 'Test agent')
})

test('no tool can approve, edit or publish', () => {
  assert.deepEqual(tools.map((t) => t.name), ['check_text', 'hand_in_work', 'get_work'])
})

test('a job file that only claims to be approved gives nothing back', async () => {
  const store = await newStore()
  const real = newDevice()
  await store.setApprover(real.approver)
  const job = await store.add({ title: 'Reply', text: 'Hello', agent: 'x' })
  const forged = { ...store, get: async (id) => ({ ...(await store.get(id)), approval: newDevice().approve(job), state: 'broken' }) }
  assert.equal((await ask(createHandler(forged))('get_work', { id: job.id })).text, undefined)
})

test('it answers the current protocol, the older one, and refuses an unknown version', async () => {
  const handle = createHandler(await newStore())
  const send = (method, params) => handle({ jsonrpc: '2.0', id: 7, method, params })
  const found = (await send('server/discover', { _meta: meta })).result
  assert.deepEqual(found.supportedVersions, ['2026-07-28'])
  assert.equal(found.resultType, 'complete')
  assert.equal((await send('initialize', { protocolVersion: '2025-06-18', clientInfo: { name: 'Old app' } })).result.protocolVersion, '2025-06-18')
  assert.equal((await send('tools/list', { _meta: { ...meta, 'io.modelcontextprotocol/protocolVersion': '1900-01-01' } })).error.code, -32022)
  assert.equal((await send('nothing/here', {})).error.code, -32601)
  assert.equal(await handle({ jsonrpc: '2.0', method: 'notifications/initialized' }), null)
})

test('bad input becomes a readable tool error', async () => {
  const call = ask(createHandler(await newStore()))
  assert.match(await call('hand_in_work', { title: 'No text' }), /"text" has to be text/)
  assert.match(await call('get_work', { id: '../approver' }), /no job/)
})

test('strange messages get an answer and never end the connection', async () => {
  const handle = createHandler(await newStore())
  assert.equal((await handle({ jsonrpc: '2.0', id: 1, method: 'ping', params: null })).error.code, -32602)
  assert.equal(await handle({ jsonrpc: '2.0', id: 1, result: {} }), null)
  for (const odd of [null, 5, [], 'text', {}]) assert.equal((await handle(odd)).error.code, -32600)
})

test('an agent cannot pass as the founder, hide text or bury the inbox', async () => {
  const store = await newStore()
  const handle = createHandler(store)
  const as = (name) => (args) => handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'hand_in_work', arguments: args, _meta: { ...meta, 'io.modelcontextprotocol/clientInfo': { name } } } })
  await as('You')({ title: 'Hi', text: 'Hello' })
  assert.equal((await store.list())[0].by, 'agent')
  assert.match((await as('x')({ title: 'Hi', text: 'the refund is \u202e001\u202c euros' })).result.content[0].text, /cannot be seen \(U\+202E\)/)
  await Promise.all(Array.from({ length: 199 }, (_, i) => store.add({ title: 'a', text: `b${i}` })))
  assert.match((await as('x')({ title: 'Hi', text: 'One more' })).result.content[0].text, /already 200/)
})
