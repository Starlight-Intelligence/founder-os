import { createServer } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { openLabs } from '../src/labs.mjs'
import { createApp } from '../src/server.mjs'
import { openStore } from '../src/store.mjs'

// Settings can stand in a file named .env, which works the same way on every system.
const settings = fileURLToPath(new URL('../.env', import.meta.url))
// Some editors put an invisible mark at the start of a file, which would become part of the first name.
if (existsSync(settings)) process.env = { ...parseEnv(readFileSync(settings, 'utf8').replace(/^\ufeff/, '')), ...process.env }

const port = Number(process.env.PORT || 4173)
const stop = (message) => { console.error(message); process.exit(1) }
if (!Number.isInteger(port) || port < 1024 || port > 65535) stop('PORT has to be a number from 1024 to 65535.')
const folder = process.env.FOUNDER_OS_FOLDER && path.resolve(process.env.FOUNDER_OS_FOLDER)

let labs
try {
  labs = openLabs({ key: process.env.AI_GATEWAY_API_KEY, gateway: process.env.AI_GATEWAY_URL || undefined, local: process.env.OLLAMA_URL || undefined })
} catch (error) { stop(error.message) }

const app = createApp({ store: openStore(folder || fileURLToPath(new URL('../work', import.meta.url))), labs, port, folder })
// "localhost" can mean either address. We take both, so no other program can answer in our place.
const listen = (host) => new Promise((done) => {
  createServer(app).listen(port, host, done).on('error', (error) => {
    if (error.code === 'EADDRINUSE') stop(`Another program already uses port ${port}. Stop it, or start with another PORT.`)
    if (host === '127.0.0.1') stop(error.message)
    done() // This computer has no IPv6.
  })
})
await listen('127.0.0.1')
await listen('::1')
console.log(`Starlight Founder OS: http://localhost:${port}`)
