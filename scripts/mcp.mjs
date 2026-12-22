// The connection an AI app starts by itself: node scripts/mcp.mjs [work folder]
// One JSON message per line in, one per line out.
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { createHandler } from '../src/mcp.mjs'
import { openStore } from '../src/store.mjs'

const folder = process.argv[2] || process.env.FOUNDER_OS_FOLDER || fileURLToPath(new URL('../work', import.meta.url))
const handle = createHandler(openStore(folder))
const send = (message) => process.stdout.write(`${JSON.stringify(message)}\n`)

for await (const line of createInterface({ input: process.stdin })) {
  if (!line.trim()) continue
  let message
  try {
    message = JSON.parse(line)
  } catch {
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'This line is not JSON.' } })
    continue
  }
  const answer = await handle(message)
  if (answer) send(answer)
}
