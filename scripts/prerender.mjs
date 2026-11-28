// After `vite build`: writes the front page's text into dist/index.html, so that search
// engines and slow phones can read it before the app's scripts have run.
import { readFileSync, writeFileSync } from 'node:fs'
import { build } from 'vite'

const root = new URL('../', import.meta.url)
const folder = 'node_modules/.cache/front-page'

await build({
  logLevel: 'warn',
  build: { ssr: 'src/home/prerender.tsx', outDir: folder, emptyOutDir: true, copyPublicDir: false },
})
const { render } = await import(new URL(`${folder}/prerender.js`, root).href)
const { html, data } = render()

const file = new URL('dist/index.html', root)
let page = readFileSync(file, 'utf8')
function put(place, text) {
  if (!page.includes(place)) throw new Error(`dist/index.html has no ${place}`)
  page = page.replace(place, () => text)
}
put('<div id="root"></div>', `<div id="root">${html}</div>`)
const json = JSON.stringify(data).replace(/</g, '\\u003c')
put('</head>', `<script type="application/ld+json">${json}</script>\n  </head>`)
writeFileSync(file, page)
console.log(`front page written into dist/index.html (${Math.round(html.length / 1024)} kB)`)
