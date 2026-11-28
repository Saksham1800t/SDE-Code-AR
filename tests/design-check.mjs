// Checks clients' designs: which settings are kept, the colour sums, saving them with
// pictures on the real tables in SQLite, and what visitors are given.
import { readFileSync, readdirSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer, runnerImport } from 'vite'

// Node's built-in SQLite is still marked experimental, and says so.
process.emitWarning = () => {}
const { DatabaseSync } = await import('node:sqlite')

const load = async (path) => (await runnerImport(path)).module
const worker = (await load('/worker/index.ts')).default
const { readDesign, checkDesign, imageType, IMAGE_LIMITS } = await load('/src/shared/design.ts')
const { readClientReply } = await load('/src/shared/clients.ts')
const { clientExperience } = await load('/src/config/experiences.ts')
const { contrast, textOn, readableOn } = await load('/src/utils/colour.ts')
const { readLink, linkHref } = await load('/src/shared/links.ts')
const { pageContact, opensBeside } = await load('/src/components/pageWords.ts')
const { qrLook } = await load('/src/components/pageLook.ts')
const { qrDrawing, qrSvgFile } = await load('/src/utils/qrPath.ts')

let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` ${detail}`}`)
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// ── Which settings are kept ────────────────────────────────────────────────
const full = { displayName: 'Blue Bakery', tagline: 'Fresh bread', hideTagline: true, accent: '#2457ff', theme: 'light', background: 'picture', font: 'classic', layout: 'banner' }
check('keeps every valid setting', same(readDesign(full), full))
check('an empty design stays empty', same(readDesign({}), {}) && same(readDesign(null), {}) && same(readDesign('x'), {}))
for (const [name, value] of [
  ['a colour that is not one', { accent: 'red' }],
  ['a colour carrying code', { accent: '#123456;background:url(x)' }],
  ['an unknown theme', { theme: 'neon' }],
  ['an unknown font', { font: 'Comic Sans' }],
  ['an unknown layout', { layout: 'grid' }],
  ['a name too long', { displayName: 'x'.repeat(61) }],
  ['a line too long', { tagline: 'x'.repeat(81) }],
  ['a number for a name', { displayName: 5 }],
  ['a field of its own', { css: 'body{}' }],
]) {
  check(`drops ${name}`, same(readDesign(value), {}))
  check(`will not save ${name}`, 'problem' in checkDesign(value))
}
check('colours are written in one way', readDesign({ accent: '#2457FF' }).accent === '#2457ff')
check('text is one tidy line', readDesign({ displayName: '  Blue\n\tBakery  ' }).displayName === 'Blue Bakery')
check('cleared settings save as the usual look', same(checkDesign({ displayName: '', hideTagline: false, tagline: '   ' }).design ?? null, {}) || same(checkDesign({ displayName: '', hideTagline: false }).design, {}))
check('a design must be an object', ['x', 4, [], null].every((value) => 'problem' in checkDesign(value)))

// ── Words and buttons ──────────────────────────────────────────────────────
const words = {
  welcome: 'Hello there',
  buttonText: 'See our menu',
  links: [{ kind: 'call', value: '+442079460000', label: 'Ring us' }, { kind: 'menu', value: 'https://acme.example/menu' }],
  hideGestures: true,
  captions: { point: 'to look', scroll: 'to move' },
  hideContact: true,
  contactText: 'Talk to us',
  contactButton: 'Write',
  contactTo: { kind: 'email', value: 'hello@acme.example' },
  hideBadge: true,
}
check('keeps the words and buttons', same(readDesign(words), words), JSON.stringify(readDesign(words)))
const value = (kind, text) => readLink({ kind, value: text })?.value
for (const [kind, text, stored] of [
  ['call', ' +44 (20) 7946-0000 ', '+442079460000'],
  ['call', '112', '112'],
  ['whatsapp', '+44 20 7946 0000', '442079460000'],
  ['whatsapp', '0044 20 7946 0000', '442079460000'],
  ['email', ' hello@acme.example ', 'hello@acme.example'],
  ['menu', 'acme.example/menu', 'https://acme.example/menu'],
  ['social', 'HTTPS://Social.example/Acme?x=1', 'https://social.example/Acme?x=1'],
  ['directions', 'https://maps.example/?q=1,2', 'https://maps.example/?q=1,2'],
]) {
  check(`${kind}: accepts ${text.trim()}`, value(kind, text) === stored, value(kind, text))
}
for (const [kind, text] of [
  ['call', 'ring me'],
  ['call', '12'],
  ['whatsapp', '020 7946 0000'],
  ['email', 'hello@acme'],
  ['email', 'a@acme.example?subject=x&bcc=b@evil.example'],
  ['email', 'a@acme.example,b@evil.example'],
  ['website', 'http://acme.example'],
  ['website', 'javascript:alert(1)'],
  ['website', 'data:text/html,x'],
  ['website', 'intent://acme.example#Intent;end'],
  ['website', 'https://acme.example@evil.example'],
  ['website', 'localhost'],
  ['website', 'two words.example'],
  ['website', `https://acme.example/${'x'.repeat(600)}`],
  ['website', ''],
]) {
  check(`${kind}: refuses ${text.slice(0, 40) || 'nothing'}`, value(kind, text) === undefined, value(kind, text))
}
check('refuses an unknown kind of button', !readLink({ kind: 'script', value: 'https://a.example' }))
check('buttons lead where they say', same(words.links.concat({ kind: 'whatsapp', value: '442079460000' }, words.contactTo).map(linkHref), ['tel:+442079460000', 'https://acme.example/menu', 'https://wa.me/442079460000', 'mailto:hello@acme.example']))
const site = { kind: 'website', value: 'https://acme.example/' }
check('leaves out unusable buttons when reading', readDesign({ links: [site, { kind: 'call', value: 'x' }, 7] }).links.length === 1)
check('keeps at most six buttons', readDesign({ links: Array(9).fill(site) }).links.length === 6)
for (const [name, design, about] of [
  ['an unusable button', { links: [site, { kind: 'call', value: 'x' }] }, 'Extra button 2: Enter a phone number'],
  ['an empty button', { links: [{ kind: 'email', value: '' }] }, 'Extra button 1: Enter an email address'],
  ['seven buttons', { links: Array(7).fill(site) }, 'at most 6'],
  ['buttons that are no list', { links: 'x' }, 'could not be read'],
  ['an unusable contact', { contactTo: { kind: 'whatsapp', value: '0' } }, 'Contact card'],
  ['a menu as the contact', { contactTo: { kind: 'menu', value: 'https://a.example' } }, 'Contact card'],
  ['a long welcome', { welcome: 'x'.repeat(161) }, 'welcome'],
  ['a long button', { buttonText: 'x'.repeat(31) }, 'buttonText'],
  ['a long caption', { captions: { point: 'to look', pinch: 'x'.repeat(25) } }, 'captions'],
]) {
  const result = checkDesign(design)
  check(`will not save ${name}`, result.problem?.includes(about), JSON.stringify(result))
}
check('empty words and lists are the usual page', same(checkDesign({ welcome: ' ', links: [], captions: { point: '' }, hideBadge: false, contactTo: undefined }).design, {}))

