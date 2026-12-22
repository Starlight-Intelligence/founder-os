import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('..', import.meta.url))
const types = { '.html': 'text/html', '.css': 'text/css', '.mjs': 'text/javascript', '.woff2': 'font/woff2' }
const port = Number(process.env.PORT ?? 4173)

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost')
  if (pathname === '/') return res.writeHead(302, { location: '/demo/' }).end()
  const file = path.join(root, pathname.endsWith('/') ? `${pathname}index.html` : pathname)
  const type = types[path.extname(file)]
  if (!type || !file.startsWith(root)) return res.writeHead(404).end('Not found')
  try {
    res.writeHead(200, { 'content-type': `${type}; charset=utf-8` }).end(await readFile(file))
  } catch {
    res.writeHead(404).end('Not found')
  }
}).listen(port, '127.0.0.1', () => console.log(`Starlight Founder OS demo: http://localhost:${port}`))
