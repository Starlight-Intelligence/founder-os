import { company, draft, request, suggestions } from '../src/company.mjs'
import { approve, check, createJob, edit, receipt } from '../src/job.mjs'

const screens = [
  ['today', 'Today'],
  ['job', 'Job'],
  ['approval', 'Approval'],
  ['company', 'Company'],
  ['receipt', 'Receipt'],
]
const reasons = {
  'medical-claim': 'This reads as a health claim. The company rule says no health claims.',
  'uncited-statistic': 'This number has no source next to it.',
}

const main = document.querySelector('#main')
const nav = document.querySelector('#nav')
const status = document.querySelector('#status')
let job = createJob({ title: 'Evening Tea launch page', company: company.name, text: draft })
let founder = 'Mara'

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value)
    else if (value !== false && value != null) el.setAttribute(key, value === true ? '' : value)
  }
  el.append(...children.flat().filter((c) => c != null && c !== false))
  return el
}
const link = (to, text) => h('a', { class: 'button', href: `#${to}` }, text)
// The heading keeps its Markdown mark in the text but not on screen.
const mark = (text) => (text.startsWith('# ') ? '# ' : '')
const growsByItself = CSS.supports('field-sizing', 'content')
function grow(field) {
  if (growsByItself) return
  field.style.height = 'auto'
  field.style.height = `${field.scrollHeight + 2}px`
}
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

function today() {
  const open = check(job.text).findings.length
  const state = job.approval
    ? ['Approved', 'The launch page is approved. Your receipt is ready.', 'receipt', 'Get the receipt']
    : open
      ? ['Stopped', `The launch page has ${plural(open, 'line')} you should not publish.`, 'approval', 'Look at the page']
      : ['Ready', 'The launch page passed its check. It needs your approval.', 'approval', 'Approve the page']
  return [
    h('h1', {}, job.approval ? 'Nothing needs you now' : 'One thing needs you'),
    h('section', { class: `lead ${job.approval || !open ? 'good' : 'stop'}` },
      h('p', { class: 'tag' }, state[0]), h('p', { class: 'big' }, state[1]), link(state[2], state[3])),
    h('h2', {}, 'Already done'),
    h('ul', { class: 'rows' },
      h('li', {}, h('b', {}, 'Page writer'), ' drafted the Evening Tea launch page.'),
      h('li', {}, h('b', {}, 'Ilse'), ' confirmed the ingredients and the price.')),
  ]
}

function jobScreen() {
  return [
    h('h1', {}, job.title),
    h('h2', {}, 'What Mara asked for'),
    h('blockquote', {}, request),
    h('h2', {}, 'What happened'),
    h('ol', { class: 'steps' },
      h('li', {}, 'The page writer read the offer and the company rules.'),
      h('li', {}, 'It wrote a draft.'),
      h('li', {}, `Claims Guard read the draft and stopped ${plural(createJob({ text: draft }).blocked.length, 'line')}.`),
      h('li', {}, 'The page waits for Mara. The writer cannot publish it.')),
    h('p', { class: 'note' }, 'In this demo the draft was written in advance. The check runs in your browser.'),
    link('approval', 'Review the draft'),
  ]
}