const usual = pageContact({ title: 'Acme', design: {} })
check('contact: ours unless changed', usual.href.startsWith('mailto:') && usual.text === 'Want your website to work like this?' && usual.button === 'Contact us')
const theirs = pageContact({ title: 'Acme', design: { contactTo: { kind: 'call', value: '112' } } })
check('contact: the client’s when set', theirs.href === 'tel:112' && theirs.text === 'Get in touch with Acme')
check('contact: reworded', pageContact({ title: 'Acme', design: { contactText: 'Hi', contactButton: 'Go' } }).button === 'Go')
check('contact: hidden', pageContact({ title: 'Acme', design: { hideContact: true } }) === null)
check('contact: ours where there is no client', pageContact().href === usual.href)
check('only web pages open beside', same(opensBeside('tel:112'), {}) && opensBeside('https://a.example').rel === 'noopener noreferrer')

// ── The computer screen and its code ───────────────────────────────────────
const screen = {
  computerHeading: 'Scan to step inside',
  computerText: 'Use your phone camera.',
  hideVisit: true,
  visitText: 'See the shop',
  qrColour: 'brand',
  qrLogo: true,
  hideLink: true,
}
check('keeps the computer screen’s settings', same(readDesign(screen), screen), JSON.stringify(readDesign(screen)))
check('a code colour of its own', readDesign({ qrColour: '#14763F' }).qrColour === '#14763f' && checkDesign({ qrColour: '#14763F' }).design?.qrColour === '#14763f')
for (const [name, design, about] of [
  ['an unknown code colour', { qrColour: 'red' }, 'qrColour'],
  ['a code colour carrying code', { qrColour: '#123456"/><script>' }, 'qrColour'],
  ['a long heading', { computerHeading: 'x'.repeat(61) }, 'computerHeading'],
  ['a long instruction', { computerText: 'x'.repeat(161) }, 'computerText'],
  ['long words for the website button', { visitText: 'x'.repeat(25) }, 'visitText'],
]) {
  const result = checkDesign(design)
  check(`will not save ${name}`, result.problem?.includes(about) && same(readDesign(design), {}), JSON.stringify(result))
}

