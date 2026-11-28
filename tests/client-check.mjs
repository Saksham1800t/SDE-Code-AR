// Checks client links end to end: the real table definition in SQLite, the real
// server code on top of it, and the app's reading of the server's answers.
import { readFileSync, readdirSync } from 'node:fs'
import { runnerImport } from 'vite'

// Node's built-in SQLite is still marked experimental, and says so.
process.emitWarning = () => {}
const { DatabaseSync } = await import('node:sqlite')

const load = async (path) => (await runnerImport(path)).module
const worker = (await load('/worker/index.ts')).default
const { loadClient } = await load('/src/utils/loadClient.ts')
const { isClientCode, readClientReply } = await load('/src/shared/clients.ts')
const { clientExperience } = await load('/src/config/experiences.ts')

let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` ${detail}`}`)
}

const sqlite = new DatabaseSync(':memory:')
const folder = new URL('../migrations/', import.meta.url)
for (const file of readdirSync(folder).sort()) sqlite.exec(readFileSync(new URL(file, folder), 'utf8'))

const insert = (code, name, url, extra = {}) =>
  sqlite
    .prepare('INSERT INTO clients (code, name, website_url, view, status) VALUES (?, ?, ?, ?, ?)')
    .run(code, name, url, extra.view ?? 'desktop', extra.status ?? 'active')
const refused = (...row) => {
  try {
    insert(...row)
    return false
  } catch {
    return true
  }
}

insert('acme', 'Acme', 'https://acme.example/', { view: 'mobile' })
insert('resting', 'Resting Co', 'https://secret.example/', { status: 'paused' })
check('table: a code cannot be given out twice', refused('acme', 'Other', 'https://b.example/'))
for (const code of ['A', 'Acme2', 'a', 'a b', '-a1', 'a1-', 'demo', 'admin', 'api', 'x'.repeat(41)]) {
  check(`table: refuses the code ${JSON.stringify(code)}`, refused(code, 'N', 'https://a.example/'))
  check(`app: agrees about ${JSON.stringify(code)}`, !isClientCode(code))
}
for (const code of ['ab', 'my-shop-2', 'x'.repeat(40)]) {
  check(`table and app accept ${JSON.stringify(code)}`, isClientCode(code) && !refused(code, 'N', 'https://a.example/'))
}
check('table: refuses an insecure website', refused('plain', 'N', 'http://a.example/'))
check('table: refuses a blank name', refused('blank', '   ', 'https://a.example/'))
check('table: refuses an unknown view', refused('view', 'N', 'https://a.example/', { view: 'wide' }))
check('table: refuses an unknown status', refused('status', 'N', 'https://a.example/', { status: 'gone' }))

// The server, on a stand-in for Cloudflare's bindings.
const env = {
  DB: {
    prepare: (sql) => ({
      bind: (...values) => ({ first: async () => sqlite.prepare(sql).get(...values) ?? null }),
    }),
  },
  ASSETS: { fetch: async () => new Response('the app') },
}
const call = (path, init, bindings = env) =>
  worker.fetch(new Request(`https://app.example${path}`, init), bindings)
const json = async (path) => {
  const response = await call(path)
  return { status: response.status, body: await response.json(), headers: response.headers }
}

let answer = await json('/api/e/acme')
check('server: an active link', answer.status === 200 && JSON.stringify(answer.body) === JSON.stringify({ status: 'active', name: 'Acme', siteUrl: 'https://acme.example/', view: 'mobile', design: {}, images: {} }), JSON.stringify(answer.body))
check('server: answers are not cached', answer.headers.get('cache-control') === 'no-store')
answer = await json('/api/e/resting')
check('server: a paused link keeps its website private', answer.status === 200 && answer.body.status === 'paused' && !JSON.stringify(answer.body).includes('secret'))
for (const path of ['/api/e/nobody', '/api/e/ACME', "/api/e/'%20OR%201=1--", '/api/e/', '/api/e/acme/extra', '/api/clients', '/api/']) {
  check(`server: ${path} is not found`, (await call(path)).status === 404)
}
check('server: only reading is allowed', (await call('/api/e/acme', { method: 'POST' })).status === 405)
check('server: other paths are the app', (await (await call('/e/acme')).text()) === 'the app')
sqlite.prepare("INSERT INTO clients (code, name, website_url) VALUES ('self', 'Self', 'https://app.example/x')").run()
const log = console.error
console.error = () => {}
check('server: refuses to show the app inside itself', (await call('/api/e/self')).status === 500)
const broken = { ...env, DB: { prepare: () => { throw new Error('database down') } } }
const down = await call('/api/e/acme', {}, broken)
check('server: a database failure gives no details away', down.status === 500 && !(await down.text()).includes('database down'))
console.error = log

// The app, reading the server's answers.
globalThis.fetch = async (path) => call(path)
let result = await loadClient('acme')
check('app: finds a client', result.kind === 'found' && result.reply.status === 'active')
const experience = clientExperience('acme', result.reply)
check('app: presents it under the client\'s name', experience.title === 'Acme' && experience.tagline === 'acme.example' && experience.view === 'mobile' && !experience.logo)
check('app: with the powered-by badge', experience.watermark === 'Powered by SDE View' && !experience.ours)
check('app: knows a missing link', (await loadClient('nobody')).kind === 'missing')
check('app: knows a paused link', (await loadClient('resting')).reply?.status === 'paused')
for (const [name, fetch] of [
  ['no connection', async () => { throw new TypeError('offline') }],
  ['a server error', async () => new Response('{}', { status: 500 })],
  ['a page instead of an answer', async () => new Response('<!doctype html>')],
  ['a nonsense answer', async () => Response.json({ status: 'active', name: 'A' })],
]) {
  globalThis.fetch = fetch
  check(`app: reports ${name} as a failure`, (await loadClient('acme')).kind === 'failed')
}
check('app: rejects replies of the wrong shape', [null, 'x', {}, { status: 'paused' }, { status: 'other', name: 'A' }].every((v) => readClientReply(v) === null))

// A built file that is gone. Cloudflare answers with the app's page, marked to be kept.
const year = 'public, max-age=31536000, immutable'
const asked = []
const files = {
  ...env,
  ASSETS: {
    fetch: async (request) => {
      asked.push(request.headers.get('If-None-Match'))
      return request.url.endsWith('/assets/app-1.js')
        ? new Response('code', { headers: { 'Content-Type': 'text/javascript', 'Cache-Control': year } })
        : new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': year } })
    },
  },
}
let file = await call('/assets/gone-2.js', { headers: { 'If-None-Match': '"page"' } }, files)
check('server: a missing built file is not found', file.status === 404 && !(await file.text()).includes('<!doctype'))
check('server: and that answer is not kept', file.headers.get('cache-control') === 'no-store')
check('server: nor answered with “unchanged”', asked.at(-1) === null)
check('server: the same when only headers are asked for', (await call('/assets/gone-2.css', { method: 'HEAD' }, files)).status === 404)
file = await call('/assets/app-1.js', {}, files)
check('server: a file that is there is passed on as it is', file.status === 200 && (await file.text()) === 'code' && file.headers.get('cache-control') === year)
for (const path of ['/admin', '/demo-site', '/assets']) {
  file = await call(path, {}, files)
  check(`server: ${path} is still the app's page`, file.status === 200 && (await file.text()) === '<!doctype html>')
}

console.log(`${passed}/${passed + failed} passed`)
process.exit(failed ? 1 : 0)
