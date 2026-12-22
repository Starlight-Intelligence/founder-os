// The browser half of an approval. The device keeps the private key, and this page never sees it.
const encode = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const decode = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

const readable = (error) => new Error(
  error.name === 'NotAllowedError' ? 'Your device did not confirm it. Nothing was approved.' : `Your device could not do this. ${error.message}`,
)

export async function createKey() {
  if (!globalThis.PublicKeyCredential) throw new Error('This browser has no passkeys. Use a current version of Chrome, Edge, Safari or Firefox.')
  const credential = await navigator.credentials.create({ publicKey: {
    rp: { id: 'localhost', name: 'Starlight Founder OS' },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'Founder', displayName: 'Founder' },
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { userVerification: 'required' },
  } }).catch((error) => { throw readable(error) })
  const publicKey = credential.response.getPublicKey()
  if (!publicKey) throw new Error('This device uses a kind of key that is not supported.')
  return { credentialId: credential.id, publicKey: encode(publicKey) }
}

export async function sign({ statement, challenge }, credentialId) {
  const { response } = await navigator.credentials.get({ publicKey: {
    rpId: 'localhost',
    challenge: decode(challenge),
    allowCredentials: [{ type: 'public-key', id: decode(credentialId) }],
    userVerification: 'required',
  } }).catch((error) => { throw readable(error) })
  return {
    statement,
    authenticatorData: encode(response.authenticatorData),
    clientDataJSON: encode(response.clientDataJSON),
    signature: encode(response.signature),
  }
}
