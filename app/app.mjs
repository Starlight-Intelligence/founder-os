import { h, save } from '/demo/h.mjs'
import { button, createScreen } from '/demo/reader.mjs'
import { api } from './api.mjs'
import { compare } from './compare.mjs'
import { createKey, sign } from './passkey.mjs'

const main = document.querySelector('#main')
const nav = document.querySelector('#nav')
const status = document.querySelector('#status')
const show = createScreen(main)
const say = (text) => { status.textContent = text }

const screens = { approve: 'Approve', compare: 'Compare AI', connect: 'Connect an AI' }
const states = { waiting: 'Waiting for you', stopped: 'Stopped by the check', approved: 'Approved', broken: 'Changed after approval', unreadable: 'Damaged file' }
const by = (job) => (job.by === 'founder' ? 'you' : `an AI that calls itself “${job.agent}”`)
const when = (iso) => new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

// Runs an action from a button, and shows a problem next to it.
function action(text, run, extra) {
  const problem = h('p', { class: 'problem', role: 'alert' })
  const control = button(text, async () => {
    control.disabled = true
    problem.textContent = ''
    try { await run() } catch (error) { problem.textContent = error.message }
    control.disabled = false
  }, extra)
  return [control, problem]
}

const field = (id, label, note, input) => h('div', { class: 'field' },
  h('label', { for: id }, label), note && h('p', { class: 'note', id: `${id}-note` }, note), input)

async function inbox() {
  const { approver, jobs } = await api('GET', 'jobs')
  const waiting = jobs.filter((job) => job.state !== 'approved').length
  show(
    h('h1', {}, !jobs.length ? 'Nothing to approve yet' : waiting ? `${waiting} ${waiting === 1 ? 'piece needs' : 'pieces need'} you` : 'Everything is decided'),
    !approver && h('section', { class: 'lead' },
      h('p', { class: 'big' }, 'First, choose how you sign'),
      h('p', {}, 'You approve work with your fingerprint, your face or the PIN of this device. An AI connected to this app can hand in work and has no way to approve it.'),
      action('Set up my signature', async () => { await api('POST', 'approver', await createKey()); say('Your signature is ready'); await inbox() })),
    jobs.length > 0 && h('ul', { class: 'jobs' }, jobs.map((job) => h('li', {}, h('a', { href: `#job/${job.id}` },
      h('span', { class: 'name' }, job.title),
      h('span', { class: `is-${job.state}` }, states[job.state]),
      h('span', { class: 'note' }, job.createdAt && `From ${by(job)}, ${when(job.createdAt)}`))))),
    !jobs.length && h('p', {}, 'Work appears here when an AI hands it in. ', h('a', { href: '#connect' }, 'Connect the AI you already use'), ', or add a text yourself.'),
    h('details', { class: 'facts' }, h('summary', {}, 'Add a text yourself'), addForm()),
    approver && h('p', { class: 'note' }, 'The name of your key is ', h('span', { class: 'key' }, approver.keyName), '. Give it to anyone who wants to check a receipt from you.'),
  )
}

function addForm() {
  const problem = h('p', { class: 'problem', role: 'alert' })
  return h('form', { onsubmit: async (e) => {
    e.preventDefault()
    const { title, text } = Object.fromEntries(new FormData(e.target))
    try { location.hash = `job/${(await api('POST', 'jobs', { title, text })).id}` } catch (error) { problem.textContent = error.message }
  } },
  field('title', 'What is it?', null, h('input', { id: 'title', name: 'title', required: true, maxlength: 200, autocomplete: 'off' })),
  field('text', 'The text', null, h('textarea', { id: 'text', name: 'text', required: true })),
  problem, h('button', { class: 'button' }, 'Add it'))
}

