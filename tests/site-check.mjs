// Checks the real website-address parser and the QR share address.
import { runnerImport } from 'vite'

const load = async (path) => (await runnerImport(path)).module
const { parseSiteAddress } = await load('/src/utils/siteAddress.ts')
const { buildShareUrl } = await load('/src/utils/shareUrl.ts')

let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` ${detail}`}`)
}
const app = 'https://app.example'
const parse = (input) => parseSiteAddress(input, app)

for (const [input, expected] of [
  ['wikipedia.org', 'https://wikipedia.org/'],
  ['  en.wikipedia.org/wiki/Augmented_reality  ', 'https://en.wikipedia.org/wiki/Augmented_reality'],
  ['https://example.com/a?b=1&c=2#d', 'https://example.com/a?b=1&c=2#d'],
  ['HTTP://Example.com', 'https://example.com/'],
  ['example.com:8443/x', 'https://example.com:8443/x'],
  ['http://localhost:5198/', 'http://localhost:5198/'],
  ['http://127.0.0.1:5198/page', 'http://127.0.0.1:5198/page'],
]) {
  const result = parse(input)
  check(`accepts ${JSON.stringify(input)}`, result.url === expected, JSON.stringify(result))
}
for (const input of [
  '', '   ', 'google', 'two words.com', 'javascript:alert(1)', 'javascript://example.com/%0aalert(1)',
  'data:text/html,<script>1</script>', 'file:///etc/passwd', 'ftp://example.com', 'intent://x#Intent;end',
  'https://user:pw@example.com', 'https://google.com@evil.example', 'mailto:a@b.com', 'https://', `example.com/${'a'.repeat(1100)}`,
  'https://app.example/e/demo', 'app.example',
]) {
  const result = parse(input)
  check(`rejects ${JSON.stringify(input.slice(0, 50))}`, result.url === undefined && result.error.length > 0, JSON.stringify(result))
}

const site = 'https://example.com/a?b=1&c=2#d'
const share = buildShareUrl(app, `/e/demo?${new URLSearchParams({ site })}`, true)
const opened = new URL(share.url)
check('QR link carries the website intact', opened.searchParams.get('site') === site && opened.searchParams.get('debug') === '1' && opened.pathname === '/e/demo', share.url)

console.log(`${passed}/${passed + failed} passed`)
process.exit(failed ? 1 : 0)
