// One small client for every lab. Both services speak the same chat format:
// - Vercel AI Gateway: one key for the models of many companies.
// - Ollama: open models on your own computer, with no key and nothing sent out.
// The list of models is read live, because names written into code are out of date within weeks.
const GATEWAY = 'https://ai-gateway.vercel.sh/v1'
const LOCAL = 'http://localhost:11434/v1'
const VARIANT = /-(batch|fast|beta|preview)\b|\bpreview\b/
const CLOUD = /[:-]cloud$/ // Ollama can pass these on to its own servers, so they are not local.
// Many models think before they write, and that counts too.
export const MAX_OUTPUT = 10_000
const MAX_TEXT = 40_000

const SYSTEM = `You write for the owner of a small company. The text goes out under the owner's name.
Follow the owner's rules. Use only facts from the rules and the request. When a fact is missing, ask for it in the text.
Return only the finished text, without a comment about it.`

const prompt = ({ rules, request }) => `The owner's rules:\n${rules.trim() || 'None written yet.'}\n\nThe request:\n${request.trim()}`

/** An error that knows what it may have cost. `cost: null` means nobody can say. */
export class LabError extends Error {
  constructor(message, cost = 0) { super(message); this.cost = cost }
}

export function toLabs(models, source) {
  const labs = new Map()
  // Long texts can have a higher price, so the highest one counts.
  const highest = (price, tiers = []) => Math.max(Number(price ?? 0), ...tiers.map((t) => Number(t.cost)))
  for (const m of models) {
    if (source === 'local' && CLOUD.test(m.id)) continue
    if (source === 'gateway' && (m.type !== 'language' || VARIANT.test(m.id) || m.tags?.includes('image-generation'))) continue
    const lab = source === 'local' ? 'On this computer' : m.owned_by
    const price = { input: highest(m.pricing?.input, m.pricing?.input_tiers), output: highest(m.pricing?.output, m.pricing?.output_tiers) }
    if (source === 'gateway' && !(price.input > 0 && price.output > 0)) continue
    if (!labs.has(lab)) labs.set(lab, [])
    labs.get(lab).push({ id: m.id, name: m.name ?? m.id, released: m.released ?? 0, source, limit: Math.min(MAX_OUTPUT, m.max_tokens ?? MAX_OUTPUT), ...price })
  }
  return [...labs].map(([lab, list]) => ({ lab, models: list.sort((a, b) => b.released - a.released || a.name.localeCompare(b.name)) }))
    .sort((a, b) => a.lab.localeCompare(b.lab))
}

/** The most one answer should cost, in dollars. A token is never smaller than one byte, so bytes are counted as tokens. */
export function mostItCanCost(model, job) {
  const input = new TextEncoder().encode(SYSTEM + prompt(job)).length + 200
  return input * model.input + model.limit * model.output
}

export function openLabs({ key = '', gateway = GATEWAY, local = LOCAL, fetch = globalThis.fetch } = {}) {
  const known = new Map()
  // The key goes into a header, and a pasted line break would put it into an error message.
  if (key && !/^[\x21-\x7e]+$/.test(key)) throw new Error('AI_GATEWAY_API_KEY contains a space, a line break or another character that does not belong in a key.')
  const hide = (text) => (key ? String(text).replaceAll(key, 'your key') : String(text)).slice(0, 400)

  async function getJson(url, options = {}, seconds = 120) {
    let response
    try {
      response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(seconds * 1000) })
    } catch (error) {
      // The request may have arrived, so a text can still be charged.
      throw new LabError(error.name === 'TimeoutError' ? `No answer within ${seconds} seconds.` : 'The service could not be reached.', options.body ? null : 0)
    }
    const body = await response.json().catch(() => ({}))
    if (!response.ok) {
      const note = typeof body.error === 'string' ? body.error : body.error?.message
      throw new LabError(note ? `${hide(note)} (${response.status})` : `The service answered with ${response.status}.`)
    }
    return body
  }

  async function list() {
    const problems = []
    const load = async (source, url) => {
      try {
        return toLabs((await getJson(`${url}/models`, {}, source === 'local' ? 2 : 20)).data ?? [], source)
      } catch (error) {
        if (source === 'gateway') problems.push(`The list of labs could not be loaded. ${error.message}`)
        return []
      }
    }
    // Without a key nothing is asked of the gateway, so opening the page contacts nobody.
    const labs = (await Promise.all([key ? load('gateway', gateway) : [], load('local', local)])).flat()
    for (const { models } of labs) for (const m of models) known.set(`${m.source}:${m.id}`, m)
    return { connected: Boolean(key), labs, problems }
  }

  async function write({ model: id, source, rules, request, keepNothing = true }) {
    const model = known.get(`${source}:${id}`)
    if (!model) throw new LabError('That model is not in the list. Load the list again.')
    if (typeof rules !== 'string' || typeof request !== 'string' || !request.trim()) throw new LabError('A request is missing.')
    if (rules.length + request.length > MAX_TEXT) throw new LabError('The rules and the request are too long together.')
    const started = Date.now()
    const answer = await getJson(`${source === 'local' ? local : gateway}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(source === 'gateway' && { authorization: `Bearer ${key}` }) },
      body: JSON.stringify({
        model: id,
        max_tokens: model.limit,
        messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt({ rules, request }) }],
        ...(source === 'gateway' && {
          providerOptions: { gateway: { disallowPromptTraining: true, ...(keepNothing && { zeroDataRetention: true }) } },
        }),
      }),
    })
    const { prompt_tokens: read, completion_tokens: written } = answer.usage ?? {}
    const cost = source === 'local' ? 0 : Number.isFinite(read) && Number.isFinite(written) ? read * model.input + written * model.output : null
    const text = answer.choices?.[0]?.message?.content
    if (answer.choices?.[0]?.finish_reason === 'length') throw new LabError('The answer was cut off, so it does not count.', cost)
    if (typeof text !== 'string' || !text.trim()) throw new LabError('The answer was empty.', cost)
    return { text: text.trim(), seconds: (Date.now() - started) / 1000, cost }
  }
  return { list, write }
}
