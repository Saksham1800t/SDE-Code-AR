/** Whether a website's response headers let this app show it inside a frame. */

/** One entry of a `frame-ancestors` list, matched against the app's address. */
function matches(source: string, app: URL): boolean {
  const text = source.toLowerCase()
  if (text === '*') return true
  if (/^[a-z][a-z0-9+.-]*:$/.test(text)) return text === app.protocol
  // [scheme://]host[:port][/path], where the host may start with "*.".
  const parts = /^(?:([a-z][a-z0-9+.-]*):\/\/)?(\*\.)?([^/:*]+)(?::(\d+|\*))?(?:\/.*)?$/.exec(text)
  if (!parts) return false // keywords such as 'self' and 'none' do not name this app
  const [, scheme, wildcard, host, port] = parts
  // A source naming http also covers the secure address.
  if (scheme && `${scheme}:` !== app.protocol && !(scheme === 'http' && app.protocol === 'https:')) {
    return false
  }
  if (wildcard ? !app.hostname.endsWith(`.${host}`) : app.hostname !== host) return false
  return port === '*' || (port ?? '') === app.port
}

/**
 * Returns why the website refuses to be shown in the app, or null if it allows it.
 * As browsers do, a `frame-ancestors` rule overrides the older X-Frame-Options.
 */
export function framingRefusal(headers: Headers, appOrigin: string): string | null {
  const app = new URL(appOrigin)
  // Several policies arrive joined by commas, and every one of them must allow it.
  const rules = (headers.get('Content-Security-Policy') ?? '')
    .split(',')
    .map((policy) =>
      policy
        .split(';')
        .map((directive) => directive.trim().split(/\s+/))
        .find(([name]) => name?.toLowerCase() === 'frame-ancestors'),
    )
    .filter((rule) => rule !== undefined)

  if (rules.length > 0) {
    return rules.every((rule) => rule.slice(1).some((source) => matches(source, app)))
      ? null
      : 'Its Content-Security-Policy header does not allow this app (frame-ancestors).'
  }

  const options = (headers.get('X-Frame-Options') ?? '')
    .split(',')
    .map((value) => value.trim().toUpperCase())
  return options.some((value) => value === 'DENY' || value === 'SAMEORIGIN')
    ? 'It sends X-Frame-Options, which forbids showing it inside other websites.'
    : null
}
