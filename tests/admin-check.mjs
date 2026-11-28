// Checks the admin side of the server on the real tables in SQLite: signing in with a
// password, the limit on tries, managing clients, and reading websites' headers.
import { readFileSync, readdirSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer, runnerImport } from 'vite'

// Node's built-in SQLite is still marked experimental, and says so.
process.emitWarning = () => {}
const { DatabaseSync } = await import('node:sqlite')

const load = async (path) => (await runnerImport(path)).module
const worker = (await load('/worker/index.ts')).default
const { framingRefusal } = await load('/worker/framing.ts')
const { suggestCode, readWebsite } = await load('/src/shared/admin.ts')
const { qrSvgFile } = await load('/src/utils/qrPath.ts')

let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` ${detail}`}`)
}

const APP = 'https://app.example'
const PASSWORD = crypto.randomUUID()

// The websites the server is asked to check.
const sites = {
  'https://open.example/': () => new Response('ok'),
  'https://closed.example/': () => new Response('ok', { headers: { 'X-Frame-Options': 'DENY' } }),
  'https://broken.example/': () => new Response('no', { status: 502 }),
}
globalThis.fetch = async (input) => {
  const url = String(input)
  if (sites[url]) return sites[url]()
  throw new TypeError('unreachable')
}

// The clock, moved forward so that waiting takes no real time.
let ahead = 0
const realNow = Date.now.bind(Date)
Date.now = () => realNow() + ahead * 1000

const sqlite = new DatabaseSync(':memory:')
const folder = new URL('../migrations/', import.meta.url)
for (const file of readdirSync(folder).sort()) sqlite.exec(readFileSync(new URL(file, folder), 'utf8'))
const rows = (table) => sqlite.prepare(`SELECT * FROM ${table}`).all()
const env = {
  ADMIN_PASSWORD: PASSWORD,
  DB: {
    prepare: (sql) => ({
      bind: (...values) => ({
        first: async () => sqlite.prepare(sql).get(...values) ?? null,
        all: async () => ({ results: sqlite.prepare(sql).all(...values) }),
        run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...values).changes) } }),
      }),
    }),
    // Not used here: designs have their own checks.
    batch: async (statements) => {
      for (const statement of statements) await statement.run()
    },
  },
  ASSETS: { fetch: async () => new Response('the app') },
}

/** The signed-in cookie, once there is one. */
let session = null
async function call(method, path, { body, cookie = session, origin = APP, type = 'application/json', address = '203.0.113.1', bindings = env } = {}) {
  const headers = { 'CF-Connecting-IP': address }
  if (cookie) headers.Cookie = cookie
  if (body !== undefined) {
    if (origin) headers.Origin = origin
    headers['Content-Type'] = type
  }
  const response = await worker.fetch(
    new Request(`${APP}${path}`, { method, headers, body: typeof body === 'string' ? body : body && JSON.stringify(body) }),
    bindings,
  )
  const text = await response.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch {
    /* not JSON */
  }
  return { status: response.status, json, text, headers: response.headers }
}

const signIn = (password = PASSWORD, options = {}) =>
  call('POST', '/admin/api/sign-in', { body: { password }, cookie: null, ...options })
const cookieOf = (answer) => answer.headers.get('set-cookie')?.split(';')[0]
const mayList = async (cookie, bindings = env) =>
  (await call('GET', '/admin/api/clients', { cookie, bindings })).status === 200

const log = console.error
console.error = () => {}

// ── Signing in ─────────────────────────────────────────────────────────────
for (const [name, value] of [['no password', undefined], ['an empty password', ''], ['a short password', 'elevenchars']]) {
  const bindings = { ...env, ADMIN_PASSWORD: value }
  const answers = [await signIn(value || 'x', { bindings }), await call('GET', '/admin/api/clients', { bindings })]
  check(`closed with ${name}`, answers.every((a) => a.status === 503 && a.json.error === 'not-set-up' && !cookieOf(a)))
}
let answer = await call('GET', '/admin/api/clients')
check('not signed in: refused', answer.status === 401 && answer.json.error === 'signed-out' && !answer.json.clients)
check('not signed in: may not write', (await call('POST', '/admin/api/clients', { body: { code: 'x1', name: 'X', siteUrl: 'x.example', view: 'desktop' } })).status === 401 && rows('clients').length === 0)
check('not signed in: may not test websites', (await call('POST', '/admin/api/check', { body: { siteUrl: 'open.example' } })).status === 401)
check('a stranger cannot tell what exists', (await call('GET', '/admin/api/nothing/at/all')).status === 401)

answer = await signIn('not the password')
check('a wrong password is refused', answer.status === 401 && answer.json.error === 'wrong-password' && !cookieOf(answer))
check('so is part of it', (await signIn(PASSWORD.slice(0, -1))).status === 401)
check('and more than it', (await signIn(`${PASSWORD} `)).status === 401)
check('no password at all is not a try', (await call('POST', '/admin/api/sign-in', { body: {}, cookie: null })).status === 400 && rows('sign_in_tries').length === 3)
check('another website cannot sign in', (await signIn(PASSWORD, { origin: 'https://evil.example' })).status === 400)
check('nor with a plain form', (await call('POST', '/admin/api/sign-in', { body: JSON.stringify({ password: PASSWORD }), type: 'text/plain', cookie: null })).status === 400)
check('there is no signing in by address', (await call('GET', `/admin/api/sign-in?password=${PASSWORD}`, { cookie: null })).status === 401)

answer = await signIn()
session = cookieOf(answer)
const attributes = answer.headers.get('set-cookie')
check('the right password signs in', answer.status === 200 && /^__Host-admin=[0-9a-f]{64}$/.test(session), answer.text)
for (const attribute of ['Path=/', 'Secure', 'HttpOnly', 'SameSite=Strict', 'Max-Age=604800']) {
  check(`the cookie is ${attribute}`, attributes.split('; ').includes(attribute), attributes)
}
check('the cookie names no other domain', !/domain=/i.test(attributes))
check('signing in forgets the wrong tries', rows('sign_in_tries').length === 0)
const stored = JSON.stringify(rows('admin_sessions'))
check('the database holds neither password nor cookie', !stored.includes(PASSWORD) && !stored.includes(session.split('=')[1]))
check('signed in: may list', await mayList(session))
check('the cookie is found among others', await mayList(`a=1; ${session}; b=2`))
check('a made-up cookie is refused', !(await mayList(`__Host-admin=${'0'.repeat(64)}`)))
check('so is a broken one', !(await mayList('__Host-admin=%%%')))
check('so is the same value under another name', !(await mayList(session.replace('__Host-admin', 'admin'))))
check('changing the password ends sign-ins', !(await mayList(session, { ...env, ADMIN_PASSWORD: `${PASSWORD}x` })))

const second = cookieOf(await signIn())
check('two devices can be signed in', second !== session && (await mayList(second)) && (await mayList(session)))
check('another website cannot sign out', (await call('POST', '/admin/api/sign-out', { body: {}, cookie: second, origin: 'https://evil.example' })).status === 400 && (await mayList(second)))
answer = await call('POST', '/admin/api/sign-out', { body: {}, cookie: second })
check('signing out removes the cookie', answer.status === 200 && answer.headers.get('set-cookie').startsWith('__Host-admin=; ') && answer.headers.get('set-cookie').includes('Max-Age=0'))
check('and the old one no longer works', !(await mayList(second)))
check('without ending the other sign-in', await mayList(session))

ahead = 7 * 24 * 60 * 60 - 5
check('a sign-in lasts a week', await mayList(session))
ahead += 10
check('and then ends', !(await mayList(session)))

// ── The limit on tries ─────────────────────────────────────────────────────
for (let i = 0; i < 5; i += 1) await signIn(`guess ${i}`)
answer = await signIn()
check('five wrong tries stop even the right password', answer.status === 429 && answer.json.error === 'too-many-tries' && !cookieOf(answer))
check('and say how long to wait', answer.headers.get('retry-after') === '900')
check('another address is not affected', (await signIn(PASSWORD, { address: '203.0.113.2' })).status === 200)
ahead += 14 * 60
check('still stopped after 14 minutes', (await signIn()).status === 429)
ahead += 61
check('open again after 15', (await signIn()).status === 200)

const burst = await Promise.all(Array.from({ length: 30 }, (_, i) => signIn(`burst ${i}`)))
check('tries sent together cannot pass the limit', burst.filter((a) => a.status === 401).length === 5 && burst.filter((a) => a.status === 429).length === 25, burst.map((a) => a.status).join())
check('stopped tries are not stored', rows('sign_in_tries').length === 5, rows('sign_in_tries').length)

ahead += 16 * 60
for (let i = 0; i < 100; i += 1) await signIn('wrong', { address: `198.51.100.${i}` })
check('too many tries in all stop every address', (await signIn(PASSWORD, { address: '203.0.113.9' })).status === 429)
ahead += 16 * 60
answer = await signIn()
session = cookieOf(answer)
check('until they are old', answer.status === 200 && rows('sign_in_tries').length === 0)
ahead += 8 * 24 * 60 * 60
session = cookieOf(await signIn())
check('ended sign-ins are cleared away', rows('admin_sessions').length === 1, rows('admin_sessions').length)

// ── Managing clients ───────────────────────────────────────────────────────
const acme = { code: 'acme', name: '  Acme  ', siteUrl: 'open.example', view: 'desktop' }
answer = await call('POST', '/admin/api/clients', { body: acme })
check('adds a client, tidied up', answer.status === 201 && answer.json.client.name === 'Acme' && answer.json.client.siteUrl === 'https://open.example/' && answer.json.client.status === 'active', answer.text)
check('answers are not cached', answer.headers.get('cache-control') === 'no-store')
check('the new link works', (await call('GET', '/api/e/acme', { cookie: null })).json.status === 'active')
answer = await call('POST', '/admin/api/clients', { body: acme })
check('a used code is refused', answer.status === 409 && !!answer.json.problems.code)
answer = await call('POST', '/admin/api/clients', { body: { code: 'Admin!', name: '', siteUrl: 'http://localhost', view: 'x' } })
check('every wrong field is explained', answer.status === 400 && ['code', 'name', 'siteUrl', 'view'].every((field) => answer.json.problems[field]), answer.text)
for (const siteUrl of ['http://localhost:3000', 'https://192.168.0.1/', 'https://127.0.0.1/', `${APP}/admin`, 'javascript:alert(1)']) {
  const refused = await call('POST', '/admin/api/clients', { body: { ...acme, code: 'other', siteUrl } })
  check(`refuses the website ${siteUrl}`, refused.status === 400 && !!refused.json.problems.siteUrl, refused.text)
}
check('another website cannot write (origin)', (await call('POST', '/admin/api/clients', { body: { ...acme, code: 'evil' }, origin: 'https://evil.example' })).status === 400)
check('nor without saying where from', (await call('POST', '/admin/api/clients', { body: { ...acme, code: 'evil' }, origin: null })).status === 400)
check('nor as a plain form', (await call('POST', '/admin/api/clients', { body: JSON.stringify({ ...acme, code: 'evil' }), type: 'text/plain' })).status === 400)
check('nor with a huge body', (await call('POST', '/admin/api/clients', { body: { ...acme, code: 'evil', extra: 'x'.repeat(6000) } })).status === 400)
check('nor with a broken one', (await call('POST', '/admin/api/clients', { body: '{' })).status === 400)
check('none of those added anything', (await call('GET', '/admin/api/clients')).json.clients.length === 1)

answer = await call('PATCH', '/admin/api/clients/acme', { body: { status: 'paused' } })
check('pauses a client, keeping the rest', answer.status === 200 && answer.json.client.status === 'paused' && answer.json.client.name === 'Acme', answer.text)
check('the paused link says so', (await call('GET', '/api/e/acme', { cookie: null })).json.status === 'paused')
answer = await call('PATCH', '/admin/api/clients/acme', { body: { name: 'Acme Two', view: 'mobile', status: 'active', code: 'moved' } })
check('edits a client, never its code', answer.json.client.name === 'Acme Two' && answer.json.client.view === 'mobile' && answer.json.client.code === 'acme', answer.text)
check('refuses an unknown status', (await call('PATCH', '/admin/api/clients/acme', { body: { status: 'deleted' } })).status === 400)
check('refuses a bad change', (await call('PATCH', '/admin/api/clients/acme', { body: { name: ' ' } })).status === 400)
check('knows no such client', (await call('PATCH', '/admin/api/clients/nobody', { body: { status: 'paused' } })).status === 404)
for (const [method, path] of [['DELETE', '/admin/api/clients/acme'], ['GET', '/admin/api/clients/acme'], ['GET', '/admin/api/other'], ['POST', '/admin/api/clients/acme'], ['PATCH', '/admin/api/clients'], ['PATCH', '/admin/api/clients/acme/x']]) {
  check(`no ${method} ${path}`, (await call(method, path, { body: method === 'GET' ? undefined : {} })).status === 404)
}
await call('POST', '/admin/api/clients', { body: { ...acme, code: 'zed', name: 'beta' } })
check('lists clients by name', (await call('GET', '/admin/api/clients')).json.clients.map((c) => c.name).join() === 'Acme Two,beta')
check('the admin page itself is the app', (await call('GET', '/admin', { cookie: null })).text === 'the app')

// ── Testing a website ──────────────────────────────────────────────────────
const frame = async (siteUrl) => (await call('POST', '/admin/api/check', { body: { siteUrl } })).json
check('an open website is allowed', (await frame('open.example')).frame === 'allowed')
check('a closed one is refused, with a reason', (await frame('closed.example')).frame === 'refused')
check('an error page is uncertain', (await frame('broken.example')).frame === 'unknown')
check('an unreachable one is uncertain', (await frame('gone.example')).frame === 'unknown')
check('private addresses are not fetched', !!(await frame('https://10.0.0.1/')).problems)
console.error = log

const refusal = (headers) => framingRefusal(new Headers(headers), 'https://ar.sdeview.workers.dev')
const csp = (value) => ({ 'Content-Security-Policy': value })
for (const [name, headers] of [
  ['no headers', {}],
  ['any origin', csp('frame-ancestors *')],
  ['any secure origin', csp("default-src 'self'; frame-ancestors https:")],
  ['this app by name', csp("frame-ancestors 'self' https://ar.sdeview.workers.dev")],
  ['this app without scheme', csp('frame-ancestors ar.sdeview.workers.dev')],
  ['a wildcard that covers it', csp('frame-ancestors https://*.workers.dev')],
  ['a policy about other things', csp("default-src 'self'")],
  ['an allowing rule beside an old header', { ...csp('frame-ancestors *'), 'X-Frame-Options': 'DENY' }],
  ['the obsolete allow-from', { 'X-Frame-Options': 'ALLOW-FROM https://x.example' }],
]) {
  check(`framing allowed: ${name}`, refusal(headers) === null, refusal(headers))
}
for (const [name, headers] of [
  ['deny', { 'X-Frame-Options': 'deny' }],
  ['same origin', { 'X-Frame-Options': 'SAMEORIGIN' }],
  ['none', csp("frame-ancestors 'none'")],
  ['self only', csp("frame-ancestors 'self'")],
  ['another site', csp('frame-ancestors https://other.example')],
  ['a wildcard elsewhere', csp('frame-ancestors https://*.sdeview.example')],
  ['the bare parent of a wildcard', csp('frame-ancestors https://*.ar.sdeview.workers.dev')],
  ['another port', csp('frame-ancestors https://ar.sdeview.workers.dev:8443')],
  ['one of two policies refusing', csp("frame-ancestors *, frame-ancestors 'self'")],
]) {
  check(`framing refused: ${name}`, typeof refusal(headers) === 'string')
}

// ── Small things ───────────────────────────────────────────────────────────
check('a code from a name', suggestCode('  Blue Bakery & Café! ') === 'blue-bakery-cafe', suggestCode('  Blue Bakery & Café! '))
check('no code from nothing usable', suggestCode('!!') === '' && suggestCode('Admin') === '')
check('long names give valid codes', suggestCode(`${'a'.repeat(39)} bc`) === 'a'.repeat(39))
check('a website is completed', readWebsite('acme.example/shop', APP).url === 'https://acme.example/shop')
check('a QR file is a picture of the right size', /^<svg [^>]*width="1024"/.test(qrSvgFile('https://a.example/e/x', 1024)))

// ── The website script's setup steps ───────────────────────────────────────
const steps = await load('/src/pages/admin/scriptSetup.ts')
check('the script line names the app', steps.scriptLine(APP) === `<script src="${APP}/ar-bridge.js"></script>`)
check('Astro is told to leave it alone', steps.astroLine(APP).startsWith('<script is:inline src='))
const [header, value] = steps.frameHeader(APP).split(': ')
check('the suggested header lets the app show a website', framingRefusal(new Headers({ [header]: value, 'X-Frame-Options': 'DENY' }), APP) === null)
check('the script it names is published', readFileSync(new URL('../public/ar-bridge.js', import.meta.url), 'utf8').includes('ar-web-site'))
// A server, not `runnerImport`: the panel's stylesheet has to be understood too.
const server = await createServer({ logLevel: 'error', server: { middlewareMode: true, ws: false, watch: null } })
const { ScriptGuide } = await server.ssrLoadModule('/src/pages/admin/ScriptGuide.tsx')
const { TestResult } = await server.ssrLoadModule('/src/pages/admin/TestResult.tsx')
globalThis.window = { location: { origin: APP, host: 'app.example' } }
let html = renderToStaticMarkup(createElement(ScriptGuide))
check('the guide has five steps and the line to copy', html.match(/<h3>/g).length === 5 && html.includes(`&lt;script src=&quot;${APP}/ar-bridge.js&quot;&gt;&lt;/script&gt;`) && html.includes('aria-label="Copy the script line"'))
check('with the Astro, Next.js and header versions', html.includes('is:inline') && html.includes('next/script') && html.includes('frame-ancestors &#x27;self&#x27; https://app.example'))
const silent = { phase: 'done', frame: { frame: 'allowed' }, hands: false }
check('a silent website points to the steps', renderToStaticMarkup(createElement(TestResult, { test: silent, onSteps: () => {} })).includes('See all the steps'))
check('but not where leaving would lose a form', !renderToStaticMarkup(createElement(TestResult, { test: silent })).includes('See all the steps'))
delete globalThis.window
await server.close()

console.log(`${passed}/${passed + failed} passed`)
process.exit(failed ? 1 : 0)
