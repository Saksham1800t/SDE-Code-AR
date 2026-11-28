// Runs every *-check.mjs in this folder: `npm test`.
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const folder = fileURLToPath(new URL('.', import.meta.url))
const root = fileURLToPath(new URL('..', import.meta.url))
const checks = readdirSync(folder).filter((name) => name.endsWith('-check.mjs'))

const failed = []
for (const name of checks) {
  // From the project root, where the checks expect to find the source.
  const run = spawnSync(process.execPath, [`${folder}${name}`], { cwd: root, encoding: 'utf8' })
  const lines = `${run.stdout}${run.stderr}`.trimEnd().split('\n')
  if (run.status === 0) {
    console.log(`${name}: ${lines.at(-1)}`)
  } else {
    failed.push(name)
    console.log(`${name}: FAILED\n${lines.join('\n')}`)
  }
}

console.log(failed.length ? `\nFailed: ${failed.join(', ')}` : `\nAll ${checks.length} checks passed`)
process.exit(failed.length || !checks.length ? 1 : 0)
