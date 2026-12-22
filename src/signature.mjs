// The signature test: the owner reads unlabelled pieces and answers one question, "Would you sign this?"
// The rules are written down before the test, so nobody can move them afterwards.
export const FULL = { ai: 12, own: 8 }

// Five of every six AI pieces have to be signed: 10 of 12.
export const needed = (total) => total - Math.floor(total / 6)
// Turning down more than a quarter of your own work means the rules are unclear: 3 or more of 8.
export const ownLimit = (total) => Math.floor(total / 4)

function below(n) {
  const limit = Math.floor(2 ** 32 / n) * n
  const box = new Uint32Array(1)
  do crypto.getRandomValues(box)
  while (box[0] >= limit)
  return box[0] % n
}

export function createTest({ ai, own }, random = below) {
  // A piece can be plain text, or a text with what was asked and, for AI, who made it.
  const clean = (piece) => {
    const { text, ...more } = typeof piece === 'string' ? { text: piece } : piece
    return { ...more, text: text.replace(/\r\n?/g, '\n').trim() }
  }
  const pieces = [
    ...ai.map((piece) => ({ ...clean(piece), by: 'ai' })),
    ...own.map((piece) => ({ ...clean(piece), by: 'own' })),
  ]
  if (!ai.length || !(own.length || ai.some((p) => p.alsoOwn))) throw new Error('The test needs pieces by AI and pieces of your own.')
  if (pieces.some((p) => !p.text)) throw new Error('One of the pieces is empty.')
  if (new Set(pieces.map((p) => JSON.stringify([p.request, p.text]))).size !== pieces.length) throw new Error('Two of the pieces are the same.')
  for (let i = pieces.length - 1; i > 0; i--) {
    const j = random(i + 1)
    ;[pieces[i], pieces[j]] = [pieces[j], pieces[i]]
  }
  return pieces.map((piece) => ({ ...piece, signed: null, reason: '', serious: false }))
}

export function answer(pieces, index, { signed, reason = '' }) {
  if (!signed && !reason.trim()) throw new Error('Say which rule it breaks.')
  return pieces.map((p, i) => (i === index ? { ...p, signed, reason: signed ? '' : reason.trim() } : p))
}

export function result(pieces) {
  if (pieces.some((p) => p.signed === null)) throw new Error('Some pieces have no answer yet.')
  const count = (by, test = () => true) => pieces.filter((p) => p.by === by && test(p)).length
  const ai = { total: count('ai'), signed: count('ai', (p) => p.signed) }
  const own = { total: count('own'), signed: count('own', (p) => p.signed) }
  const serious = count('ai', (p) => p.signed && p.serious)
  const need = needed(ai.total)
  const verdict = serious
    ? 'mistake'
    : own.total - own.signed > ownLimit(own.total)
      ? 'unclear'
      : ai.signed < need
        ? 'short'
        : 'works'
  return { verdict, ai, own, need, serious, practice: ai.total < FULL.ai || own.total < FULL.own }
}

export const meaning = {
  works: 'It works. You signed enough of the AI pieces, and none of those had a wrong price, fact or promise.',
  short: 'Not yet. You signed too few of the AI pieces. The reasons below say what to fix.',
  mistake: 'Not yet. You signed an AI piece with a wrong price, fact or promise. It would have gone out.',
  unclear: 'No result. You turned down too much of your own work, so the written rules are not clear enough. Fix the rules and test again.',
}

export function report(pieces, at = new Date().toISOString()) {
  const r = result(pieces)
  const line = (p, i) =>
    `${i + 1}. ${p.by === 'ai' ? 'AI' : 'Yours'}, ${p.signed ? 'signed' : `not signed: ${p.reason}`}${p.signed && p.serious ? ', wrong price, fact or promise' : ''}`
  return `# Signature test

Finished at: ${at}
${meaning[r.verdict]}
${r.practice ? `\nPractice only. A full test has at least ${FULL.ai} AI pieces and ${FULL.own} of your own.\n` : ''}
| | Signed | Needed |
|---|---|---|
| Written by AI | ${r.ai.signed} of ${r.ai.total} | ${r.need} |
| Your own | ${r.own.signed} of ${r.own.total} | ${r.own.total - ownLimit(r.own.total)} |
| Signed AI pieces with a wrong price, fact or promise | ${r.serious} | 0 |

## Every piece, in the order you read them

${pieces.map(line).join('\n')}

This test shows whether you would sign the work. A small test can miss problems that happen rarely.
`
}
