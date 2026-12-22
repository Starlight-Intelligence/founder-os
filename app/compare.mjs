// Which AI would you sign for? Several models answer the same requests and the founder reads the answers blind.
import { h, save } from '/demo/h.mjs'
import { button, readPieces } from '/demo/reader.mjs'
import { byMaker, compareReport, countOwn, FEWEST, mergeSame, verdict } from '/src/compare.mjs'
import { mostItCanCost } from '/src/labs.mjs'
import { createTest } from '/src/signature.mjs'
import { api } from './api.mjs'

const NAMES = { anthropic: 'Anthropic', openai: 'OpenAI', google: 'Google', spacexai: 'SpaceXAI', xai: 'xAI', mistral: 'Mistral', meta: 'Meta', deepseek: 'DeepSeek', alibaba: 'Alibaba', cohere: 'Cohere', amazon: 'Amazon', microsoft: 'Microsoft', nvidia: 'NVIDIA' }
const labName = (lab) => NAMES[lab] ?? lab
// Rounded up, so it never says less than it is.
const dollars = (n) => (n < 0.01 ? 'less than 1 cent' : `$${(Math.ceil(n * 100) / 100).toFixed(2)}`)
const total = (costs) => (costs.includes(null) ? null : costs.reduce((a, b) => a + b, 0))
const CASES = 6
// What the founder typed stays here while the page is open, so going back loses nothing.
const typed = { rules: '', cases: Array.from({ length: CASES }, () => ({ request: '', own: '' })), models: ['', ''], keepNothing: true }