const LOGO = '/api/e/acme/logo?v=1'
check('the usual code is black, with no picture', same(qrLook({}, LOGO), {}))
check('the usual code is black for those with no design', qrDrawing('https://a.example', qrLook(undefined, undefined)).ink === '#000000')
check('the brand colour, said or usual', qrLook({ qrColour: 'brand', accent: '#14763f' }).colour === '#14763f' && qrLook({ qrColour: 'brand' }).colour === '#6d1fc4')
check('a logo only when asked for, and there', !qrLook({}, LOGO).logo && !qrLook({ qrLogo: true }).logo && qrLook({ qrLogo: true }, LOGO).logo === LOGO)
check('a strong colour is kept', qrDrawing('x', { colour: '#14763f' }).ink === '#14763f')
for (const colour of ['#ffd166', '#ffffff', '#9fd8ff', '#808080']) {
  const { ink } = qrDrawing('x', { colour })
  check(`${colour} is darkened for the code`, contrast(ink, '#ffffff') >= 4.5, ink)
}
/** The modules a drawing paints, as "x,y". */
const painted = ({ path }) => new Set([...path.matchAll(/M(d+) (d+)/g)].map(([, x, y]) => `${x},${y}`))
let wrong = []
// Every length a client's address can have.
for (let length = 2; length <= 40; length += 1) {
  const link = `https://ar.sdeview.workers.dev/e/${'a'.repeat(length)}`
  const drawing = qrDrawing(link, { logo: LOGO })
  const { size, logo } = drawing
  const from = logo.at - 1
  const to = logo.at + logo.side + 1
  const modules = size - 4 * 2
  const inside = [...painted(drawing)].some((at) => at.split(',').every((n) => n >= from && n < to))
  if (
    !Number.isInteger(logo.at) ||
    logo.at + logo.side / 2 !== size / 2 ||
    inside ||
    (to - from) / modules > 0.25 ||
    ((to - from) / modules) ** 2 > 0.07 ||
    size < qrDrawing(link).size
  ) wrong.push(length)
}
check('a logo sits in the middle, small, on clear white', wrong.length === 0, wrong.join())
const plain = qrSvgFile('https://a.example/e/x', 1024)
check('a plain file has no picture', !plain.includes('<image') && plain.includes('fill="#000000"'))
const styled = qrSvgFile('https://a.example/e/x', 1024, { colour: '#14763f', logo: 'data:image/png;base64,AAAA' })
check('a styled file holds its colour and logo', styled.includes('fill="#14763f"') && styled.includes('xlink:href="data:image/png;base64,AAAA"') && styled.includes('xmlns:xlink='))

