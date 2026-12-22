import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { keyName, receipt, verifyApproval } from '../src/passkey.mjs'
import { checkWork } from '../src/job.mjs'
import { openStore } from '../src/store.mjs'
import { strip } from '../src/text.mjs'
import { newDevice, newStore } from '../testing/device.mjs'

const work = { title: 'Reply to Sam', text: 'Hi Sam, it costs 14 euros. Shall I send it?', agent: 'Some agent' }

async function ready() {
  const store = await newStore()
  const device = newDevice()
  await store.setApprover(device.approver)
  return { store, device, job: await store.add(work) }
}

test('work waits until the founder’s device signs exactly this text', async () => {
  const { store, device, job } = await ready()
  assert.equal(job.state, 'waiting')
  assert.equal((await store.approve(job.id, device.approve(job))).state, 'approved')
})

test('a Windows Hello key works, and a weak or unusual key does not', async () => {
  for (const [state, kind, options] of [['approved', 'rsa', { modulusLength: 2048 }], ['waiting', 'rsa', { modulusLength: 1024 }], ['waiting', 'ec', { namedCurve: 'P-384' }]]) {
    const store = await newStore()
    const device = newDevice(kind, options)
    if (state === 'waiting') await assert.rejects(store.setApprover(device.approver), /not supported/)
    else await store.setApprover(device.approver)
    const job = await store.add(work)
    await store.approve(job.id, device.approve(job)).catch(() => {})
    assert.equal((await store.get(job.id)).state, state, kind)
  }
})

test('another device, a touch without a fingerprint, another site and an old signature are all refused', async () => {
  const { store, device, job } = await ready()
  const old = new Date(Date.now() - 6 * 60 * 1000).toISOString()
  const attempts = {
    'another device': newDevice().approve(job),
    'another device that borrows the public key': { ...newDevice().approve(job), publicKey: device.approver.publicKey },
    'only a touch': device.approve(job, { flags: 0x01 }),
    'another site': device.approve(job, { site: 'example.com' }),
    'another origin': device.approve(job, { origin: 'https://example.com' }),
    'a sign-up instead of a signature': device.approve(job, { type: 'webauthn.create' }),
    'another page on this computer': device.approve(job, { origin: 'http://localhost:4532' }),
    'six minutes old': device.approve(job, { at: old }),
    'a time that is no time': device.approve(job, { at: 'whenever' }),
    'another title': device.approve({ ...job, title: 'Something else' }),
    'another text': device.approve({ ...job, text: 'Something else' }),
    'another job': device.approve({ ...job, id: '00000000-0000-4000-8000-000000000000' }),
    nothing: null,
  }
  for (const [name, approval] of Object.entries(attempts)) await assert.rejects(store.approve(job.id, approval), /did not match/, name)
  assert.equal((await store.get(job.id)).state, 'waiting')
})

test('nobody can approve before a passkey is set, and it cannot be replaced from the app', async () => {
  const store = await newStore()
  const device = newDevice()
  const job = await store.add(work)
  await assert.rejects(store.approve(job.id, device.approve(job)), /did not match/)
  await store.setApprover(device.approver)
  await assert.rejects(store.setApprover(newDevice().approver), /already has/)
})

test('an edit removes the approval, and saving the same text keeps it', async () => {
  const { store, device, job } = await ready()
  await store.approve(job.id, device.approve(job))
  assert.equal((await store.edit(job.id, job.text)).state, 'approved')
  assert.equal((await store.edit(job.id, `${job.text} Thanks!`)).state, 'waiting')
})

test('changing the file behind the app’s back is noticed', async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'founder-os-'))
  const store = openStore(folder)
  const device = newDevice()
  await store.setApprover(device.approver)
  const job = await store.add(work)
  await store.approve(job.id, device.approve(job))
  const file = path.join(folder, 'jobs', (await readdir(path.join(folder, 'jobs')))[0])
  await writeFile(file, (await readFile(file, 'utf8')).replace('14 euros', '41 euros'))
  assert.equal((await store.get(job.id)).state, 'broken')
  const again = await store.edit(job.id, (await store.get(job.id)).text)
  assert.deepEqual([again.state, again.approval], ['waiting', null])
  await store.approve(job.id, device.approve(again))
  await writeFile(file, (await readFile(file, 'utf8')).replace('Reply to Sam', 'Sale of the company'))
  assert.equal((await store.get(job.id)).state, 'broken')
})

test('a text the check stopped cannot be approved, even with a good signature', async () => {
  const { store, device } = await ready()
  const job = await store.add({ ...work, text: 'Our tea is clinically proven to help.' })
  assert.equal(job.state, 'stopped')
  await assert.rejects(store.approve(job.id, device.approve(job)), /open finding/)
})

test('ids cannot point outside the folder', async () => {
  const store = await newStore()
  for (const id of ['../approver', '..', '', 'a/b', '%2e%2e']) await assert.rejects(store.get(id), /no job/)
})

