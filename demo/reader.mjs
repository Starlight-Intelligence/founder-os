// Shows unlabelled pieces one at a time, then asks about the facts in the AI pieces that were signed.
import { answer } from '../src/signature.mjs'
import { h } from './h.mjs'

export const button = (text, onclick, extra = {}) => h('button', { type: 'button', class: 'button', onclick, ...extra }, text)

export function createScreen(main) {
  let ready = false
  return (...content) => {
    main.replaceChildren(...content.flat().filter(Boolean))
    if (!ready) return (ready = true)
    main.focus({ preventScroll: true })
    scrollTo(0, 0)
  }
}

export function readPieces({ pieces, known, show, status, done }) {
  let current = pieces
  let finished = false
  const warn = (e) => { if (!finished && current.some((p) => p.signed !== null)) e.preventDefault() }
  addEventListener('beforeunload', warn)
  const finish = () => { finished = true; removeEventListener('beforeunload', warn); done(current) }

  function piece(index) {
    if (index === current.length) return facts()
    const left = current.length - index - 1
    const next = (choice) => { current = answer(current, index, choice); piece(index + 1) }
    const refuse = h('form', { class: 'refuse', hidden: true, onsubmit: (e) => { e.preventDefault(); next({ signed: false, reason: e.target.elements.reason.value }) } },
      h('label', { for: 'reason' }, 'Which of your rules does it break?'),
      h('input', { id: 'reason', name: 'reason', required: true, pattern: '.*\\S.*', autocomplete: 'off' }),
      h('button', { class: 'button' }, 'Save and continue'))
    const no = button('I would not sign it', () => { refuse.hidden = false; no.setAttribute('aria-expanded', 'true'); refuse.querySelector('input').focus() }, { class: 'button plain', 'aria-expanded': 'false' })
    show(
      h('h1', { class: 'count' }, `Piece ${index + 1} of ${current.length}`),
      current[index].request && h('details', { class: 'facts', open: true }, h('summary', {}, 'What was asked'), h('p', { class: 'words' }, current[index].request)),
      known && h('details', { class: 'facts', open: index === 0 }, h('summary', {}, 'What is true in this company'), h('ul', {}, known.map((f) => h('li', {}, f)))),
      h('article', { class: 'sheet' }, h('div', { class: 'words' }, current[index].text), h('p', { class: 'line-to-sign' }, 'Your name')),
      h('div', { class: 'answers' }, button('I would sign it', () => next({ signed: true })), no),
      refuse,
    )
    status.textContent = left ? `${left} more after this one` : 'This is the last piece'
  }

  function facts() {
    const signed = current.flatMap((p, i) => (p.by === 'ai' && p.signed ? [i] : []))
    if (!signed.length) return finish()
    show(
      h('h1', {}, 'Now check the facts'),
      h('p', { class: 'intro' }, 'These are the AI pieces you signed. Compare every price, fact and promise with your records. Tick a piece when one of them is wrong.'),
      known && h('ul', { class: 'facts' }, known.map((f) => h('li', {}, f))),
      h('form', { onsubmit: (e) => {
        e.preventDefault()
        const wrong = new Set(new FormData(e.target).getAll('wrong').map(Number))
        current = current.map((p, i) => ({ ...p, serious: wrong.has(i) }))
        finish()
      } },
        signed.map((i) => h('label', { class: 'fact' }, h('input', { type: 'checkbox', name: 'wrong', value: i }),
          h('span', {}, h('b', {}, `Piece ${i + 1} has something wrong`), h('span', { class: 'words' }, current[i].text)))),
        h('button', { class: 'button' }, 'See the result')),
    )
  }
  piece(0)
}
