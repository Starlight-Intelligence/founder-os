// Lets an agent from any lab hand in work and ask for the result. It follows MCP 2026-07-28, which has no
// handshake, and still answers the older "initialize" so existing apps connect.
// There is no tool that approves. Only the founder's passkey does that.
import { checkWork } from './job.mjs'
import { signedAt } from './passkey.mjs'
import { clean, hiddenCharacter } from './text.mjs'

const CURRENT = '2026-07-28'
// Version 2025-03-26 is left out, because it asks for batches of messages.
const OLDER = ['2025-11-25', '2025-06-18', '2024-11-05']
const VERSION_KEY = 'io.modelcontextprotocol/protocolVersion'
const CLIENT_KEY = 'io.modelcontextprotocol/clientInfo'
const me = { name: 'starlight-founder-os', version: '0.2.0' }
const instructions =
  'Hand in work that will go out under the founder’s name. Check the text first, then hand it in once. Never publish it until get_work says it is approved, and then use exactly the text it returns.'

const text = (description) => ({ type: 'string', description })
export const tools = [
  {
    name: 'check_text',
    title: 'Check a text',
    description: 'Finds wording that needs proof, such as a health claim or a number without a source. It reads wording patterns and cannot tell whether a claim is true. Saves nothing.',
    inputSchema: { type: 'object', properties: { text: text('The full text to check') }, required: ['text'], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'hand_in_work',
    title: 'Hand in work for approval',
    description: 'Puts a finished text in the founder’s inbox and returns its id. The founder reads it and decides. This does not publish anything.',
    inputSchema: {
      type: 'object',
      properties: { title: text('A short name, such as "Reply to Ana"'), request: text('What was asked for'), text: text('The full text, ready to go out') },
      required: ['title', 'text'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: 'get_work',
    title: 'See what the founder decided',
    description: 'Returns the state of a text you handed in. The text itself comes back only when the founder approved it, and the founder may have changed it.',
    inputSchema: { type: 'object', properties: { id: text('The id from hand_in_work') }, required: ['id'], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
]

const explain = {
  approved: 'Approved. Use exactly this text.',
  waiting: 'The founder has not decided yet. Do not publish.',
  stopped: 'Stopped by the check. The founder has to change it first. Do not publish.',
  broken: 'The text or the approval changed after it was signed. Do not publish.',
}

async function call(name, args, store, agent) {
  if (name === 'check_text') {
    const { passed, findings } = checkWork(clean(args.text, 'text', { max: 30_000 }))
    return { passed, findings: findings.map(({ rule, match, line }) => ({ rule, match, line })) }
  }
  if (name === 'hand_in_work') {
    const job = await store.add({ title: args.title, request: args.request, text: args.text, agent })
    return { id: job.id, state: job.state, next: explain[job.state], findings: job.findings.map(({ rule, match, line }) => ({ rule, match, line })) }
  }
  const job = await store.get(String(args.id))
  const answer = { id: job.id, title: job.title, state: job.state, next: explain[job.state] }
  return job.state === 'approved' ? { ...answer, text: job.text, sha256: job.sha256, approvedAt: signedAt(job.approval) } : answer
}

export function createHandler(store) {
  let olderAgent = ''
  async function handle(message) {
    const { id, method, params = {} } = message ?? {}
    const fail = (code, note, data) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message: note, ...(data && { data }) } })
    if (message && typeof message === 'object' && method === undefined && ('result' in message || 'error' in message)) return null // An answer to a question we never ask.
    if (message?.jsonrpc !== '2.0' || typeof method !== 'string') return fail(-32600, 'This is not a valid request.')
    if (id === undefined) return null // A notification gets no answer.
    if (params === null || typeof params !== 'object' || Array.isArray(params)) return fail(-32602, 'The params have to be an object.')

    const asked = params._meta?.[VERSION_KEY]
    if (asked !== undefined && asked !== CURRENT) {
      return fail(-32022, 'Unsupported protocol version', { supported: [CURRENT], requested: asked })
    }
    const done = (result) => ({
      jsonrpc: '2.0', id,
      result: asked ? { resultType: 'complete', ...result, _meta: { 'io.modelcontextprotocol/serverInfo': me } } : result,
    })
    const cache = asked ? { ttlMs: 3_600_000, cacheScope: 'public' } : {}

    if (method === 'server/discover') return done({ supportedVersions: [CURRENT], capabilities: { tools: {} }, instructions, ...cache })
    if (method === 'initialize') {
      olderAgent = String(params.clientInfo?.name ?? '')
      const protocolVersion = OLDER.includes(params.protocolVersion) ? params.protocolVersion : OLDER[0]
      return done({ protocolVersion, capabilities: { tools: {} }, serverInfo: me, instructions })
    }
    if (method === 'ping') return done({})
    if (method === 'tools/list') return done({ tools, ...cache })
    if (method !== 'tools/call') return fail(-32601, `Unknown method: ${method}`)

    if (!tools.some((tool) => tool.name === params.name)) return fail(-32602, `Unknown tool: ${params.name}`)
    // The name is what the connecting app says about itself. It is shown as a label and trusted for nothing.
    const name = String(params._meta?.[CLIENT_KEY]?.name || olderAgent).slice(0, 100)
    const agent = name.trim() && !hiddenCharacter(name) ? name : 'Unknown agent'
    try {
      const answer = await call(params.name, params.arguments ?? {}, store, agent)
      return done({ content: [{ type: 'text', text: JSON.stringify(answer, null, 2) }], isError: false })
    } catch (error) {
      return done({ content: [{ type: 'text', text: error.message }], isError: true })
    }
  }

  // One bad message must not end the connection.
  return (message) => handle(message).catch(() => ({ jsonrpc: '2.0', id: message?.id ?? null, error: { code: -32603, message: 'This message could not be handled.' } }))
}
