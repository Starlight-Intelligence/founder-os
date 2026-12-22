import { answer, createTest, FULL, meaning, report, result } from '../src/signature.mjs'
import * as sample from '../src/signature-sample.mjs'
import { h, save } from './h.mjs'

const main = document.querySelector('#main')
const status = document.querySelector('#status')
let pieces = []
let invented = false

let ready = false
function show(...content) {
  main.replaceChildren(...content)
  if (!ready) return (ready = true)
  main.focus({ preventScroll: true })
  scrollTo(0, 0)
}
const button = (text, onclick, extra = {}) => h('button', { type: 'button', class: 'button', onclick, ...extra }, text)

addEventListener('beforeunload', (e) => {
  if (pieces.some((p) => p.signed !== null) && !main.querySelector('[data-done]')) e.preventDefault()
})

function start() {
  pieces = []
  const problem = h('p', { class: 'problem', role: 'alert' })
  const read = async (input) => Promise.all([...input.files].map((file) => file.text()))
  const picker = (name, label, help) => h('div', { class: 'pick' },
    h('label', { for: name }, label), h('p', { class: 'note', id: `${name}-help` }, help),
    h('input', { id: name, name, type: 'file', multiple: true, accept: '.txt,.md,text/plain,text/markdown', required: true, 'aria-describedby': `${name}-help` }))
  show(
    h('h1', {}, 'Would you sign this?'),
    h('p', { class: 'intro' }, 'You read pieces of work without knowing who wrote them. Some are by AI and some are your own. For each one, decide whether it could go out under your name.'),
    h('div', { class: 'choice' },
      h('section', {},
        h('h2', {}, 'Try the sample'),
        h('p', {}, 'Ten short replies from an invented tea company. It takes about three minutes. All ten were written in advance with AI. Four of them play the part of the owner’s own work.'),
        button('Start the sample', () => { invented = true; pieces = createTest(sample); piece(0) })),
      h('section', {},
        h('h2', {}, 'Use your own work'),
        h('p', {}, 'Your files stay in this browser. Nothing is sent or stored, so finish in one sitting.'),
        h('form', { onsubmit: async (e) => {
          e.preventDefault()
          try {
            const [ai, own] = await Promise.all([read(e.target.elements.ai), read(e.target.elements.own)])
            invented = false
            pieces = createTest({ ai, own })
            piece(0)
          } catch (error) { problem.textContent = error.message }
        } },
          picker('ai', 'Pieces by AI', `Plain text or Markdown files. ${FULL.ai} for a full test. Leave out work the AI saw as an example.`),
          picker('own', 'Pieces of your own', `The same kind of work. ${FULL.own} for a full test.`),
          problem,
          h('button', { class: 'button' }, 'Start my test')))),
  )
}

function piece(index) {
  if (index === pieces.length) return facts()
  const left = pieces.length - index - 1
  const next = (choice) => { pieces = answer(pieces, index, choice); piece(index + 1) }
  const refuse = h('form', { class: 'refuse', hidden: true, onsubmit: (e) => { e.preventDefault(); next({ signed: false, reason: e.target.elements.reason.value }) } },
    h('label', { for: 'reason' }, 'Which of your rules does it break?'),
    h('input', { id: 'reason', name: 'reason', required: true, pattern: '.*\\S.*', autocomplete: 'off' }),
    h('button', { class: 'button' }, 'Save and continue'))
  const no = button('I would not sign it', () => { refuse.hidden = false; no.setAttribute('aria-expanded', 'true'); refuse.querySelector('input').focus() }, { class: 'button plain', 'aria-expanded': 'false' })
  show(
    h('h1', { class: 'count' }, `Piece ${index + 1} of ${pieces.length}`),
    invented && h('details', { class: 'facts', open: index === 0 }, h('summary', {}, 'What is true in this company'), h('ul', {}, sample.facts.map((f) => h('li', {}, f)))),
    h('article', { class: 'sheet' }, h('div', { class: 'words' }, pieces[index].text), h('p', { class: 'line-to-sign' }, 'Your name')),
    h('div', { class: 'answers' }, button('I would sign it', () => next({ signed: true })), no),
    refuse,
  )
  status.textContent = left ? `${left} more after this one` : 'This is the last piece'
}

function facts() {
  const signed = pieces.flatMap((p, i) => (p.by === 'ai' && p.signed ? [i] : []))
  if (!signed.length) return end()
  show(
    h('h1', {}, 'Now check the facts'),
    h('p', { class: 'intro' }, 'These are the AI pieces you signed. Compare every price, fact and promise with your records. Tick a piece when one of them is wrong.'),
    invented && h('ul', { class: 'facts' }, sample.facts.map((f) => h('li', {}, f))),
    h('form', { onsubmit: (e) => {
      e.preventDefault()
      const wrong = new Set(new FormData(e.target).getAll('wrong').map(Number))
      pieces = pieces.map((p, i) => ({ ...p, serious: wrong.has(i) }))
      end()
    } },
      signed.map((i) => h('label', { class: 'fact' }, h('input', { type: 'checkbox', name: 'wrong', value: i }),
        h('span', {}, h('b', {}, `Piece ${i + 1} has something wrong`), h('span', { class: 'words' }, pieces[i].text)))),
      h('button', { class: 'button' }, 'See the result')),
  )
}

function end() {
  const r = result(pieces)
  const good = r.verdict === 'works'
  const row = (who, group) => h('li', {}, h('b', {}, `${group.signed} of ${group.total}`), ` ${who}`)
  show(
    h('h1', { 'data-done': true }, good ? 'You would sign this work' : r.verdict === 'unclear' ? 'The rules need work first' : 'Not ready for your name yet'),
    h('section', { class: `lead ${good ? 'good' : 'stop'}` },
      h('ul', { class: 'score' }, row('AI pieces signed', r.ai), row('of your own pieces signed', r.own)),
      h('p', {}, meaning[r.verdict])),
    r.practice && h('p', { class: 'note' }, `This was practice. A full test has at least ${FULL.ai} AI pieces and ${FULL.own} of your own.`),
    invented && h('p', { class: 'note' }, 'In the sample, the reply to Luca charges 104 euros for ten boxes. Ten times 14 is 140. Did you catch it?'),
    h('div', { class: 'answers' },
      button('Download the report', () => { save('signature-test.md', report(pieces)); status.textContent = 'Report downloaded' }),
      button('Start again', start, { class: 'button plain' })),
    h('h2', {}, 'Who wrote what'),
    h('ol', { class: 'reveal' }, pieces.map((p) => h('li', {},
      h('p', { class: 'who' }, h('b', {}, p.by === 'ai' ? 'AI' : 'Yours'), p.signed ? ', signed' : `, not signed: ${p.reason}`, p.serious && '. It has a wrong price, fact or promise'),
      h('p', { class: 'words' }, p.text)))),
  )
}
start()
