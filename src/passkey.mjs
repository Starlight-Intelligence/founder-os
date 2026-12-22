// An approval is a WebAuthn signature over one sentence: this job, this title, this exact text, this moment.
// Anyone with the founder's public key can check it, without this app and without us.
import { createHash, createPublicKey, timingSafeEqual, verify } from 'node:crypto'

const LOCAL = /^http:\/\/localhost:\d{1,5}$/
export const MINUTES = 5 * 60 * 1000
const sha256 = (value) => createHash('sha256').update(value).digest()
const bytes = (text) => Buffer.from(text, 'base64url')
const PRESENT = 0x01
const VERIFIED = 0x04

export const statement = ({ id, title, sha256: hash, at }) =>
  JSON.stringify({ type: 'founder-os-approval', version: 1, job: id, title, sha256: hash, at })

export const challenge = (text) => sha256(text).toString('base64url')

/** Most devices sign with P-256. Windows Hello can use RSA. Anything else is refused. */
export function readKey(publicKey) {
  const key = createPublicKey({ key: bytes(publicKey), format: 'der', type: 'spki' })
  const p256 = key.asymmetricKeyType === 'ec' && key.asymmetricKeyDetails.namedCurve === 'prime256v1'
  const rsa = key.asymmetricKeyType === 'rsa' && key.asymmetricKeyDetails.modulusLength >= 2048
  if (!p256 && !rsa) throw new Error('This kind of key is not supported.')
  return key
}

/**
 * True only when the approver's own device signed exactly this title and text.
 * With `approver.origin` the signature must come from that page. A passkey works on every local port, so another
 * page on this computer could otherwise ask for a touch and use it here.
 * With `now` it must also have just happened.
 */
export async function verifyApproval(job, approver, { now } = {}) {
  try {
    const { approval } = job
    if (!approver || approval.publicKey !== approver.publicKey) return false
    if (!job.text.isWellFormed() || !job.title.isWellFormed()) return false // Broken characters can share one fingerprint.
    const { at } = JSON.parse(approval.statement)
    const signed = Date.parse(at)
    if (Number.isNaN(signed) || new Date(signed).toISOString() !== at) return false
    if (now !== undefined && Math.abs(now - signed) > MINUTES) return false
    if (approval.statement !== statement({ id: job.id, title: job.title, sha256: sha256(job.text).toString('hex'), at })) return false

    const client = JSON.parse(bytes(approval.clientDataJSON).toString('utf8'))
    if (client.type !== 'webauthn.get' || client.challenge !== challenge(approval.statement)) return false
    if (!LOCAL.test(client.origin) || client.crossOrigin === true) return false
    if (approver.origin !== undefined && client.origin !== approver.origin) return false

    const data = bytes(approval.authenticatorData)
    if (data.length < 37 || !timingSafeEqual(data.subarray(0, 32), sha256('localhost'))) return false
    // Present is a touch. Verified is a fingerprint, a face or a PIN. We need both.
    if ((data[32] & PRESENT) === 0 || (data[32] & VERIFIED) === 0) return false

    return verify('sha256', Buffer.concat([data, sha256(bytes(approval.clientDataJSON))]), readKey(approval.publicKey), bytes(approval.signature))
  } catch {
    return false
  }
}

export const signedAt = (approval) => JSON.parse(approval.statement).at
export const signedOn = (approval) => JSON.parse(bytes(approval.clientDataJSON).toString('utf8')).origin

export function receipt({ id, title, text, approval, agent, request }) {
  return JSON.stringify({ type: 'founder-os-receipt', version: 1, id, title, text, approval, notSigned: { agent, request } }, null, 2)
}

/** A short name for the public key and the page it signs on. A person can read it out and compare it. A signature made on another page gets another name. */
export const keyName = (publicKey, origin) => sha256(Buffer.concat([bytes(publicKey), Buffer.from(` ${origin}`)])).toString('hex').slice(0, 16).replace(/(.{4})(?=.)/g, '$1 ')
