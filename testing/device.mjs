import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { challenge, statement } from '../src/passkey.mjs'
import { openStore } from '../src/store.mjs'

export const newStore = async () => openStore(await mkdtemp(path.join(tmpdir(), 'founder-os-')))

/** A stand-in for the founder's device. It signs the way a real passkey does. */
export function newDevice(kind = 'ec', options = { namedCurve: 'P-256' }) {
  const { publicKey, privateKey } = generateKeyPairSync(kind, options)
  const spki = publicKey.export({ format: 'der', type: 'spki' }).toString('base64url')
  return {
    approver: { credentialId: 'a'.repeat(22), publicKey: spki, origin: 'http://localhost:4173' },
    approve(job, { at = new Date().toISOString(), flags = 0x05, site = 'localhost', origin = 'http://localhost:4173', type = 'webauthn.get' } = {}) {
      const said = statement({ id: job.id, title: job.title, sha256: createHash('sha256').update(job.text).digest('hex'), at })
      const client = Buffer.from(JSON.stringify({ type, challenge: challenge(said), origin, crossOrigin: false }))
      const data = Buffer.concat([createHash('sha256').update(site).digest(), Buffer.from([flags, 0, 0, 0, 1])])
      const signature = sign('sha256', Buffer.concat([data, createHash('sha256').update(client).digest()]), privateKey)
      return { statement: said, publicKey: spki, authenticatorData: data.toString('base64url'), clientDataJSON: client.toString('base64url'), signature: signature.toString('base64url') }
    },
  }
}
