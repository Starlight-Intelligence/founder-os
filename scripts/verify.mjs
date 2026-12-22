// Checks a receipt without the app: node scripts/verify.mjs receipt.json "the key name the founder told you"
import { readFile } from 'node:fs/promises'
import { keyName, signedAt, signedOn, verifyApproval } from '../src/passkey.mjs'

const [file, expected] = process.argv.slice(2)
if (!file) {
  console.error('Use: node scripts/verify.mjs receipt.json "ab12 cd34 ef56 7890"')
  process.exit(2)
}
// A receipt comes from somebody else, so nothing in it may move the cursor or hide a line.
const plain = (text) => JSON.stringify(String(text).slice(0, 200)).replace(/[^\p{L}\p{N}\p{P}\p{S} ]/gu, '?')

const { id, title, text, approval } = JSON.parse(await readFile(file, 'utf8'))
const signed = await verifyApproval({ id, title, text, approval }, { publicKey: approval?.publicKey })
const name = signed ? keyName(approval.publicKey, signedOn(approval)) : ''
const same = expected?.replace(/\s/g, '').toLowerCase() === name.replace(/\s/g, '')

if (!signed) console.log('Not valid. The title, the text, the time or the signature was changed.')
else if (expected === undefined) {
  console.log(`Not checked completely. The signature fits the text, and its key is ${name}.`)
  console.log('Anyone can make a key. Ask the founder for their key name, on a call or in person, and run this again with that name.')
} else if (!same) console.log(`Not valid for this founder. The key is ${name}.`)
else console.log(`Valid. The founder approved ${plain(title)} at ${signedAt(approval)}, on the page ${signedOn(approval)}.`)

process.exit(signed && same ? 0 : 1)
