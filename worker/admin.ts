/**
 * `/admin/api/…`: signing in, and managing clients, which only the signed-in
 * administrator may do. Clients are paused, never deleted, so that a printed code is
 * never given to someone else.
 */
import { ADMIN_API, checkDetails, codeProblem, readWebsite, type Client, type FrameCheck } from '../src/shared/admin'
import type { ClientRow, Database } from './database'
import { DESIGN_COLUMNS, forgetImage, saveDesign, toDesign } from './design'
import { framingRefusal } from './framing'
import { reply } from './reply'
import { isSignedIn, signIn, signOut, TRY_WINDOW_S, usablePassword } from './session'

const CHECK_TIMEOUT_MS = 8000
const MAX_BODY_LENGTH = 5000
/** A design may carry all of its pictures. */
const MAX_DESIGN_LENGTH = 1_400_000
const COLUMNS = `code, name, website_url, view, status, ${DESIGN_COLUMNS}`

const toClient = ({ code, name, website_url, view, status, ...row }: ClientRow): Client => ({
  code,
  name,
  siteUrl: website_url,
  view,
  status,
  ...toDesign(row),
})
const error = (kind: string, status: number) => reply({ error: kind }, status)

const findClient = (db: Database, code: string) =>
  db.prepare(`SELECT ${COLUMNS} FROM clients WHERE code = ?1`).bind(code).first<ClientRow>()

/**
 * The body of a change, or null if it may not be trusted: it must come from this
 * app's own pages. Another website can make a signed-in browser send requests here,
 * but not with this content type, nor claiming this origin.
 */
