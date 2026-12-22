// What the founder sees has to be what the founder signs. Characters that hide, reorder or disguise text are refused.
// Emoji joined by an invisible character, with or without their style mark.
const EMOJI = /\p{RGI_Emoji}|(?<=\p{ExtPict}[\ufe0f\u{1f3fb}-\u{1f3ff}]?)\u200d(?=\p{ExtPict})|(?<=[\p{ExtPict}\p{S}])[\ufe0e\ufe0f]/gv
// Scripts that need a joiner inside words, scripts that mark word breaks invisibly, and variants of Han characters.
const NEEDED = /(?<=[\p{scx=Arab}\p{scx=Deva}\p{scx=Beng}\p{scx=Gujr}\p{scx=Guru}\p{scx=Orya}\p{scx=Knda}\p{scx=Mlym}\p{scx=Sinh}\p{scx=Taml}\p{scx=Telu}\p{scx=Khmr}])[\u200c\u200d](?=[\p{scx=Arab}\p{scx=Deva}\p{scx=Beng}\p{scx=Gujr}\p{scx=Guru}\p{scx=Orya}\p{scx=Knda}\p{scx=Mlym}\p{scx=Sinh}\p{scx=Taml}\p{scx=Telu}\p{scx=Khmr}])|(?<=[\p{sc=Thai}\p{sc=Khmr}\p{sc=Laoo}\p{sc=Mymr}])\u200b(?=[\p{sc=Thai}\p{sc=Khmr}\p{sc=Laoo}\p{sc=Mymr}])|(?<=\p{sc=Han})[\u{e0100}-\u{e01ef}]/gv
// Control, format and unassigned characters, plus letters and marks that show nothing.
const HIDDEN = /[[\p{C}\u2028\u2029\u034f\u115f\u1160\u17b4\u17b5\u3164\uffa0\u2800\ufe00-\ufe0f\u{e0100}-\u{e01ef}]--[\n\t]]/v
const EITHER = new RegExp(`(${EMOJI.source}|${NEEDED.source})|${HIDDEN.source}`, 'gv')

export function hiddenCharacter(text) {
  for (const [found, allowed] of text.matchAll(EITHER)) if (allowed === undefined) return `U+${found.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`
  return null
}

/** Takes the hidden characters out and keeps the ones that writing needs. */
export const strip = (text) => text.replace(/\r\n?/g, '\n').replace(EITHER, (found, allowed) => allowed ?? '')

export function clean(value, field, { max, required = true }) {
  if (typeof value !== 'string' || (required && !value.trim())) throw new Error(`"${field}" has to be text.`)
  if (value.length > max) throw new Error(`"${field}" is longer than ${max.toLocaleString('en-US')} characters.`)
  const text = value.replace(/\r\n?/g, '\n').trim()
  const hidden = hiddenCharacter(text)
  if (hidden) throw new Error(`"${field}" contains a character that cannot be seen (${hidden}). Remove it, so that what you read is what you sign.`)
  // The wording check looks for a link after every bracket, which takes minutes on a text full of them.
  if (text.split('[').length > 300) throw new Error(`"${field}" has too many square brackets.`)
  return text
}
