/**
 * The app's server on Cloudflare. It answers `/api/e/<code>` with one client's link;
 * everything else is the built app, served as static files.
 */
import { isClientCode, type ClientReply } from '../src/shared/clients'
import { parseSiteAddress } from '../src/utils/siteAddress'

// The parts of Cloudflare's database and file bindings that are used here.
interface Database {
  prepare(sql: string): {
    bind(...values: unknown[]): { first<Row>(): Promise<Row | null> }
  }
}

export interface Env {
  DB: Database
  ASSETS: { fetch(request: Request): Promise<Response> }
}

interface ClientRow {
  name: string
  website_url: string
  view: 'desktop' | 'mobile'
  status: 'active' | 'paused'
}

const CLIENT_PATH = /^\/api\/e\/([^/]+)$/

function reply(body: ClientReply | { error: string }, status = 200): Response {
  // Never cached: pausing or changing a link takes effect at once.
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })
}

const notFound = () => reply({ error: 'not-found' }, 404)

async function readClient(code: string, env: Env, appOrigin: string): Promise<Response> {
  if (!isClientCode(code)) return notFound()
  const row = await env.DB.prepare(
    'SELECT name, website_url, view, status FROM clients WHERE code = ?1',
  )
    .bind(code)
    .first<ClientRow>()
  if (!row) return notFound()
  if (row.status !== 'active') return reply({ status: 'paused', name: row.name })

  // Checked again here, whatever put it in the database.
  const site = parseSiteAddress(row.website_url, appOrigin)
  if (site.url === undefined) {
    console.error(`Client "${code}" has an unusable website address`)
    return reply({ error: 'unavailable' }, 500)
  }
  return reply({ status: 'active', name: row.name, siteUrl: site.url, view: row.view })
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)

    const code = CLIENT_PATH.exec(url.pathname)?.[1]
    if (!code) return notFound()
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return reply({ error: 'method-not-allowed' }, 405)
    }
    try {
      return await readClient(code, env, url.origin)
    } catch (error) {
      console.error(error)
      return reply({ error: 'unavailable' }, 500)
    }
  },
}