async function readChange(
  request: Request,
  appOrigin: string,
  maxLength = MAX_BODY_LENGTH,
): Promise<Record<string, unknown> | null> {
  if (request.headers.get('Origin') !== appOrigin) return null
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return null
  const text = await request.text()
  if (text.length > maxLength) return null
  try {
    const value: unknown = JSON.parse(text)
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

async function listClients(db: Database): Promise<Response> {
  const { results } = await db
    .prepare(`SELECT ${COLUMNS} FROM clients ORDER BY name COLLATE NOCASE, code`)
    .bind()
    .all<ClientRow>()
  return reply({ clients: results.map(toClient) })
}

async function createClient(db: Database, body: Record<string, unknown>, appOrigin: string) {
  const code = typeof body.code === 'string' ? body.code : ''
  const checked = checkDetails(body, appOrigin)
  const wrongCode = codeProblem(code)
  if (!checked.details || wrongCode) {
    return reply({ problems: { ...checked.problems, ...(wrongCode && { code: wrongCode }) } }, 400)
  }
  const taken = () => reply({ problems: { code: 'This link is already used' } }, 409)
  if (await findClient(db, code)) return taken()

  const { name, siteUrl, view } = checked.details
  try {
    await db
      .prepare('INSERT INTO clients (code, name, website_url, view) VALUES (?1, ?2, ?3, ?4)')
      .bind(code, name, siteUrl, view)
      .run()
  } catch (failure) {
    if (await findClient(db, code)) return taken() // added a moment ago
    throw failure
  }
  return reply({ client: toClient((await findClient(db, code))!) }, 201)
}

async function updateClient(
  db: Database,
  code: string,
  body: Record<string, unknown>,
  appOrigin: string,
) {
  const row = await findClient(db, code)
  if (!row) return error('not-found', 404)

  // Anything not mentioned stays as it is. The code itself never changes.
  const next = { ...toClient(row), ...body }
  if (next.status !== 'active' && next.status !== 'paused') return error('bad-request', 400)
  const checked = checkDetails(next, appOrigin)
  if (!checked.details) return reply({ problems: checked.problems }, 400)

  const { name, siteUrl, view } = checked.details
  const changes = [
    db
      .prepare(
        `UPDATE clients SET name = ?2, website_url = ?3, view = ?4, status = ?5,
         updated_at = datetime('now') WHERE code = ?1`,
      )
      .bind(code, name, siteUrl, view, next.status),
  ]
  // The picture for shared links shows the name: an old one must not stay.
  if (name !== row.name && !toDesign(row).design.displayName) {
    changes.push(forgetImage(db, code, 'share'))
  }
  await db.batch(changes)
  return reply({ client: toClient((await findClient(db, code))!) })
}

/** Asks a website for its headers, to say whether the app will be able to show it. */
async function checkWebsite(input: unknown, appOrigin: string): Promise<Response> {
  const site = readWebsite(typeof input === 'string' ? input : '', appOrigin)
  if ('error' in site) return reply({ problems: { siteUrl: site.error } }, 400)

  let result: FrameCheck
  try {
    const response = await fetch(site.url, {
      headers: { Accept: 'text/html' },
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    })
    // Only the headers matter. Not waited for: the page itself is of no interest.
    response.body?.cancel().catch(() => {})
    const refusal = framingRefusal(response.headers, appOrigin)
    if (refusal) result = { frame: 'refused', reason: refusal }
    else if (!response.ok) {
      result = { frame: 'unknown', reason: `The website answered with error ${response.status}.` }
    } else result = { frame: 'allowed' }
  } catch {
    result = { frame: 'unknown', reason: 'The website could not be reached.' }
  }
  return reply(result)
}

/** The two requests that may be made without being signed in. */
async function session(
  request: Request,
  db: Database,
  password: string,
  resource: 'sign-in' | 'sign-out',
  body: Record<string, unknown>,
): Promise<Response> {
  if (resource === 'sign-out') {
    const cookie = await signOut(request, db, password)
    return reply({ signedIn: false }, 200, { 'Set-Cookie': cookie })
  }
  if (typeof body.password !== 'string' || !body.password) return error('bad-request', 400)
  // Cloudflare sets this header itself; a visitor cannot choose it.
  const address = request.headers.get('CF-Connecting-IP') ?? 'unknown'
  const result = await signIn(db, password, body.password, address)
  if ('cookie' in result) return reply({ signedIn: true }, 200, { 'Set-Cookie': result.cookie })
  if (result.refused === 'wrong-password') return error(result.refused, 401)
  return reply({ error: result.refused }, 429, { 'Retry-After': String(TRY_WINDOW_S) })
}

export async function handleAdmin(
  request: Request,
  env: { DB: Database; ADMIN_PASSWORD?: string },
): Promise<Response> {
  const password = usablePassword(env.ADMIN_PASSWORD)
  if (!password) return error('not-set-up', 503)

  const url = new URL(request.url)
  const [resource, code, part, ...rest] = url.pathname.slice(ADMIN_API.length + 1).split('/')
  const { method } = request

  if (method === 'POST' && !code && (resource === 'sign-in' || resource === 'sign-out')) {
    const body = await readChange(request, url.origin)
    if (!body) return error('bad-request', 400)
    return session(request, env.DB, password, resource, body)
  }
  // Before anything else, so that a stranger learns nothing, not even what exists.
  if (!(await isSignedIn(request, env.DB, password))) return error('signed-out', 401)

  if (method === 'PUT' && resource === 'clients' && code && part === 'design' && !rest.length) {
    const body = await readChange(request, url.origin, MAX_DESIGN_LENGTH)
    if (!body) return error('bad-request', 400)
    if (!(await findClient(env.DB, code))) return error('not-found', 404)
    const refused = await saveDesign(env.DB, code, body)
    return refused ?? reply({ client: toClient((await findClient(env.DB, code))!) })
  }
  if (part !== undefined) return error('not-found', 404)

  if (method === 'GET' && resource === 'clients' && !code) {
    return listClients(env.DB)
  }
  const writes =
    (method === 'POST' && resource === 'clients' && !code) ||
    (method === 'PATCH' && resource === 'clients' && !!code) ||
    (method === 'POST' && resource === 'check' && !code)
  if (!writes) return error('not-found', 404)

  const body = await readChange(request, url.origin)
  if (!body) return error('bad-request', 400)
  if (resource === 'check') return checkWebsite(body.siteUrl, url.origin)
  return method === 'POST'
    ? createClient(env.DB, body, url.origin)
    : updateClient(env.DB, code!, body, url.origin)
}
