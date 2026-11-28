/**
 * A client's design and pictures in the database: reading them for visitors, and
 * saving a whole change at once for the administrator.
 */
import {
  checkDesign,
  IMAGE_KINDS,
  IMAGE_LIMITS,
  imageType,
  readDesign,
  readImageVersions,
  type Design,
  type ImageKind,
  type ImageType,
  type ImageVersions,
} from '../src/shared/design'
import type { Database } from './database'
import { reply } from './reply'

/** Where each kind of picture is kept. */
const tableOf = (kind: ImageKind) => (kind === 'share' ? 'share_images' : 'client_images')

/** Columns that, beside the client's own, say how its pages look. */
export const DESIGN_COLUMNS = [
  'design',
  ...IMAGE_KINDS.map(
    (kind) =>
      `(SELECT version FROM ${tableOf(kind)} AS i
        WHERE i.code = clients.code AND i.kind = '${kind}') AS ${kind}`,
  ),
].join(', ')

export interface DesignRow {
  design: string
  logo: string | null
  picture: string | null
  share: string | null
}

export function toDesign({ design, ...versions }: DesignRow): { design: Design; images: ImageVersions } {
  let stored: unknown = null
  try {
    stored = JSON.parse(design)
  } catch {
    // A broken entry shows the usual look.
  }
  return { design: readDesign(stored), images: readImageVersions(versions) }
}

interface NewImage {
  type: ImageType
  data: Uint8Array
}

/** A picture sent as a `data:` address, if it really is one the app accepts. */
function readImage(value: unknown, kind: ImageKind): NewImage | null {
  if (typeof value !== 'string') return null
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value)
  if (!match) return null
  // Four characters carry three bytes: refuse early what cannot fit.
  if (match[2].length > Math.ceil(IMAGE_LIMITS[kind].bytes / 3) * 4) return null
  let data: Uint8Array
  try {
    data = Uint8Array.from(atob(match[2]), (character) => character.charCodeAt(0))
  } catch {
    return null
  }
  if (data.length > IMAGE_LIMITS[kind].bytes) return null
  const type = imageType(data)
  // Not every chat app shows other kinds.
  if (kind === 'share' && type !== 'image/jpeg') return null
  return type === match[1] ? { type, data } : null
}

export const forgetImage = (db: Database, code: string, kind: ImageKind) =>
  db.prepare(`DELETE FROM ${tableOf(kind)} WHERE code = ?1 AND kind = ?2`).bind(code, kind)

/**
 * Saves a design. In `images`, a `data:` address replaces a picture, `null` removes it,
 * and a kind not mentioned stays. Nothing is changed unless all of it is acceptable.
 */
export async function saveDesign(
  db: Database,
  code: string,
  body: Record<string, unknown>,
): Promise<Response | null> {
  const checked = checkDesign(body.design)
  if ('problem' in checked) return reply({ problems: { design: checked.problem } }, 400)

  const changes = [
    db
      .prepare(`UPDATE clients SET design = ?2, updated_at = datetime('now') WHERE code = ?1`)
      .bind(code, JSON.stringify(checked.design)),
  ]
  const images = (body.images ?? {}) as Record<string, unknown>
  for (const kind of IMAGE_KINDS) {
    if (!(kind in images)) continue
    if (images[kind] === null) {
      changes.push(forgetImage(db, code, kind))
      continue
    }
    const image = readImage(images[kind], kind)
    if (!image) {
      const limit = Math.round(IMAGE_LIMITS[kind].bytes / 1000)
      const use = kind === 'share' ? 'a JPEG' : 'a PNG, JPEG or WebP'
      return reply({ problems: { [kind]: `Use ${use} picture under ${limit} kB` } }, 400)
    }
    const version = crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    changes.push(
      db
        .prepare(
          `INSERT OR REPLACE INTO ${tableOf(kind)} (code, kind, type, data, version)
           VALUES (?1, ?2, ?3, ?4, ?5)`,
        )
        .bind(code, kind, image.type, image.data, version),
    )
  }
  await db.batch(changes) // all of them, or none
  return null
}

/** One of a client's pictures, for anyone: it is part of the client's public page. */
export async function serveImage(
  db: Database,
  code: string,
  kind: ImageKind,
  version: string | null,
): Promise<Response | null> {
  const row = await db
    .prepare(`SELECT type, data, version FROM ${tableOf(kind)} WHERE code = ?1 AND kind = ?2`)
    .bind(code, kind)
    .first<{ type: string; data: number[] | ArrayBuffer | Uint8Array; version: string }>()
  if (!row) return null
  // The database hands bytes back as a list of numbers.
  const data = new Uint8Array(row.data as ArrayBuffer)
  return new Response(data, {
    headers: {
      'Content-Type': row.type,
      // An address that names this version always means these bytes.
      'Cache-Control':
        version === row.version ? 'public, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    },
  })
}
