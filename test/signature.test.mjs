import test from 'node:test'
import assert from 'node:assert/strict'
import { answer, createTest, FULL, needed, ownLimit, report, result } from '../src/signature.mjs'
import * as sample from '../src/signature-sample.mjs'

const set = (n, name) => Array.from({ length: n }, (_, i) => `${name} ${i}`)
const full = () => createTest({ ai: set(12, 'draft'), own: set(8, 'mine') })
// Turns down the first `ai` AI pieces and the first `own` own pieces.
const run = ({ ai = 0, own = 0 } = {}, pieces = full()) => {
  const left = { ai, own }
  return pieces.reduce((all, p, i) => answer(all, i, left[p.by]-- > 0 ? { signed: false, reason: 'rule 2' } : { signed: true }), pieces)
}

test('a full test needs 10 of 12, and allows 2 of your 8 to be turned down', () => {
  assert.equal(needed(FULL.ai), 10)
  assert.equal(ownLimit(FULL.own), 2)
})

test('10 of 12 works and 9 of 12 does not', () => {
  assert.equal(result(run({ ai: 2 })).verdict, 'works')
  assert.equal(result(run({ ai: 3 })).verdict, 'short')
})

test('one signed AI piece with a wrong fact is enough to stop it', () => {
  const pieces = run()
  const i = pieces.findIndex((p) => p.by === 'ai')
  assert.equal(result(pieces.map((p, n) => (n === i ? { ...p, serious: true } : p))).verdict, 'mistake')
})

test('a wrong fact in a piece you did not sign does not count twice', () => {
  const pieces = run({ ai: 1 }).map((p) => (p.by === 'ai' && !p.signed ? { ...p, serious: true } : p))
  assert.equal(result(pieces).verdict, 'works')
})

test('turning down 3 of your own 8 means the rules are unclear, whatever the AI scored', () => {
  assert.equal(result(run({ own: 2 })).verdict, 'works')
  assert.equal(result(run({ own: 3 })).verdict, 'unclear')
  assert.equal(result(run({ own: 3, ai: 12 })).verdict, 'unclear')
})

test('a small test is always marked as practice', () => {
  assert.equal(result(run()).practice, false)
  assert.equal(result(run({}, createTest({ ai: set(12, 'a'), own: set(7, 'b') }))).practice, true)
  assert.match(report(run({}, createTest(sample))), /Practice only/)
})

test('no result while a piece is unanswered, and no refusal without a reason', () => {
  assert.throws(() => result(full()), /no answer/)
  assert.throws(() => answer(full(), 0, { signed: false, reason: ' ' }), /which rule/)
})

test('empty, repeated and missing pieces are refused', () => {
  assert.throws(() => createTest({ ai: ['a', ' '], own: ['b'] }), /empty/)
  assert.throws(() => createTest({ ai: ['a'], own: ['a\r\n'] }), /same/)
  assert.throws(() => createTest({ ai: ['a'], own: [] }), /of your own/)
})

test('the order is shuffled and every piece survives', () => {
  const orders = new Set()
  for (let i = 0; i < 40; i++) {
    const pieces = full()
    assert.equal(pieces.filter((p) => p.by === 'ai').length, 12)
    orders.add(pieces.map((p) => p.text).join())
  }
  assert.ok(orders.size > 30)
})

test('every position is equally likely to hold an AI piece', () => {
  const hits = Array(20).fill(0)
  for (let i = 0; i < 4000; i++) full().forEach((p, n) => (hits[n] += p.by === 'ai'))
  for (const n of hits) assert.ok(Math.abs(n / 4000 - 0.6) < 0.05, String(n))
})

test('the report names every piece and its limits', () => {
  const text = report(run({ ai: 2 }), '2026-12-22T10:00:00.000Z')
  assert.match(text, /10 of 12 \| 10/)
  assert.equal(text.match(/^\d+\. /gm).length, 20)
  assert.match(text, /can miss problems/)
})
