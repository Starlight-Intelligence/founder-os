// The app on your own computer. It listens to this computer only and refuses requests from other websites.
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { strip } from './text.mjs'
import { challenge, keyName, MINUTES, receipt, signedAt, statement } from './passkey.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const types = { '.html': 'text/html', '.css': 'text/css', '.mjs': 'text/javascript', '.woff2': 'font/woff2' }
const open = ['app/', 'demo/', 'src/', 'vendor/']
const mcp = path.join(root, 'scripts', 'mcp.mjs')
const LIMIT = 1_000_000

async function body(req) {
  let size = 0
  const parts = []
  for await (const part of req) {
    size += part.length
    if (size > LIMIT) throw new Error('This is too much text at once.')
    parts.push(part)
  }
  const value = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}')
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('This request could not be read.')
  return value
}

// Text from Word or a website often carries characters nobody sees. The founder cannot find those, so they are taken out.
// The founder reads the result before signing. Text from an AI is refused instead.
const cleaned = (value) => Object.fromEntries(Object.entries(value).map(([k, v]) => [k, typeof v === 'string' ? strip(v) : v]))

const publicJob = ({ approval, ...job }) => ({ ...job, approvedAt: job.state === 'approved' ? signedAt(approval) : null })

export function createApp({ store, labs, port, folder }) {
  const home = `http://localhost:${port}`
  // The Host check stops a website that points its own name at this computer.
  const hosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`, `[::1]:${port}`])
  // Only a sentence this app just wrote can be signed, and only once.
  const issued = new Map()

  async function api(req, pathname) {
    const [, , what, id, action] = pathname.split('/')
    const route = `${req.method} ${what}${id ? '/:id' : ''}${action ? `/${action}` : ''}`
    const who = async () => {
      const approver = await store.approver()
      return approver && { credentialId: approver.credentialId, keyName: keyName(approver.publicKey, approver.origin) }
    }
    switch (route) {
      case 'GET jobs': return { approver: await who(), jobs: (await store.list()).map(publicJob), connect: [mcp, ...(folder ? [folder] : [])] }
      case 'GET jobs/:id': return publicJob(await store.get(id))
      case 'POST jobs': return publicJob(await store.add({ ...cleaned(await body(req)), agent: 'You', by: 'founder' }))
      case 'PUT jobs/:id': return publicJob(await store.edit(id, cleaned(await body(req)).text))
      case 'DELETE jobs/:id': return store.remove(id)
      case 'POST approver': {
        const { credentialId, publicKey } = await body(req)
        await store.setApprover({ credentialId, publicKey, origin: home })
        return who()
      }
      case 'POST jobs/:id/challenge': {
        const job = await store.get(id)
        // The page sends what it shows, so nobody signs a title or text that changed underneath them.
        const seen = await body(req)
        if (seen.sha256 !== job.sha256 || seen.title !== job.title) throw new Error('The text changed. Read it again before you approve it.')
        if ((await store.approver())?.origin !== home) throw new Error('Your signature was set up at another address. Start the app with the same PORT as before.')
        const said = statement({ id, title: job.title, sha256: job.sha256, at: new Date().toISOString() })
        for (const [old, until] of issued) if (until < Date.now()) issued.delete(old)
        issued.set(said, Date.now() + MINUTES)
        return { statement: said, challenge: challenge(said) }
      }
      case 'POST jobs/:id/approve': {
        const { statement: said, authenticatorData, clientDataJSON, signature } = await body(req)
        if (!issued.delete(said)) throw new Error('Not approved: this request was not made here or was used before.')
        const { publicKey } = (await store.approver()) ?? {}
        return publicJob(await store.approve(id, { statement: said, authenticatorData, clientDataJSON, signature, publicKey }))
      }
      case 'GET jobs/:id/receipt': {
        const job = await store.get(id)
        if (job.state !== 'approved') throw new Error('There is no approval to write a receipt for.')
        return JSON.parse(receipt(job))
      }
      case 'GET labs': return labs.list()
      case 'POST labs': return labs.write(await body(req))
      default: return undefined
    }
  }

  async function answer(req, res) {
    const send = (code, type, content) => {
      res.writeHead(code, {
        'content-type': `${type}; charset=utf-8`,
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
        'cache-control': 'no-store',
        // Only the demo needs a script inside its page.
        'content-security-policy': `default-src 'self'; script-src 'self'${req.url.startsWith('/demo/') ? " 'unsafe-inline'" : ''}; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`,
      }).end(content)
    }
    const json = (code, value) => send(code, 'application/json', JSON.stringify(value))
    if (!hosts.has(req.headers.host)) return json(403, { error: 'Open this app at localhost.' })
    // A path such as "//" is not an address. It must not stop the app.
    if (!/^\/(?!\/)/.test(req.url) || !URL.canParse(req.url, home)) return json(400, { error: 'This is not a valid address.' })
    const { pathname } = new URL(req.url, home)

    if (pathname.startsWith('/api/')) {
      const site = req.headers['sec-fetch-site']
      const changes = req.method !== 'GET'
      if ((site && site !== 'same-origin') || (changes && (req.headers.origin !== home || req.headers['content-type'] !== 'application/json'))) {
        return json(403, { error: 'This request did not come from the app.' })
      }
      try {
        const value = await api(req, pathname)
        return value === undefined ? json(404, { error: 'Not found' }) : json(200, value)
      } catch (error) {
        return json(400, { error: error.message, ...(error.cost !== undefined && { cost: error.cost }) })
      }
    }

    // A passkey belongs to the name localhost, so every page uses it.
    if (!req.headers.host.startsWith('localhost')) return res.writeHead(302, { location: `${home}${pathname}` }).end()
    if (pathname === '/') return res.writeHead(302, { location: '/app/' }).end()
    const file = path.join(root, pathname.endsWith('/') ? `${pathname}index.html` : pathname)
    const type = types[path.extname(file)]
    if (!type || !open.some((part) => file.startsWith(path.join(root, part)))) return send(404, 'text/plain', 'Not found')
    try {
      send(200, type, await readFile(file))
    } catch {
      send(404, 'text/plain', 'Not found')
    }
  }

  // Whatever goes wrong with one request, the app keeps running.
  return (req, res) => answer(req, res).catch(() => {
    if (!res.headersSent) res.writeHead(500)
    res.end()
  })
}
