import test from 'node:test'
import assert from 'node:assert/strict'
import { byMaker, chance, compareReport, countOwn, mergeSame, split, verdict } from '../src/compare.mjs'
import { createTest } from '../src/signature.mjs'

const row = (maker, signed, total = 6) => ({ maker, signed, total, serious: 0, cost: 0.01, seconds: 2 })
const own = (signed, total = 6) => ({ signed, total })

test('there is no winner when the owner turns down their own work', () => {
  assert.match(verdict([row('A', 6), row('B', 0)], own(5)).text, /clearly more/)
  assert.match(verdict([row('A', 6), row('B', 0)], own(4)).text, /does not count yet/)
})

test('each maker is counted apart, and a signed mistake does not count as signed', () => {
  const pieces = createTest({ ai: [{ text: 'a', makers: ['One'] }, { text: 'b', makers: ['One'] }, { text: 'c', makers: ['Two'] }, { text: 'd', makers: ['Two'] }], own: ['e'] })
  const done = pieces.map((p) => ({ ...p, signed: p.text !== 'a', serious: p.text === 'c' }))
  assert.deepEqual(byMaker(done), [{ maker: 'One', total: 2, signed: 1, serious: 0 }, { maker: 'Two', total: 2, signed: 1, serious: 1 }])
})

test('every piece can show what was asked, so the question does not give away who wrote it', () => {
  const pieces = createTest({ ai: [{ text: 'a', makers: ['One'], request: 'Price?' }], own: [{ text: 'b', request: 'Price?' }] })
  assert.ok(pieces.every((p) => p.request === 'Price?'))
})

test('the chance matches worked examples of Fisher’s exact test', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`)
  near(chance({ signed: 6, total: 6 }, { signed: 2, total: 6 }), 30 / 495)
  near(chance({ signed: 3, total: 4 }, { signed: 1, total: 4 }), 34 / 70)
  near(chance({ signed: 3, total: 6 }, { signed: 3, total: 6 }), 1)
})

const best = (...rows) => split(rows).best.map((r) => r.maker).join('')
test('a winner needs a difference that chance rarely gives', () => {
  assert.equal(best(row('A', 6), row('B', 3)), 'AB')
  assert.equal(best(row('A', 6), row('B', 2)), 'A')
  assert.equal(best(row('A', 6), row('B', 2), row('C', 2)), 'ABC', 'more models need a larger difference')
  assert.equal(best(row('A', 4, 4), row('B', 0, 4)), 'A')
})

test('the advice fits the result', () => {
  const say = (...rows) => Object.values(verdict(rows, own(6))).join('. ')
  assert.match(say(row('A', 6), row('B', 6), row('C', 0)), /Too close.*A and B.*clearly less by C/)
  assert.match(say(row('A', 0), row('B', 0)), /none of them/)
  assert.match(say(row('A', 4), row('B', 0)), /None of them is ready.*4 of 6, and it takes 5.*A did clearly better/)
  assert.match(say(row('A', 6), row('B', 3)), /Only A reached 5 of 6/)
  assert.match(say({ ...row('A', 0), serious: 6 }, { ...row('B', 0), serious: 6 }), /You would sign mistakes/)
  for (const bad of [say(row('A', 6), row('B', 3)), say(row('A', 0), row('B', 0)), say(row('A', 4), row('B', 4))]) assert.doesNotMatch(bad, /price or speed/)
})

test('the same answer from two models is read once and counts for both, also when it is the owner’s own', () => {
  const ask = (text, maker, request = 'Open today?') => ({ text, maker, request })
  const merged = mergeSame([ask('Yes.', 'One'), ask('Yes.\r', 'Two'), ask('Yes.', 'One', 'Do you deliver?')], [{ text: 'Yes.', request: 'Open today?' }])
  const pieces = createTest(merged).map((p) => ({ ...p, signed: true }))
  assert.equal(pieces.length, 2)
  assert.deepEqual(byMaker(pieces).map((r) => [r.maker, r.total]), [['One', 2], ['Two', 1]])
  assert.deepEqual(countOwn(pieces), { total: 1, signed: 1 })
})

test('the report says what the result does not show', () => {
  const report = compareReport([row('A', 6), row('B', 1)], { rules: 'Be kind.', own: own(6) })
  assert.match(report, /clearly more of the work by A[\s\S]*not a general ranking[\s\S]*Be kind/)
})
