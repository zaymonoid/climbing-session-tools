// Copy src to dist and stamp the service worker with a hash of everything in src,
// so any change ships as a new version.
import { createHash } from 'node:crypto'
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'

const at = (path) => new URL(path, import.meta.url)
const hash = createHash('sha256')
for (const file of readdirSync(at('src')).toSorted())
  hash.update(file).update(readFileSync(at(`src/${file}`)))
const version = hash.digest('hex').slice(0, 12)

rmSync(at('dist'), { recursive: true, force: true })
cpSync(at('src'), at('dist'), { recursive: true })

const worker = readFileSync(at('dist/sw.js'), 'utf8')
const stamped = worker.replace("const VERSION = 'dev'", `const VERSION = '${version}'`)
if (stamped === worker) throw new Error("sw.js has no `const VERSION = 'dev'` line to stamp")
writeFileSync(at('dist/sw.js'), stamped)