// The screen itself, rendered without a browser.
const server = await createServer({ logLevel: 'error', server: { middlewareMode: true, ws: false, watch: null } })
const { ComputerScreen } = await server.ssrLoadModule('/src/components/UnsupportedBrowser.tsx')
globalThis.window = { location: { origin: 'https://ar.example', search: '' } }
const shownAs = (design, images = {}) =>
  renderToStaticMarkup(
    createElement(ComputerScreen, {
      experience: clientExperience('acme', readClientReply({ status: 'active', name: 'Acme', siteUrl: 'https://acme.example/', view: 'desktop', design, images })),
      websiteUrl: 'https://acme.example/',
    }),
  )
let html = shownAs({})
check('usual screen: its words, button and link', html.includes('Open it on your <em>Android phone</em>') && html.includes('Scan the code with your camera') && html.includes('>Visit website</a>') && html.includes('>https://ar.example/e/acme</figcaption>'))
check('usual screen: a black code, no picture', html.includes('fill="#000000"') && !html.includes('<image'))
html = shownAs({ ...screen, hideVisit: false, hideLink: false }, { logo: 'ab12' })
check('changed screen: its words and button', html.includes('>Scan to step inside</h1>') && html.includes('>Use your phone camera.</p>') && html.includes('>See the shop</a>') && !html.includes('Android phone</em>'))
check('changed screen: the brand colour and logo in the code', html.includes('fill="#6d1fc4"') && html.includes('<image href="/api/e/acme/logo?v=ab12"'))
html = shownAs(screen)
check('button and link can be hidden', !html.includes('See the shop') && !html.includes('<figcaption') && html.includes('QR code for https://ar.example/e/acme'))
check('no logo to put in: a plain middle', !html.includes('<image'))
delete globalThis.window
await server.close()

// ── Colours ────────────────────────────────────────────────────────────────
check('black on white stands out most', Math.round(contrast('#000000', '#ffffff')) === 21 && contrast('#777777', '#777777') === 1)
check('white words on violet, dark on yellow', textOn('#6d1fc4') === '#ffffff' && textOn('#ffd166') === '#15161a')
for (const colour of ['#15161a', '#6d1fc4', '#ffd166', '#ffffff', '#2457ff', '#808080']) {
  for (const page of ['#08090c', '#f7f6f2']) {
    check(`${colour} made readable on ${page}`, contrast(readableOn(colour, page), page) >= 4.5, readableOn(colour, page))
  }
}
check('a colour that already reads is kept', readableOn('#ffd166', '#08090c') === '#ffd166')

// ── Pictures ───────────────────────────────────────────────────────────────
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2])
const webp = Uint8Array.from([...Buffer.from('RIFF'), 4, 0, 0, 0, ...Buffer.from('WEBPVP8 ')])
check('tells pictures by their contents', imageType(png) === 'image/png' && imageType(jpeg) === 'image/jpeg' && imageType(webp) === 'image/webp')
check('knows no other kind', [Buffer.from('<svg xmlns="x"/>'), Buffer.from('GIF89a'), Buffer.from('RIFF0000WAVE'), new Uint8Array(0)].every((bytes) => imageType(bytes) === null))
const address = (bytes, type) => `data:${type};base64,${Buffer.from(bytes).toString('base64')}`