function approvalScreen() {
  const list = h('div', { class: 'paper' })
  const side = h('section', { class: 'decide', 'aria-label': 'Your decision' })

  const update = (index, value) => {
    const lines = job.text.split('\n')
    lines[index] = mark(lines[index]) + value.replace(/\n/g, ' ')
    job = edit(job, lines.join('\n'))
    paint()
  }

  function paint() {
    const { findings } = check(job.text)
    for (const row of list.children) {
      const index = Number(row.dataset.line)
      const text = job.text.split('\n')[index]
      const field = row.querySelector('textarea')
      const shown = text.slice(mark(text).length)
      if (field.value !== shown) field.value = shown
      if (field.isConnected) grow(field)
      const mine = findings.filter((f) => f.line === index + 1 && f.gate !== 'structure')
      row.classList.toggle('stopped', mine.length > 0)
      row.querySelector('.why').replaceChildren(...mine.map((f) => h('p', {},
        h('b', {}, `Stopped: \u201c${f.match}\u201d. `), reasons[f.rule] ?? f.hint ?? 'The check stopped this wording.')),
        ...(mine.length && suggestions[text]
          ? [h('button', { type: 'button', onclick: () => { update(index, suggestions[text]); field.focus() } }, 'Use safer wording')]
          : []))
    }
    const general = findings.filter((f) => f.gate === 'structure')
    const summary = findings.length ? `${plural(findings.length, 'problem')} to fix` : job.approval ? 'Approved' : 'The check passed'
    if (status.textContent !== summary) status.textContent = summary
    side.querySelector('.state').textContent = summary
    side.querySelector('.state').className = `state ${findings.length ? 'bad' : 'ok'}`
    side.querySelector('.help').replaceChildren(findings.length
      ? 'Change the marked lines. You can use the safer wording or type your own.'
      : job.approval
        ? 'Change a word and this approval is gone.'
        : 'Your approval covers these exact words.',
      ...general.map((f) => h('p', {}, f.match)))
    side.querySelector('form').hidden = Boolean(job.approval)
    side.querySelector('form button').disabled = findings.length > 0
    side.querySelector('.next').hidden = !job.approval
  }

  job.text.split('\n').forEach((text, index) => {
    if (!text.trim()) return
    list.append(h('div', { class: `line${text.startsWith('# ') ? ' title' : ''}`, 'data-line': index },
      h('textarea', { rows: 1, 'aria-label': `Line ${index + 1}`, 'aria-describedby': `why-${index}`, spellcheck: 'false',
        oninput: (e) => update(index, e.target.value) }),
      h('div', { class: 'why', id: `why-${index}` })))
  })
  side.append(
    h('p', { class: 'state' }), h('div', { class: 'help' }),
    h('form', { onsubmit: async (e) => {
      e.preventDefault()
      founder = e.target.elements.by.value
      job = await approve(job, { by: founder })
      paint()
      side.querySelector('.next').focus()
    } },
      h('label', {}, 'Approve as', h('input', { name: 'by', value: founder, required: true, autocomplete: 'off' })),
      h('button', { class: 'button' }, 'Approve this page')),
    h('a', { class: 'button next', href: '#receipt', hidden: true }, 'Get the receipt'))
  paint()
  return [h('h1', {}, 'Before this goes out'), h('div', { class: 'split' }, list, side)]
}

function companyScreen() {
  const byId = Object.fromEntries(company.records.map((r) => [r.id, r]))
  return [
    h('h1', {}, company.name),
    h('p', { class: 'intro' }, company.about),
    h('dl', { class: 'records' }, company.records.map((r) => h('div', { id: `record-${r.id}` },
      h('dt', {}, h('span', { class: 'type' }, r.type), r.name),
      h('dd', {}, h('p', {}, r.id === 'launch' && job.approval ? `Approved by ${job.approval.by}.` : r.detail),
        h('p', { class: 'links' }, 'Connected to ', r.links.map((id) => byId[id].name).join(', ')))))),
  ]
}

async function receiptScreen() {
  if (!job.approval) {
    return [h('h1', {}, 'No receipt yet'), h('p', { class: 'intro' }, 'You get one when you approve the launch page.'), link('approval', 'Review the draft')]
  }
  const text = await receipt(job)
  const save = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }))
    h('a', { href: url, download: 'evening-tea-receipt.md' }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    status.textContent = 'Receipt downloaded'
  }
  return [
    h('h1', {}, 'Your receipt'),
    h('p', { class: 'intro' }, 'It records what was stopped, who approved the page and the exact words they approved.'),
    h('button', { type: 'button', class: 'button', onclick: save }, 'Download the receipt'),
    h('pre', { tabindex: '0', 'aria-label': 'Receipt text' }, text),
  ]
}

const views = { today, job: jobScreen, approval: approvalScreen, company: companyScreen, receipt: receiptScreen }

async function show(moveFocus) {
  const id = location.hash.slice(1) || 'today'
  if (!views[id]) return
  nav.replaceChildren(...screens.map(([to, name]) => h('li', {},
    h('a', { href: `#${to}`, 'aria-current': to === id ? 'page' : null }, name))))
  main.replaceChildren(...(await views[id]()))
  document.title = `${screens.find(([to]) => to === id)[1]} | Starlight Founder OS demo`
  main.querySelectorAll('textarea').forEach(grow)
  if (moveFocus) { main.focus({ preventScroll: true }); scrollTo(0, 0) }
}
addEventListener('hashchange', () => show(true))
show(false)
