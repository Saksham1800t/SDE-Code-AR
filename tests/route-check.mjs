// Checks the real routing and share-address modules.
import { runnerImport } from 'vite'

const load = async (path) => (await runnerImport(path)).module
const { resolveRoute, redirectFor } = await load('/src/utils/routes.ts')
const { buildShareUrl } = await load('/src/utils/shareUrl.ts')

let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` ${detail}`}`)
}

check('root forwards to the demo', redirectFor('/') === '/e/demo')
check('other paths are not forwarded', redirectFor('/e/nope') === '/e/nope')
for (const path of ['/e/demo', '/e/demo/']) {
  const route = resolveRoute(path)
  check(`${path} is the demo`, route.kind === 'experience' && route.experience.title === 'AR Shop Demo' && route.experience.sitePath === '/demo-site')
}
for (const path of ['/demo-site', '/demo-site/']) check(`${path} is the website`, resolveRoute(path).kind === 'site')
for (const path of ['/e/unknown', '/e/Demo', '/e/', '/e', '/e/demo/extra', '/e/constructor', '/e/__proto__', '/e/toString', '/about', '/demo']) {
  check(`${path} is not found`, resolveRoute(path).kind === 'not-found', resolveRoute(path).kind)
}

const share = (base, debug = false) => buildShareUrl(base, '/e/demo', debug)
const secure = share('https://example.trycloudflare.com/e/demo?qr=1')
check('share: keeps only the experience path', secure.url === 'https://example.trycloudflare.com/e/demo' && secure.warning === null, secure.url)
check('share: assumes https', share('yourdomain.com').url === 'https://yourdomain.com/e/demo')
check('share: passes the debug flag', share('https://a.example', true).url === 'https://a.example/e/demo?debug=1')
check('share: warns about localhost', /localhost/.test(share('http://localhost:8080').warning))
check('share: warns about plain http', /https/.test(share('http://192.168.1.5:5173').warning))
check('share: network https address is fine', share('https://192.168.1.5:5173').warning === null)
for (const bad of ['', '   ', 'ftp://a.example', 'https://', 'http://exa mple']) {
  check(`share: rejects ${JSON.stringify(bad)}`, share(bad) === null, JSON.stringify(share(bad)))
}

console.log(`${passed}/${passed + failed} passed`)
process.exit(failed ? 1 : 0)
