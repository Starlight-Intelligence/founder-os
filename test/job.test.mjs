import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { company, draft, suggestions } from '../src/company.mjs'
import { approve, check, createJob, edit, receipt } from '../src/job.mjs'

const fresh = () => createJob({ title: 'Launch page', company: company.name, text: draft })
const fixed = () => {
  let text = draft
  for (const [from, to] of Object.entries(suggestions)) text = text.replace(from, to)
  return edit(fresh(), text)
}

test('the sample draft is stopped for a health claim and an unsourced number', () => {
  assert.deepEqual(check(draft).findings.map((f) => f.rule), ['medical-claim', 'uncited-statistic'])
})

test('a stopped draft cannot be approved', async () => {
  await assert.rejects(approve(fresh(), { by: 'Mara' }), /2 open finding/)
})

test('fixing only one of the two lines is not enough', async () => {
  for (const [from, to] of Object.entries(suggestions)) {
    await assert.rejects(approve(edit(fresh(), draft.replace(from, to)), { by: 'Mara' }), /1 open finding/)
  }
})

test('every suggestion replaces a real line and the result passes', () => {
  for (const from of Object.keys(suggestions)) assert.ok(draft.split('\n').includes(from))
  assert.equal(check(fixed().text).passed, true)
})

test('an approval needs a name', async () => {
  await assert.rejects(approve(fixed(), { by: '  ' }), /needs a name/)
})

test('an edit removes the approval', async () => {
  const approved = await approve(fixed(), { by: 'Mara' })
  assert.ok(approved.approval)
  assert.equal(edit(approved, `${approved.text} `).approval, null)
})

test('a receipt is refused without an approval or when the text was swapped', async () => {
  await assert.rejects(receipt(fixed()), /no approval/)
  const approved = await approve(fixed(), { by: 'Mara' })
  await assert.rejects(receipt({ ...approved, text: draft }), /changed after approval/)
})

test('the receipt names what was stopped, who approved and the exact text', async () => {
  const approved = await approve(fixed(), { by: 'Mara', at: '2026-01-02T03:04:05.000Z' })
  const text = await receipt(approved)
  for (const part of ['"clinically proven"', '"42% better"', 'Approved by: Mara', approved.text, 'fictional']) {
    assert.ok(text.includes(part), part)
  }
  assert.ok(text.includes(createHash('sha256').update(approved.text).digest('hex')))
})

test('every link in the company map points at a record', () => {
  const ids = new Set(company.records.map((r) => r.id))
  for (const r of company.records) for (const id of r.links) assert.ok(ids.has(id), `${r.id} -> ${id}`)
})

test('Claims Guard is the unmodified file from its recorded source', async () => {
  const dir = new URL('../vendor/claims-guard/', import.meta.url)
  const source = JSON.parse(await readFile(new URL('source.json', dir), 'utf8'))
  const file = await readFile(new URL('claims-guard.mjs', dir))
  assert.equal(createHash('sha256').update(file).digest('hex'), source.sha256)
})
