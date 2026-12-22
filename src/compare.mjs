// Which lab's work would the owner sign? Prepares the texts of a blind test and counts the answers for each maker.
import { needed, ownLimit } from './signature.mjs'

// With fewer requests even a perfect score against zero can be chance.
export const FEWEST = 4

/** Two makers can give the same answer. The owner reads it once and it counts for both. */
export function mergeSame(ai, own) {
  const plain = (text) => text.replace(/\r\n?/g, '\n').trim()
  const same = (a, b) => plain(a.request) === plain(b.request) && plain(a.text) === plain(b.text)
  const texts = []
  for (const { maker, ...piece } of ai) {
    const seen = texts.find((t) => same(t, piece))
    if (seen) seen.makers.push(maker)
    else texts.push({ ...piece, makers: [maker], ...(own.some((o) => same(o, piece)) && { alsoOwn: true }) })
  }
  return { ai: texts, own: own.filter((o) => !texts.some((t) => same(t, o))) }
}

export function countOwn(pieces) {
  const own = pieces.filter((p) => p.by === 'own' || p.alsoOwn)
  return { total: own.length, signed: own.filter((p) => p.signed).length }
}

// Best first. A signed mistake counts against the maker.
export function byMaker(pieces) {
  const makers = new Map()
  for (const p of pieces) for (const maker of p.makers ?? []) {
    const row = makers.get(maker) ?? { maker, total: 0, signed: 0, serious: 0 }
    row.total += 1
    if (p.signed && p.serious) row.serious += 1
    else if (p.signed) row.signed += 1
    makers.set(maker, row)
  }
  return [...makers.values()].sort((a, b) => b.signed / b.total - a.signed / a.total || a.serious - b.serious || a.maker.localeCompare(b.maker))
}

const choose = (n, k) => {
  if (k < 0 || k > n) return 0
  let ways = 1
  for (let i = 1; i <= k; i++) ways = (ways * (n - k + i)) / i
  return ways
}

// Fisher's exact test: how often would chance alone give a difference at least this large?
export function chance(a, b) {
  const signed = a.signed + b.signed
  const odds = (k) => (choose(a.total, k) * choose(b.total, signed - k)) / choose(a.total + b.total, signed)
  const seen = odds(a.signed)
  let sum = 0
  for (let k = 0; k <= signed; k++) if (odds(k) <= seen * (1 + 1e-9)) sum += odds(k)
  return Math.min(1, sum)
}

/** Splits the makers into those that could be the best and those where chance is an unlikely explanation. */
export function split([best, ...rest]) {
  const worse = rest.filter((row) => best.signed / best.total > row.signed / row.total && chance(best, row) < 0.1 / rest.length)
  return { best: [best, ...rest.filter((row) => !worse.includes(row))], worse }
}

const names = (rows) => rows.map((r) => r.maker).join(' and ')

export function verdict(rows, own) {
  // An owner who turns down their own work is judging by rules nobody wrote down, so no model could follow them.
  if (own.total - own.signed > ownLimit(own.total)) {
    return { title: 'The rules need work first', text: 'You turned down too much of your own work, so this does not count yet. Write down what was wrong with it, add that to your rules and test again.' }
  }
  const { best, worse } = split(rows)
  const [{ signed, total }] = best
  const clear = best.length === 1 && worse.length > 0
  const worst = worse.length ? ` You would sign clearly less by ${names(worse)}.` : ''
  if (!signed && rows.some((r) => r.serious)) {
    return { title: 'You would sign mistakes', text: 'Every text you signed had a wrong price, fact or promise in it. Add the right ones to your rules and test again.' }
  }
  if (!signed) return { title: 'You would sign none of them', text: 'Read your reasons below. They usually show which rule or fact the models did not have. Add it and test again.' }
  const passed = best.filter((r) => r.signed >= needed(r.total))
  if (!passed.length) {
    return {
      title: 'None of them is ready for your name',
      text: `The best one got ${signed} of ${total}, and it takes ${needed(total)}.${clear ? ` ${names(best)} did clearly better than the rest.` : worst} Add what was missing to your rules and test again.`,
    }
  }
  if (clear) return { title: 'You would sign one of them more often', text: `You would sign clearly more of the work by ${names(best)}.` }
  if (passed.length === 1) {
    return { title: 'One of them passed', text: `Only ${names(passed)} reached ${needed(total)} of ${total}. The lead over ${names(best.slice(1))} can still be chance, so test more cases before you rely on it.${worst}` }
  }
  return { title: 'Too close to call', text: `The difference between ${names(passed)} can easily be chance.${worst} Choose between them on price or speed, or test more cases.` }
}

export function compareReport(rows, { rules, own, at = new Date().toISOString() }) {
  const line = (r) => `| ${r.maker} | ${r.signed} of ${r.total} | ${r.serious} | ${r.cost === null ? 'unknown' : r.cost.toFixed(4)} | ${r.seconds.toFixed(1)} |`
  const { title, text } = verdict(rows, own)
  return `# ${title}

Finished at: ${at}
${text}

You would sign ${own.signed} of ${own.total} of your own texts.

| Model | You would sign | Signed with a mistake | Cost of all texts in dollars | Average seconds |
|---|---|---|---|---|
${rows.map(line).join('\n')}

You read every text without knowing who wrote it. The first answer of each model counted.
This says which work you would sign for these cases. It is not a general ranking.

## The rules every model received

${rules.trim() || 'None'}
`
}
