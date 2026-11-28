// Checks the real routing and share-address modules.
import { runnerImport } from 'vite'

const load = async (path) => (await runnerImport(path)).module
const { resolveRoute, experiencePath } = await load('/src/utils/routes.ts')
const { buildShareUrl } = await load('/src/utils/shareUrl.ts')
const { isHandheld } = await load('/src/utils/deviceSupport.ts')
const { contactLink } = await load('/src/utils/contactLink.ts')
const { EXAMPLE_CODE } = await load('/src/config/constants.ts')

let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` ${detail}`}`)
}

check('/ is the front page', resolveRoute('/').kind === 'home')
check('the admin panel', resolveRoute('/admin').kind === 'admin' && resolveRoute('/admin/').kind === 'admin')
check('experiences live under /e/', experiencePath('demo') === '/e/demo')
check('the front page’s example is a client’s link', resolveRoute(experiencePath(EXAMPLE_CODE)).kind === 'client')
check('contact opens an email with a subject', contactLink('a@example.com') === 'mailto:a@example.com?subject=SDE%20View%20for%20my%20website')
check('an iPhone is handheld', isHandheld('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1'))
check('a Windows computer is not', !isHandheld('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0 Safari/537.36'))
for (const path of ['/e/demo', '/e/demo/']) {
  const route = resolveRoute(path)
  check(`${path} is the demo`, route.kind === 'experience' && route.experience.title === 'AR Shop Demo' && route.experience.sitePath === '/demo-site' && route.experience.watermark === 'SDE View')
}
for (const path of ['/demo-site', '/demo-site/']) check(`${path} is the website`, resolveRoute(path).kind === 'site')
for (const path of ['/e/acme', '/e/acme/', '/e/my-shop-2', '/e/sde-code', '/e/constructor']) {
  const route = resolveRoute(path)
  check(`${path} is a client's link`, route.kind === 'client' && path.startsWith(`/e/${route.code}`), route.kind)
}
for (const path of ['/e/Demo', '/e/', '/e', '/e/sde', '/e/demo/extra', '/e/__proto__', '/e/toString', '/e/a', '/e/-acme', '/e/acme-', '/e/admin', '/e/api', '/e/ac%20me', `/e/${'a'.repeat(41)}`, '/about', '/demo', '/administrator', '/admin/other']) {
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
