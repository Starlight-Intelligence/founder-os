// Jobs are plain JSON files in one folder, so the founder owns them and can read, copy or delete them.
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { checkWork, fingerprint } from './job.mjs'
import { readKey, verifyApproval } from './passkey.mjs'
import { clean, hiddenCharacter } from './text.mjs'

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const OPEN = 200 // An agent that loses its way should not bury the founder.

export function openStore(folder) {
  const jobs = path.join(folder, 'jobs')
  const approverFile = path.join(folder, 'approver.json')
  const checked = new Map()

  // One change at a time, so an edit and an approval cannot overwrite each other.
  let last = Promise.resolve()
  const inTurn = (run) => (...args) => {
    const result = last.then(() => run(...args))
    last = result.catch(() => {})
    return result
  }

  // Write beside the file and rename, so a crash never leaves half a job.
  async function write(file, value) {
    await mkdir(path.dirname(file), { recursive: true })
    const temporary = `${file}.${randomUUID()}.tmp`
    await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 })
    await rename(temporary, file)
  }
  const read = async (file) => JSON.parse(await readFile(file, 'utf8'))
  function file(id) {
    if (typeof id !== 'string' || !ID.test(id)) throw new Error('There is no job with that id.')
    return path.join(jobs, `${id}.json`)
  }
  const missing = (error) => {
    if (error.code === 'ENOENT') return null
    throw error
  }
  const approver = () => read(approverFile).catch(missing)

  // The check is slow on strange texts, so each text is checked once while the app runs.
  function findingsFor(text, sha256) {
    if (!checked.has(sha256)) checked.set(sha256, checkWork(text).findings)
    return checked.get(sha256)
  }

  // The state is worked out from the files every time. A file that says "approved" proves nothing by itself.
  async function describe(job) {
    const sha256 = await fingerprint(job.text)
    const findings = findingsFor(job.text, sha256)
    const state = !job.approval
      ? findings.length ? 'stopped' : 'waiting'
      : (await verifyApproval(job, await approver())) ? 'approved' : 'broken'
    return { ...job, findings, state, sha256 }
  }

  async function get(id) {
    const job = await read(file(id)).catch(missing)
    if (!job) throw new Error('There is no job with that id.')
    if (job.id !== id || typeof job.text !== 'string' || typeof job.title !== 'string') throw new Error('The file of this job is damaged.')
    // Nothing gets in like this, so somebody changed the file.
    if (hiddenCharacter(job.text) || hiddenCharacter(job.title) || job.text.length > 30_000 || job.text.split('[').length > 300) throw new Error('The file of this job was changed outside the app and contains text that cannot be shown safely.')
    return describe(job)
  }
  async function save({ findings, state, sha256, ...job }) {
    await write(file(job.id), job)
    return get(job.id)
  }

  const ids = async () => (await readdir(jobs).catch((error) => missing(error) ?? []))
    .filter((n) => n.endsWith('.json')).map((n) => n.slice(0, -5)).filter((id) => ID.test(id))
  const undecided = async () => (await Promise.all((await ids()).map((id) => read(file(id)).catch(() => ({}))))).filter((job) => !job.approval).length

  // A damaged file is shown as damaged. It does not hide the rest.
  async function list() {
    const all = await Promise.all((await ids()).map((id) => get(id).catch(() => ({ id, title: `Unreadable file ${id.slice(0, 8)}`, agent: '', createdAt: '', findings: [], state: 'unreadable' }))))
    return all.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  }

  return {
    get,
    list,
    approver,
    add: inTurn(async ({ title, request = '', text, agent = 'Unknown agent', by = 'agent' }) => {
      const job = {
        id: randomUUID(),
        title: clean(title, 'title', { max: 200 }).replace(/\s+/g, ' '),
        request: clean(request, 'request', { max: 20_000, required: false }),
        text: clean(text, 'text', { max: 30_000 }),
        agent: clean(agent, 'agent', { max: 100 }).replace(/\s+/g, ' '),
        by, // 'founder' or 'agent'. The name above is only what an agent calls itself.
        createdAt: new Date().toISOString(),
        approval: null,
      }
      if (by === 'agent' && (await undecided()) >= OPEN) {
        throw new Error(`There are already ${OPEN} pieces waiting. The founder has to decide on some of them first.`)
      }
      return save(job)
    }),
    // Any change removes the approval, because the approval was for different words.
    edit: inTurn(async (id, text) => {
      const job = await get(id)
      const next = clean(text, 'text', { max: 30_000 })
      return next === job.text && job.state !== 'broken' ? job : save({ ...job, text: next, approval: null })
    }),
    approve: inTurn(async (id, approval) => {
      const job = await get(id)
      if (job.findings.length) throw new Error(`Not approved: ${job.findings.length} open finding(s).`)
      if (!(await verifyApproval({ ...job, approval }, await approver(), { now: Date.now() }))) {
        throw new Error('Not approved: the passkey did not match this text.')
      }
      return save({ ...job, approval })
    }),
    remove: inTurn(async (id) => {
      await unlink(file(id)).catch(missing)
      return { id }
    }),
    setApprover: inTurn(async ({ credentialId, publicKey, origin }) => {
      if (![credentialId, publicKey].every((v) => typeof v === 'string' && /^[\w-]{16,2000}$/.test(v))) throw new Error('The passkey could not be read.')
      readKey(publicKey) // Refuse a key now that could never approve anything later.
      await mkdir(folder, { recursive: true })
      const value = { credentialId, publicKey, origin, createdAt: new Date().toISOString() }
      // "wx" fails when the file exists, also when two programs try at once.
      await writeFile(approverFile, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600, flag: 'wx' }).catch((error) => {
        throw error.code === 'EEXIST' ? new Error('This workspace already has an approver.') : error
      })
      return value
    }),
  }
}