export async function compare({ show, say, status, setBusy }) {
  const { connected, labs, problems } = await api('GET', 'labs')
  const every = labs.flatMap(({ lab, models: list }) => list.map((m) => ({ ...m, maker: m.source === 'local' ? `${m.name}, on this computer` : `${m.name} from ${labName(lab)}` })))
  // Two models with one name would be counted as one, so they show their full id.
  const twice = (maker) => every.filter((m) => m.maker === maker).length > 1
  const models = new Map(every.map((m) => [`${m.source}:${m.id}`, { ...m, maker: twice(m.maker) ? `${m.maker} (${m.id})` : m.maker }]))

  if (!models.size) return show(
    h('h1', {}, 'Which AI would you sign for?'),
    h('p', { class: 'intro' }, 'Models from different companies answer the same six requests. You read the answers without knowing who wrote them, and decide which ones you would sign.'),
    problems.map((p) => h('p', { class: 'problem', role: 'alert' }, p)),
    !connected && h('div', {},
      h('h2', {}, 'With one key for every company'),
      h('p', {}, 'Vercel AI Gateway reaches models from Anthropic, OpenAI, Google, SpaceXAI, Mistral and others with one key. You pay for each text. Create a key there with a spending limit. Put it in a file named .env in the Founder OS folder, as below, and start the app again.'),
      h('pre', { tabindex: 0 }, 'AI_GATEWAY_API_KEY=your-key'),
      h('p', { class: 'note' }, 'The key stays with the app on your computer. This page never receives it. An AI that may read all your files could read it, so the limit matters.')),
    h('h2', {}, 'With open models on this computer'),
    h('p', {}, 'Install Ollama and download two models. Nothing leaves your computer and there is no charge per text. Ollama’s cloud models are left out here, because they run elsewhere.'),
    h('div', { class: 'answers' }, button('Look again', () => compare({ show, say, status, setBusy }), { class: 'button plain' })),
  )

  const chosen = () => [...new Set(typed.models.filter((id) => models.has(id)))]
  const filled = () => typed.cases.filter((c) => c.request.trim())
  const go = h('button', { class: 'button' })
  const problem = h('p', { class: 'problem', role: 'alert' })
  const price = () => {
    problem.textContent = ''
    const most = chosen().reduce((sum, id) => sum + filled().reduce((s, c) => s + mostItCanCost(models.get(id), { rules: typed.rules, request: c.request }), 0), 0)
    const count = chosen().length * filled().length
    go.textContent = count ? `Write ${count} texts${most ? `, up to about ${dollars(most)}` : ''}` : 'Write the texts'
  }
  const area = (id, label, note, value, set) => {
    const input = h('textarea', { id, 'aria-describedby': note && `${id}-note`, oninput: () => { set(input.value); price() } })
    input.value = value
    return h('div', { class: 'field' }, h('label', { for: id }, label), note && h('p', { class: 'note', id: `${id}-note` }, note), input)
  }
  const picker = (i) => {
    const select = h('select', { id: `model-${i}`, onchange: () => { typed.models[i] = select.value; price() } },
      h('option', { value: '' }, i < 2 ? 'Choose a model' : 'None'),
      labs.map(({ lab, models: list }) => h('optgroup', { label: labName(lab) }, list.map((m) => h('option', { value: `${m.source}:${m.id}` }, m.name)))))
    select.value = models.has(typed.models[i]) ? typed.models[i] : ''
    return h('div', { class: 'field' }, h('label', { for: `model-${i}` }, `Model ${i + 1}`), select)
  }

  function start() {
    if (chosen().length < 2) throw new Error('Choose at least two different models.')
    if (filled().length < FEWEST) throw new Error(`Write at least ${FEWEST} requests. With fewer, even a clear difference can be chance.`)
    if (new Set(filled().map((c) => c.request.trim())).size < filled().length) throw new Error('Two of the requests are the same. Change one of them.')
    if (!filled().some((c) => c.own.trim())) throw new Error('Add what you answered yourself to at least one request. Without it you know that every text is by AI.')
    return write({ ids: chosen(), cases: filled().map((c) => ({ ...c })), rules: typed.rules, keepNothing: typed.keepNothing })
  }

  async function write({ ids, cases, rules, keepNothing }) {
    setBusy(true)
    let stopped = false
    const bar = h('progress', { max: ids.length * cases.length, value: 0, 'aria-label': 'Texts written' })
    show(h('h1', {}, 'The models are writing'), h('p', {}, 'Each one gets the same rules and the same requests. The first answer counts.'), bar,
      h('div', { class: 'answers' }, button('Stop', () => { stopped = true; say('Stopping after the current texts') }, { class: 'button plain' })))
    // One text at a time for each model, all models at once.
    const done = await Promise.all(ids.map(async (id) => {
      const model = models.get(id)
      const texts = []
      try {
        for (const c of cases) {
          if (stopped) throw new Error('Stopped.')
          texts.push({ ...(await api('POST', 'labs', { model: model.id, source: model.source, rules, request: c.request, keepNothing })), request: c.request })
          bar.value += 1
        }
        return { model, texts }
      } catch (error) { return { model, texts, error: error.message, cost: stopped ? 0 : error.cost ?? null } }
    }))
    const good = done.filter((d) => !d.error)
    const failed = done.filter((d) => d.error)
    if (stopped) { setBusy(false); return compare({ show, say, status, setBusy }) }
    if (!failed.length) return read(good, cases, rules)
    const spent = total(done.flatMap((d) => [...d.texts.map((t) => t.cost), ...(d.error ? [d.cost] : [])]))
    // Models are only compared on the same requests, so one that failed anywhere is left out.
    show(
      h('h1', {}, good.length > 1 ? 'One model is left out' : 'There is nothing to compare'),
      h('ul', { class: 'rows' }, failed.map((d) => h('li', {}, h('b', {}, d.model.maker), `: ${d.error}`))),
      h('p', {}, spent === null ? 'The texts written so far can cost money. How much is not known for all of them, so check your account at the gateway.' : `The texts written so far cost ${dollars(spent)}.`),
      h('div', { class: 'answers' },
        good.length > 1 && button('Compare the others', () => read(good, cases, rules)),
        button('Change the test', () => { setBusy(false); compare({ show, say, status, setBusy }) }, { class: 'button plain' })),
    )
  }

  function read(written, cases, rules) {
    let pieces
    try {
      pieces = createTest(mergeSame(
        written.flatMap(({ model, texts }) => texts.map((t) => ({ text: t.text, maker: model.maker, request: t.request.trim() }))),
        cases.filter((c) => c.own.trim()).map((c) => ({ text: c.own.trim(), request: c.request.trim() })),
      ))
    } catch (error) {
      setBusy(false)
      return show(h('h1', {}, 'This test cannot start'), h('p', { role: 'alert' }, error.message), button('Change the test', () => compare({ show, say, status, setBusy })))
    }
    readPieces({ pieces, known: null, show, status, done: (all) => { setBusy(false); finish(all, written, rules) } })
  }

  function finish(pieces, written, rules) {
    const rows = byMaker(pieces).map((row) => {
      const { texts } = written.find((w) => w.model.maker === row.maker)
      return { ...row, cost: total(texts.map((t) => t.cost)), seconds: texts.reduce((s, t) => s + t.seconds, 0) / texts.length }
    })
    const own = countOwn(pieces)
    const result = verdict(rows, own)
    show(
      h('h1', {}, result.title),
      h('p', { class: 'intro' }, result.text),
      h('ul', { class: 'results' }, rows.map((r) => h('li', {},
        h('div', {}, h('b', {}, r.maker), h('div', { class: 'note' }, `${r.cost === null ? 'Cost unknown' : r.cost ? dollars(r.cost) : 'No charge'}, ${r.seconds.toFixed(1)} seconds a text`)),
        h('div', {}, h('div', { class: 'marks', 'aria-hidden': 'true' }, Array.from({ length: r.total }, (_, i) => h('i', { class: i < r.signed ? 'yes' : i < r.signed + r.serious ? 'bad' : '' }))),
          h('div', {}, `You would sign ${r.signed} of ${r.total}`, r.serious ? `. ${r.serious} more had a mistake you signed` : ''))))),
      h('p', {}, `You would sign ${own.signed} of ${own.total} of your own texts.`),
      h('div', { class: 'answers' },
        button('Download the report', () => { save('which-ai.md', compareReport(rows, { rules, own })); say('Report downloaded') }),
        button('Test again', () => compare({ show, say, status, setBusy }), { class: 'button plain' })),
      h('h2', {}, 'Who wrote what'),
      h('ol', { class: 'reveal' }, pieces.map((p) => h('li', {},
        h('p', {}, h('b', {}, [...(p.makers ?? []), ...(p.by === 'own' || p.alsoOwn ? ['You'] : [])].join(' and ')), p.signed ? ', signed' : `, not signed: ${p.reason}`, p.serious && '. It has a wrong price, fact or promise'),
        h('p', { class: 'words' }, p.text)))),
    )
  }

  show(
    h('h1', {}, 'Which AI would you sign for?'),
    h('p', { class: 'intro' }, 'Models from different companies answer the same requests. You read the answers without knowing who wrote them, and decide which ones you would sign.'),
    problems.map((p) => h('p', { class: 'problem', role: 'alert' }, p)),
    h('form', { onsubmit: async (e) => { e.preventDefault(); problem.textContent = ''; try { await start() } catch (error) { setBusy(false); problem.textContent = error.message } } },
      h('div', { class: 'models' }, typed.models.map((_, i) => picker(i))),
      typed.models.length < 4 && button('Add a model', () => { typed.models.push(''); compare({ show, say, status, setBusy }) }, { class: 'button plain' }),
      h('h2', {}, 'What every model has to know'),
      area('rules', 'Your rules and facts', 'Prices, what you never promise, how you write. Leave out customer names.', typed.rules, (v) => { typed.rules = v }),
      h('h2', {}, 'Six real requests'),
      h('p', {}, 'Use old ones, so you know the right answer. Leave out names and anything private.'),
      typed.cases.map((c, i) => h('fieldset', { class: 'case' }, h('legend', {}, `Request ${i + 1}`),
        area(`request-${i}`, 'What was asked', null, c.request, (v) => { c.request = v }),
        area(`own-${i}`, 'What you answered', 'This is mixed in with the AI texts. It is not sent to any model.', c.own, (v) => { c.own = v }))),
      connected && h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: typed.keepNothing, onchange: (e) => { typed.keepNothing = e.target.checked } }),
        h('span', {}, 'Use only services that agreed not to store the requests. This needs a paid Vercel plan, and some models are then left out. Training on your requests is refused either way.')),
      problem, go),
  )
  price()
}