// ── Saving and serving ─────────────────────────────────────────────────────
const sqlite = new DatabaseSync(':memory:')
const folder = new URL('../migrations/', import.meta.url)
for (const file of readdirSync(folder).sort()) sqlite.exec(readFileSync(new URL(file, folder), 'utf8'))
sqlite.exec('PRAGMA foreign_keys = ON')
sqlite.prepare("INSERT INTO clients (code, name, website_url) VALUES ('acme', 'Acme', 'https://acme.example/')").run()
const asStored = (row) => row && Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value instanceof Uint8Array ? Array.from(value) : value]))
const PASSWORD = crypto.randomUUID()
const env = {
  ADMIN_PASSWORD: PASSWORD,
  DB: {
    prepare: (sql) => ({
      bind: (...values) => ({
        // The real database hands bytes back as a list of numbers.
        first: async () => asStored(sqlite.prepare(sql).get(...values)) ?? null,
        all: async () => ({ results: sqlite.prepare(sql).all(...values).map(asStored) }),
        run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...values).changes) } }),
        now: () => sqlite.prepare(sql).run(...values),
      }),
    }),
    batch: async (statements) => {
      sqlite.exec('BEGIN')
      try {
        statements.forEach((statement) => statement.now())
        sqlite.exec('COMMIT')
      } catch (error) {
        sqlite.exec('ROLLBACK')
        throw error
      }
    },
  },
  ASSETS: { fetch: async () => new Response('the app') },
}
const APP = 'https://app.example'
const call = (method, path, { body, cookie, origin = APP } = {}) => {
  const headers = {}
  if (cookie) headers.Cookie = cookie
  if (body !== undefined) Object.assign(headers, { Origin: origin, 'Content-Type': 'application/json' })
  return worker.fetch(new Request(`${APP}${path}`, { method, headers, body: body && JSON.stringify(body) }), env)
}
const signedIn = await call('POST', '/admin/api/sign-in', { body: { password: PASSWORD } })
const cookie = signedIn.headers.get('set-cookie').split(';')[0]
const save = async (body, options = {}) => {
  const response = await call('PUT', '/admin/api/clients/acme/design', { body, cookie, ...options })
  return { status: response.status, ...(await response.json()) }
}
const visit = async () => (await call('GET', '/api/e/acme')).json()
const stored = () => sqlite.prepare('SELECT kind FROM client_images ORDER BY kind').all().map((row) => row.kind).join()

let reply = await visit()
check('a new client has the usual look', same(reply.design, {}) && same(reply.images, {}))
let answer = await save({ design: { accent: '#2457ff', theme: 'light' }, images: { logo: address(png, 'image/png'), picture: address(webp, 'image/webp') } })
check('saves a design with its pictures', answer.status === 200 && answer.client.design.accent === '#2457ff' && !!answer.client.images.logo && !!answer.client.images.picture, JSON.stringify(answer))
reply = await visit()
check('visitors get it', reply.design.theme === 'light' && same(reply.images, answer.client.images))
const first = reply.images.logo
let picture = await call('GET', `/api/e/acme/logo?v=${first}`)
check('serves the logo, byte for byte', picture.status === 200 && picture.headers.get('content-type') === 'image/png' && same([...new Uint8Array(await picture.arrayBuffer())], [...png]))
check('a named version is kept by browsers', picture.headers.get('cache-control').includes('immutable') && picture.headers.get('x-content-type-options') === 'nosniff')
check('another version is asked for again', (await call('GET', '/api/e/acme/logo?v=0')).headers.get('cache-control') === 'no-cache')
for (const path of ['/api/e/nobody/logo', '/api/e/acme/secret', '/api/e/ACME/logo', '/api/e/acme/logo/x']) {
  check(`no picture at ${path}`, (await call('GET', path)).status === 404)
}
check('pictures cannot be written there', (await call('POST', '/api/e/acme/logo', { body: {} })).status === 405)

const spoken = await save({ design: words })
check('saves words and buttons', spoken.status === 200 && same((await visit()).design, words), JSON.stringify(spoken))
const unusable = await save({ design: { links: [{ kind: 'website', value: 'javascript:alert(1)' }] } })
check('the server refuses an unusable button', unusable.status === 400 && unusable.problems.design.startsWith('Extra button 1') && same((await visit()).design, words))