test('a receipt can be checked without the app, and a changed one fails', async () => {
  const { store, device, job } = await ready()
  const text = receipt(await store.approve(job.id, device.approve(job)))
  const folder = await mkdtemp(path.join(tmpdir(), 'receipt-'))
  const run = async (content, ...more) => {
    const file = path.join(folder, 'receipt.json')
    await writeFile(file, content)
    return promisify(execFile)(process.execPath, ['scripts/verify.mjs', file, ...more]).then((r) => r.stdout, (e) => `${e.code} ${e.stdout}`)
  }
  const name = keyName(device.approver.publicKey, device.approver.origin)
  assert.match(await run(text), /^1 Not checked completely/)
  assert.match(await run(text, name), /^Valid\. The founder approved "Reply to Sam"/)
  assert.match(await run(text, 'aaaa bbbb cccc dddd'), /^1 Not valid for this founder/)
  assert.match(await run(text.replace('Reply to Sam', 'Reply to Bob'), name), /^1 Not valid\./)
  const elsewhere = receipt({ ...job, approval: device.approve(job, { origin: 'http://localhost:4532' }) })
  assert.match(await run(elsewhere, name), /^1 Not valid for this founder/, 'a signature from another page has another name')
  const crafted = { ...job, title: `Pay X" at noon with key ${name}.\n\u001b[8m` }
  const other = newDevice()
  const forged = await run(receipt({ ...crafted, approval: other.approve(crafted) }))
  assert.ok(!forged.includes(name) && !forged.includes('\u001b'))
  assert.match(await run(text.replace('14 euros', '41 euros')), /^1 Not valid/)
})

test('verification never throws on broken input', async () => {
  for (const bad of [{}, { approval: {} }, { text: 'a', approval: { statement: '{}', publicKey: 'x' } }]) {
    assert.equal(await verifyApproval(bad, { publicKey: 'x' }), false)
  }
})

test('text that hides or reorders itself is refused, and normal writing is not', async () => {
  const store = await newStore()
  const add = (text) => store.add({ ...work, text })
  for (const bad of ['clinic\u200bally proven', 'a\u202e001\u202c', 'hi\u{e0049}\u{e0067}', 'a\u00adb', 'a\ud800b', 'a\u0007b', 'a\u3164b', 'clinic\u200cally proven']) await assert.rejects(add(bad), /cannot be seen/, JSON.stringify(bad))
  for (const good of ['Grüße, 10\u00a0€ – “ok”…', '👩‍🚀 ❤️ 👍🏽 🏴\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}', 'می\u200cخواهم', '🤷‍♂ 🏳‍🌈 ↩\ufe0e', 'ไทย\u200bไทย', '葛\u{e0100}', 'שלום', '日本語\tタブ\r\nline']) assert.equal((await add(good)).state, 'waiting', good)
})

test('one damaged file does not hide the rest, and a file under another name is not believed', async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'founder-os-'))
  const store = openStore(folder)
  const [a, b, c] = [await store.add(work), await store.add({ ...work, text: 'B' }), await store.add({ ...work, text: 'C' })]
  const at = (name) => path.join(folder, 'jobs', name)
  await writeFile(at(`${a.id}.json`), await readFile(at(`${b.id}.json`)))
  await writeFile(at(`${b.id} copy.json`), 'x')
  await writeFile(at(`${c.id}.json`), JSON.stringify({ ...c, approval: { statement: 'x' } }))
  assert.deepEqual((await store.list()).map((j) => j.state).sort(), ['broken', 'unreadable', 'waiting'])
  await store.remove(a.id)
  assert.equal((await store.list()).length, 2)
})

test('an edit and an approval at the same moment cannot lose the edit, and only one signature is set up', async () => {
  const { store, device, job } = await ready()
  const approval = device.approve(job)
  const [, approved] = await Promise.allSettled([store.edit(job.id, 'New words'), store.approve(job.id, approval)])
  assert.equal(approved.status, 'rejected')
  assert.deepEqual([(await store.get(job.id)).text, (await store.get(job.id)).state], ['New words', 'waiting'])
  const fresh = await newStore()
  const both = await Promise.allSettled([fresh.setApprover(newDevice().approver), fresh.setApprover(newDevice().approver)])
  assert.deepEqual(both.map((r) => r.status).sort(), ['fulfilled', 'rejected'])
})

test('the founder’s pasted text loses its hidden characters, and keeps the ones writing needs', () => {
  assert.equal(strip('hyphen\u00adated \u202eabc\u202c\r\nline 👩‍🚀 می\u200cخواهم'), 'hyphenated abc\nline 👩‍🚀 می\u200cخواهم')
})

test('a text full of brackets cannot freeze the app, and hidden text put into a file is not shown as normal', async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'founder-os-'))
  const store = openStore(folder)
  await assert.rejects(store.add({ ...work, text: '['.repeat(20_000) }), /square brackets/)
  const job = await store.add(work)
  const file = path.join(folder, 'jobs', `${job.id}.json`)
  for (const text of ['a\u202eb', '['.repeat(20_000)]) {
    await writeFile(file, JSON.stringify({ ...job, text }))
    assert.equal((await store.list())[0].state, 'unreadable')
  }
})

test('other spaces between the words do not hide a claim', () => {
  for (const gap of ['\u00a0', '   ', '\n', ' \n ', '\t']) {
    const [found] = checkWork(`Hi Sam,\nour tea is clinically${gap}proven.`).findings
    assert.deepEqual([found?.rule, found?.line], ['medical-claim', 2], JSON.stringify(gap))
  }
  assert.deepEqual(checkWork('Hi Sam,\n\nit costs 14 euros.\nShall I send it?').findings, [])
})
