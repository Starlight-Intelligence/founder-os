import { auditCopy } from '../vendor/claims-guard/claims-guard.mjs'

export const CHECK_NAME = 'Claims Guard'

export function check(text) {
  const report = auditCopy(text, 'draft')
  const findings = Object.entries(report.gates).flatMap(([gate, result]) =>
    result.findings.map((finding) => ({ gate, ...finding })),
  )
  return { passed: report.composite === 'PASS', findings }
}

// The structure rules (a title, a link, a next step) are for pages. A reply or a quote does not need them.
// A claim is the same claim with a wide space or a line break in it, so the text is read twice: line by line, and as one line.
export function checkWork(text) {
  const page = text.startsWith('# ')
  const lines = text.replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n')
  const joined = lines.replace(/(?<!\n)\n(?!\n)/g, ' ')
  const findings = check(lines).findings.filter((f) => page || f.gate !== 'structure')
  const seen = new Set(findings.map((f) => f.match.toLowerCase()))
  for (const f of check(joined).findings) {
    const phrase = f.gate === 'regulatedClaims' || f.rule === 'banned-phrase' || f.rule === 'fake-urgency'
    if (!phrase || seen.has(f.match.toLowerCase())) continue
    const line = lines.slice(0, joined.toLowerCase().indexOf(f.match.toLowerCase())).split('\n').length
    findings.push({ ...f, line })
  }
  return { passed: findings.length === 0, findings }
}

export async function fingerprint(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function createJob({ title, company, text }) {
  const { findings } = check(text)
  return { title, company, text, blocked: findings, approval: null }
}

// Any edit removes the approval, because the approval was for different words.
export function edit(job, text) {
  if (text === job.text) return job
  const seen = new Set(job.blocked.map((f) => `${f.rule}:${f.match}`))
  const added = check(text).findings.filter((f) => !seen.has(`${f.rule}:${f.match}`))
  return { ...job, text, blocked: [...job.blocked, ...added], approval: null }
}

export async function approve(job, { by, at = new Date().toISOString() }) {
  if (!by || !by.trim()) throw new Error('An approval needs a name.')
  const { passed, findings } = check(job.text)
  if (!passed) throw new Error(`Not approved: ${findings.length} open finding(s).`)
  return { ...job, approval: { by: by.trim(), at, sha256: await fingerprint(job.text) } }
}

export async function receipt(job) {
  if (!job.approval) throw new Error('There is no approval to write a receipt for.')
  if ((await fingerprint(job.text)) !== job.approval.sha256) {
    throw new Error('The text changed after approval.')
  }
  const stopped = job.blocked.length
    ? job.blocked.map((f) => `- "${f.match}" (${f.rule})`).join('\n')
    : '- Nothing'
  return `# Receipt: ${job.title}

Company: ${job.company} (fictional)
Approved by: ${job.approval.by}
Approved at: ${job.approval.at}
Text fingerprint (SHA-256): ${job.approval.sha256}

## Checked

${CHECK_NAME} ran on the approved text and found nothing open.
It matches wording patterns. It does not know whether a claim is true.

## Stopped along the way

${stopped}

## Not real in this demo

The company, its records and the AI draft were written in advance.
Nothing was published or sent.

## Approved text

${job.text.trim()}
`
}