async function job(id) {
  const [{ approver }, work] = await Promise.all([api('GET', 'jobs'), api('GET', `jobs/${id}`)])
  const text = h('textarea', { id: 'work', 'aria-label': 'The text you approve', spellcheck: 'true' })
  text.value = work.text
  const again = () => job(id)
  const saveText = action(work.state === 'broken' ? 'Save this text' : 'Save the change', async () => { await api('PUT', `jobs/${id}`, { text: text.value }); await again(); say('Saved') })
  const decide = action('Approve with my device', async () => {
    const request = await api('POST', `jobs/${id}/challenge`, { sha256: work.sha256, title: work.title })
    await api('POST', `jobs/${id}/approve`, await sign(request, approver.credentialId))
    await again()
    say('Approved')
  })
  const changed = () => {
    const now = text.value !== work.text
    for (const el of saveText) el.hidden = !now && work.state !== 'broken'
    for (const el of decide) el.hidden = now || work.state !== 'waiting' || !approver
  }
  text.addEventListener('input', changed)
  changed()
  show(
    h('p', { class: 'tool' }, h('a', { href: '#approve' }, 'Back to all work')),
    h('h1', {}, work.title),
    h('p', {}, h('span', { class: `is-${work.state}` }, states[work.state]), `. Handed in by ${by(work)}, ${when(work.createdAt)}.`),
    work.request && h('section', { class: 'asked' }, h('h2', {}, work.by === 'founder' ? 'What was asked' : 'What the AI says was asked'), h('p', { class: 'words' }, work.request)),
    work.state === 'broken' && h('div', { class: 'open' }, h('p', {}, 'The title, the text or the approval was changed outside this app, so your signature no longer fits. Read it again. When it is right, save it and sign it again.')),
    work.findings.length > 0 && h('div', { class: 'open', id: 'findings' }, h('p', {}, h('b', {}, 'Change this before you can approve it')),
      h('ul', {}, work.findings.map((f) => h('li', {}, `Line ${f.line}: “${f.match}”. ${f.hint ?? ''}`)))),
    h('div', { class: 'sheet' }, text, h('p', { class: `line-to-sign ${work.state === 'approved' ? 'signed' : ''}` }, work.approvedAt ? `Signed with your device, ${when(work.approvedAt)}` : 'Your signature')),
    h('div', { class: 'answers' }, decide, saveText,
      work.state === 'approved' && action('Download the receipt', async () => {
        save(`receipt-${id.slice(0, 8)}.json`, `${JSON.stringify(await api('GET', `jobs/${id}/receipt`), null, 2)}\n`, 'application/json')
        say('Receipt downloaded')
      })),
    !approver && h('p', {}, h('a', { href: '#approve' }, 'Set up your signature first'), '.'),
    work.state === 'approved' && h('p', { class: 'note' }, 'Your signature covers exactly this title and these words. Change one and it is gone.'),
    remove(id),
  )
}

function remove(id) {
  const sure = h('div', { hidden: true }, h('p', {}, 'The text, your approval and the way to download the receipt again are gone after this.'),
    action('Delete it for good', async () => { await api('DELETE', `jobs/${id}`, {}); location.hash = 'approve'; say('Deleted') }, { class: 'button plain' }))
  return h('details', { class: 'facts' }, h('summary', { onclick: () => { sure.hidden = false } }, 'Delete this piece'), sure)
}

async function damaged(id, error) {
  show(h('p', { class: 'tool' }, h('a', { href: '#approve' }, 'Back to all work')), h('h1', {}, 'This piece cannot be opened'), h('p', { role: 'alert' }, error.message), remove(id))
}

async function connect() {
  const { connect: parts } = await api('GET', 'jobs')
  const start = parts.map((part) => `"${part}"`).join(' ')
  const command = (text) => h('div', { class: 'command' }, h('pre', { tabindex: 0 }, text),
    button('Copy', async (e) => { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied'; say('Copied') }, { class: 'button plain' }))
  show(
    h('h1', {}, 'Connect the AI you already use'),
    h('p', { class: 'intro' }, 'It can check a text, hand in work and see what you decided. It cannot approve, change or publish anything here.'),
    h('h2', {}, 'Claude Code'), command(`claude mcp add founder-os -- node ${start}`),
    h('h2', {}, 'Codex from OpenAI'), command(`codex mcp add founder-os -- node ${start}`),
    h('h2', {}, 'Gemini CLI from Google'), command(`gemini mcp add founder-os node ${start}`),
    h('h2', {}, 'Other apps on this computer'),
    h('p', {}, 'Cursor, Claude Desktop and many others read this from their MCP settings.'),
    command(JSON.stringify({ mcpServers: { 'founder-os': { command: 'node', args: parts } } }, null, 2)),
    h('h2', {}, 'Then ask it'),
    command('Write a reply to this customer. Check it with founder-os, then hand it in for my approval.'),
    h('p', { class: 'note' }, 'Apps that run only on a website, such as ChatGPT in a browser, cannot reach this computer.'),
  )
}

let busy = false
let last = location.hash
async function route() {
  // A blind test lives on this page only, so a stray click must not throw it away.
  if (busy) return history.replaceState(null, '', last)
  last = location.hash
  const [name, id] = location.hash.slice(1).split('/')
  const screen = name === 'job' ? 'approve' : screens[name] ? name : 'approve'
  nav.replaceChildren(...Object.entries(screens).map(([key, label]) =>
    h('li', {}, h('a', { href: `#${key}`, 'aria-current': key === screen && 'page' }, label))))
  document.title = `${screens[screen]} | Starlight Founder OS`
  try {
    if (name === 'job') await job(id).catch((error) => damaged(id, error))
    else if (screen === 'compare') await compare({ show, say, status, setBusy: (value) => { busy = value; nav.parentElement.hidden = value } })
    else await { approve: inbox, connect }[screen]()
  } catch (error) {
    show(h('h1', {}, 'That did not work'), h('p', { role: 'alert' }, error.message), h('p', {}, h('a', { href: '#approve' }, 'Back to all work')))
  }
}
addEventListener('hashchange', (e) => { if (e.newURL.endsWith('#main')) return; route() })
route()
