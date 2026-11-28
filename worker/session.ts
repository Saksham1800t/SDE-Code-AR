/**
 * Signing in to the admin panel with one password, kept as the secret ADMIN_PASSWORD in
 * Cloudflare. A sign-in is a random token in a cookie that scripts cannot read; the
 * database keeps only its fingerprint. Guessing is slowed by limiting tries.
 */
import { MIN_PASSWORD_LENGTH } from '../src/shared/admin'
import type { Database } from './database'

/** The `__Host-` prefix: only this exact address can set it, and only securely. */
export const SIGN_IN_COOKIE = '__Host-admin'
export const SIGN_IN_S = 7 * 24 * 60 * 60
export const TRY_WINDOW_S = 15 * 60
export const TRIES_PER_ADDRESS = 5
/** Across all addresses, against guessing from many at once. */
export const TRIES_IN_ALL = 100

const encoder = new TextEncoder()
const TOKEN = /^[0-9a-f]{64}$/

const hex = (bytes: ArrayBuffer | Uint8Array) =>
  Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')
const now = () => Math.floor(Date.now() / 1000)

/** The password, if one long enough has been set; otherwise nobody can sign in. */
export const usablePassword = (password: string | undefined) =>
  password && password.length >= MIN_PASSWORD_LENGTH ? password : null

/** Compares digests, in a time that does not depend on how much of a guess is right. */
async function isPassword(guess: string, password: string): Promise<boolean> {
  const [a, b] = await Promise.all(
    [guess, password].map(
      async (text) => new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text))),
    ),
  )
  return a.reduce((difference, byte, index) => difference | (byte ^ b[index]), 0) === 0
}

/** What is stored for a token. Keyed by the password, so changing that ends every sign-in. */
async function fingerprint(token: string, password: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(token)))
}

function readToken(request: Request): string | null {
  const prefix = `${SIGN_IN_COOKIE}=`
  const cookies = request.headers.get('Cookie')?.split(';') ?? []
  const value = cookies.map((part) => part.trim()).find((part) => part.startsWith(prefix))
  const token = value?.slice(prefix.length)
  return token && TOKEN.test(token) ? token : null
}

const cookie = (value: string, maxAgeS: number) =>
  `${SIGN_IN_COOKIE}=${value}; Path=/; Max-Age=${maxAgeS}; Secure; HttpOnly; SameSite=Strict`

export async function signIn(
  db: Database,
  password: string,
  guess: string,
  address: string,
): Promise<{ cookie: string } | { refused: 'wrong-password' | 'too-many-tries' }> {
  const time = now()
  await db.prepare('DELETE FROM sign_in_tries WHERE tried_at <= ?1').bind(time - TRY_WINDOW_S).run()
  // Counted before the password is looked at, and in one statement, so that many tries
  // sent at the same moment cannot all slip under the limit.
  const counted = await db
    .prepare(
      `INSERT INTO sign_in_tries (address, tried_at) SELECT ?1, ?2
       WHERE (SELECT COUNT(*) FROM sign_in_tries WHERE address = ?1) < ?3
       AND (SELECT COUNT(*) FROM sign_in_tries) < ?4`,
    )
    .bind(address, time, TRIES_PER_ADDRESS, TRIES_IN_ALL)
    .run()
  if (counted.meta.changes === 0) return { refused: 'too-many-tries' }
  if (!(await isPassword(guess, password))) return { refused: 'wrong-password' }

  await db.prepare('DELETE FROM sign_in_tries WHERE address = ?1').bind(address).run()
  await db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?1').bind(time).run()
  const token = hex(crypto.getRandomValues(new Uint8Array(32)))
  await db
    .prepare('INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?1, ?2)')
    .bind(await fingerprint(token, password), time + SIGN_IN_S)
    .run()
  return { cookie: cookie(token, SIGN_IN_S) }
}

export async function isSignedIn(
  request: Request,
  db: Database,
  password: string,
): Promise<boolean> {
  const token = readToken(request)
  if (!token) return false
  const found = await db
    .prepare('SELECT 1 AS found FROM admin_sessions WHERE token_hash = ?1 AND expires_at > ?2')
    .bind(await fingerprint(token, password), now())
    .first()
  return found !== null
}

/** Ends this sign-in, and returns the cookie that removes it from the browser. */
export async function signOut(request: Request, db: Database, password: string): Promise<string> {
  const token = readToken(request)
  if (token) {
    await db
      .prepare('DELETE FROM admin_sessions WHERE token_hash = ?1')
      .bind(await fingerprint(token, password))
      .run()
  }
  return cookie('', 0)
}
