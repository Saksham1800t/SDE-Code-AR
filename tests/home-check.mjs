// Checks the front page: its content hangs together, its pictures exist, what search
// engines are told agrees everywhere, and its text renders without a browser.
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'vite'

// A server, not `runnerImport`: the page's stylesheet has to be understood too.
const server = await createServer({
  logLevel: 'error',
  server: { middlewareMode: true, ws: false, watch: null },
})
const load = (path) => server.ssrLoadModule(path)
const { SAMPLES, FIRST_SAMPLE, GESTURES, USES, QUESTIONS } = await load('/src/home/content.ts')
const { SITE_ORIGIN, HOME_TITLE, HOME_DESCRIPTION } = await load('/src/config/constants.ts')
const { render } = await load('/src/home/prerender.tsx')

let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` ${detail}`}`)
}
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const published = (path) => existsSync(new URL(`../public${path}`, import.meta.url))

check('the first sample exists', !!SAMPLES[FIRST_SAMPLE])
for (const sample of SAMPLES) {
  check(`${sample.label}: three steps`, sample.steps.length === 3 && !!sample.flowTitle)
}
check('each sample has its own kind of page', new Set(SAMPLES.map((s) => s.page.kind)).size === SAMPLES.length)
check('each example opens its own sample', new Set(USES.map((use) => use.sample)).size === USES.length && USES.every((use) => !!SAMPLES[use.sample]))
for (const { picture } of [...GESTURES, ...USES]) check(`${picture} is published`, published(picture))
for (const { picture } of USES) {
  check(`${picture} stands on its own`, read(`public${picture}`).startsWith('<svg xmlns="http://www.w3.org/2000/svg"'))
}

const page = read('index.html')
const meta = (key) => new RegExp(`(?:name|property)="${key}"\\s+content="([^"]*)"`).exec(page)?.[1]
check('the title matches', page.includes(`<title>${HOME_TITLE}</title>`) && meta('og:title') === HOME_TITLE)
check('the description matches', meta('description') === HOME_DESCRIPTION && meta('og:description') === HOME_DESCRIPTION, meta('description'))
check('the description fits a search result', HOME_DESCRIPTION.length <= 160, HOME_DESCRIPTION.length)
check('one address everywhere', page.includes(`rel="canonical" href="${SITE_ORIGIN}/"`) && meta('og:url') === `${SITE_ORIGIN}/`)
check('the share picture is published', meta('og:image') === `${SITE_ORIGIN}/share.png` && published('/share.png'))
check('the icon is published', published('/icon.png'))
check('robots.txt names the sitemap', read('public/robots.txt').includes(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`))
check('the sitemap lists the front page only', read('public/sitemap.xml').match(/<loc>[^<]*<\/loc>/g).join() === `<loc>${SITE_ORIGIN}/</loc>`)
const headers = read('public/_headers').replace(/\r/g, '')
for (const path of ['/admin', '/admin/*', '/e/*', '/demo-site']) {
  check(`${path} is kept out of search`, headers.includes(`\n${path}\n  X-Robots-Tag: noindex\n`))
}
check('the front page is not', !headers.includes('\n/\n'))
// Cloudflare answers a missing file with the app's page, which must not be kept in its place.
check('no file is kept without asking again', !/^\s+Cache-Control:.*(immutable|max-age=[1-9])/m.test(headers))

// React marks the seams between pieces of text; readers see the text joined.
const { html, data } = render()
const text = html.replace(/<!-- -->/g, '').replace(/&#x27;/g, "'")
check('renders the headline', /<h1>Your website, floating in the room\.<\/h1>/.test(text))
check('renders every sample’s steps', SAMPLES.every((s) => text.includes(s.flowTitle) && s.steps.every(([title]) => text.includes(title))))
check('renders every question and answer', QUESTIONS.every(([q, a]) => text.includes(q) && text.includes(a)))
check('renders without a browser query', text.includes('href="/e/sde-code"'))
const faq = data['@graph'].find((part) => part['@type'] === 'FAQPage')
check('tells search engines the same questions', faq.mainEntity.length === QUESTIONS.length && faq.mainEntity[0].acceptedAnswer.text === QUESTIONS[0][1])

await server.close()
console.log(`${passed}/${passed + failed} passed`)
process.exit(failed ? 1 : 0)