answer = await save({ design: { theme: 'dark' } })
check('pictures not mentioned stay', answer.client.images.logo === first && stored() === 'logo,picture' && answer.client.design.accent === undefined)
answer = await save({ design: {}, images: { logo: address(jpeg, 'image/jpeg') } })
check('a new picture has a new version', answer.client.images.logo !== first)
answer = await save({ design: {}, images: { picture: null } })
check('removes a picture', answer.client.images.picture === undefined && stored() === 'logo' && (await call('GET', '/api/e/acme/picture')).status === 404)

const before = JSON.stringify(await visit())
for (const [name, body] of [
  ['an SVG', { design: {}, images: { logo: address(Buffer.from('<svg/>'), 'image/svg+xml') } }],
  ['a page posing as a picture', { design: {}, images: { logo: address(Buffer.from('<html>'), 'image/png') } }],
  ['a picture under the wrong kind', { design: {}, images: { logo: address(png, 'image/jpeg') } }],
  ['a web address for a picture', { design: {}, images: { logo: 'https://evil.example/x.png' } }],
  ['a logo too large', { design: {}, images: { logo: address(Buffer.concat([png, Buffer.alloc(IMAGE_LIMITS.logo.bytes)]), 'image/png') } }],
  ['a good design with a bad picture', { design: { theme: 'light' }, images: { logo: null, picture: 'data:nonsense' } }],
  ['a bad design', { design: { accent: 'red' }, images: { logo: null } }],
  ['no design', { images: { logo: null } }],
]) {
  const refused = await save(body)
  check(`refuses ${name}, changing nothing`, refused.status === 400 && JSON.stringify(await visit()) === before, JSON.stringify(refused))
}
const log = console.error
console.error = () => {}
check('refuses a body far too large', (await save({ design: {}, extra: 'x'.repeat(1_100_000) })).status === 400)
check('not signed in: may not design', (await save({ design: {} }, { cookie: null })).status === 401)
check('another website cannot design', (await save({ design: {} }, { origin: 'https://evil.example' })).status === 400)
check('no such client', (await call('PUT', '/admin/api/clients/nobody/design', { body: { design: {} }, cookie })).status === 404)
check('designs are only replaced whole', (await call('PATCH', '/admin/api/clients/acme/design', { body: {}, cookie })).status === 404)
console.error = log
sqlite.prepare("UPDATE clients SET design = 'broken' WHERE code = 'acme'").run()
check('a broken stored design shows the usual look', same((await visit()).design, {}))
const list = await (await call('GET', '/admin/api/clients', { cookie })).json()
check('the panel lists designs and pictures', same(list.clients[0].design, {}) && !!list.clients[0].images.logo)
sqlite.prepare("UPDATE clients SET status = 'paused', design = '{\"tagline\":\"secret\"}' WHERE code = 'acme'").run()
check('a paused link gives no design', !JSON.stringify(await visit()).includes('secret'))

// ── What the pages are given ───────────────────────────────────────────────
const presented = (design, images = {}) =>
  clientExperience('acme', readClientReply({ status: 'active', name: 'Acme', siteUrl: 'https://acme.example/', view: 'desktop', design, images }))
let page = presented({})
check('no design: the name and the address', page.title === 'Acme' && page.tagline === 'acme.example' && !page.logo && !page.picture && !page.ours)
page = presented({ displayName: 'Acme & Co', tagline: 'Since 1990' }, { logo: 'ab12', picture: 'cd34' })
check('a design: its words and pictures', page.title === 'Acme & Co' && page.tagline === 'Since 1990' && page.logo === '/api/e/acme/logo?v=ab12' && page.picture === '/api/e/acme/picture?v=cd34')
check('the line can be hidden', presented({ hideTagline: true, tagline: 'x' }).tagline === '')
check('a strange version is ignored', !presented({}, { logo: '"><x', picture: 7 }).logo)

console.log(`${passed}/${passed + failed} passed`)
process.exit(failed ? 1 : 0)
