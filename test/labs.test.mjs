import test from 'node:test'
import assert from 'node:assert/strict'
import { MAX_OUTPUT, mostItCanCost, openLabs, toLabs } from '../src/labs.mjs'

const model = (id, owned_by, released, more = {}) => ({ id, owned_by, released, name: id, type: 'language', tags: [], pricing: { input: '0.000002', output: '0.00001' }, ...more })
const catalogue = [
  model('one/old', 'one', 1), model('one/new', 'one', 2), model('one/new-batch', 'one', 3), model('one/new-fast', 'one', 3),
  model('two/a', 'two', 1), model('two/picture', 'two', 2, { type: 'image' }), model('two/draws', 'two', 2, { tags: ['image-generation'] }), model('three/free', 'three', 1, { pricing: {} }),
]
function service(answer = { choices: [{ message: { content: ' Hello ' }, finish_reason: 'stop' }], usage: { prompt_tokens: 100, completion_tokens: 50 } }, status = 200) {
  const calls = []
  const fetch = async (url, options = {}) => {
    calls.push({ url, ...options })
    if (url.startsWith('http://local')) throw new Error('not running')
    if (url.endsWith('/models')) return Response.json({ data: catalogue })
    return Response.json(answer, { status })
  }
  return { calls, fetch }
}
const open = (s, key = 'secret') => openLabs({ key, gateway: 'https://gateway/v1', local: 'http://local/v1', fetch: s.fetch })
const job = { model: 'one/new', source: 'gateway', rules: 'Be kind.', request: 'How much is it?' }

test('models are grouped by lab, newest first, without variants, pictures or unknown prices', () => {
  assert.deepEqual(toLabs(catalogue, 'gateway').map((l) => [l.lab, l.models.map((m) => m.id)]), [['one', ['one/new', 'one/old']], ['two', ['two/a']]])
})

test('a model is never asked for more text than it can write', () => {
  const [{ models }] = toLabs([model('one/small', 'one', 1, { max_tokens: 4000 })], 'gateway')
  assert.equal(models[0].limit, 4000)
})

test('without a key the gateway is never contacted', async () => {
  const s = service()
  assert.deepEqual(await open(s, '').list(), { connected: false, labs: [], problems: [] })
  assert.ok(s.calls.every((c) => c.url.startsWith('http://local')))
})

test('a request carries the privacy settings, and the key stays out of the answer', async () => {
  const s = service()
  const labs = open(s)
  assert.ok(!JSON.stringify(await labs.list()).includes('secret'))
  const answer = await labs.write(job)
  const sent = s.calls.at(-1)
  assert.equal(sent.headers.authorization, 'Bearer secret')
  assert.deepEqual(JSON.parse(sent.body).providerOptions.gateway, { disallowPromptTraining: true, zeroDataRetention: true })
  assert.equal(answer.text, 'Hello')
  assert.ok(Math.abs(answer.cost - (100 * 0.000002 + 50 * 0.00001)) < 1e-12)
  assert.ok(answer.cost < mostItCanCost({ input: 0.000002, output: 0.00001, limit: MAX_OUTPUT }, job))
  assert.equal(JSON.parse(sent.body).max_tokens, MAX_OUTPUT)
})

test('a model outside the list, an empty answer, a cut-off answer and an error are all refused', async () => {
  await assert.rejects(open(service()).write(job), /not in the list/)
  for (const [answer, status, problem] of [
    [{ choices: [{ message: { content: ' ' } }] }, 200, /empty/],
    [{ choices: [{ message: { content: 'Half a sen' }, finish_reason: 'length' }] }, 200, /cut off/],
    [{ error: 'No ZDR providers available' }, 400, /No ZDR.*400/],
  ]) {
    const labs = open(service(answer, status))
    await labs.list()
    await assert.rejects(labs.write(job), problem)
  }
})

test('the highest cost counts bytes and the highest price', () => {
  const [{ models: [m] }] = toLabs([model('one/tiers', 'one', 1, { pricing: { input: '0.1', output: '1', input_tiers: [{ cost: '0.1' }, { cost: '0.5' }] } })], 'gateway')
  assert.equal(m.input, 0.5)
  const price = { input: 1, output: 0, limit: 0 }
  const more = mostItCanCost(price, { rules: '', request: 'မ'.repeat(100) }) - mostItCanCost(price, { rules: '', request: 'a'.repeat(100) })
  assert.equal(more, 200)
})

test('the key never shows up in an error', async () => {
  assert.throws(() => openLabs({ key: 'secret\nabc' }), (e) => /does not belong in a key/.test(e.message) && !e.message.includes('secret'))
  const labs = open(service({ error: { message: 'Bad key secret' } }, 401))
  await labs.list()
  await assert.rejects(labs.write(job), (e) => e.message === 'Bad key your key (401)')
})

test('a failed answer says what it cost, or that nobody knows', async () => {
  const cost = async (answer) => { const labs = open(service(answer)); await labs.list(); return labs.write(job).then((a) => a.cost, (e) => e.cost) }
  const cut = { choices: [{ message: { content: 'Half' }, finish_reason: 'length' }] }
  assert.equal(await cost({ ...cut, usage: { prompt_tokens: 0, completion_tokens: 10_000 } }), 0.1)
  assert.equal(await cost(cut), null)
  assert.equal(await cost({ choices: [{ message: { content: 'Hello' } }] }), null)
})

test('cloud models of Ollama do not count as local', () => {
  assert.deepEqual(toLabs([{ id: 'gemma4:e2b' }, { id: 'gpt-oss:120b-cloud' }, { id: 'big:cloud' }], 'local')[0].models.map((m) => m.id), ['gemma4:e2b'])
})
