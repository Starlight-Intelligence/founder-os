// Claims Guard is also a command line tool, so its file imports node:fs and node:path.
// The browser never calls these. The page maps both imports here so the file runs unchanged.
export const readFileSync = undefined
export const readdirSync = undefined
export const statSync = undefined
export default { basename: () => '' }
