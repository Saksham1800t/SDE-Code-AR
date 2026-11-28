// Test harness only: a second website on another origin (port 5198). "/" may be
// embedded, "/refused" forbids it, as many big sites do.
import { createServer } from 'node:http'

const rows = Array.from({ length: 40 }, (_, i) => `<p>Row ${i + 1}</p>`).join('')
const page = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<style>body{font:16px sans-serif;margin:0;padding:12px;background:#fff7ed}button{width:100%;height:80px;font-size:18px}</style>
<h2>Other website</h2><button id="b">Tap me</button>
<p><a href="/second">Go to page two</a></p>
<script>
  let n = 0
  const tell = (what) => parent.postMessage({ test: what }, '*')
  b.onclick = () => { b.textContent = 'Tapped ' + ++n; tell('tapped ' + n) }
  addEventListener('scroll', () => tell('scrolled ' + Math.round(scrollY)))
  let escaped = 'blocked'
  try { top.location.href = 'https://example.invalid/' ; escaped = 'attempted' } catch { escaped = 'blocked' }
  tell('loaded; top navigation ' + escaped)
</script>${rows}`

// A website that includes the app's hand control script. It reports what happens to it.
const script = (appOrigin) =>
  `<script src="http://localhost:5173/ar-bridge.js" data-app-origin="${appOrigin}"></script>`
const bridged = (appOrigin) => `<!doctype html><meta charset="utf-8">
<style>body{margin:0;font:20px sans-serif;background:#fff}
button,a.big{position:absolute;display:block;width:30%;height:14vh;font-size:22px;left:5%;top:8vh}
#box{position:absolute;left:5%;top:34vh;width:40%;height:34vh;overflow:auto;border:2px solid}</style>
<button id="one">One</button><button id="two" style="left:60%">Two</button>
<div id="box">${rows}</div>
<a class="big" id="next" target="_blank" href="/bridge2" style="left:60%;top:45vh;background:#ddd">Next</a>
<div style="height:300vh"></div>
<script>
  const tell = (what) => parent.postMessage({ test: what }, '*')
  for (const button of [one, two]) button.onclick = () => tell('click ' + button.id)
  one.onmouseover = () => tell('over one')
  box.onscroll = () => tell('box ' + Math.round(box.scrollTop))
  onscroll = () => tell('page ' + Math.round(scrollY))
  const at = (el) => { const r = el.getBoundingClientRect()
    return [(r.x + r.width / 2) / innerWidth, (r.y + r.height / 2) / innerHeight] }
  const layout = () => parent.postMessage({ layout: { one: at(one), two: at(two), box: at(box),
    next: at(next), blank: [0.5, 0.85] } }, '*')
  addEventListener('load', layout); addEventListener('resize', layout)
</script>${script(appOrigin)}`

createServer((request, response) => {
  const headers = { 'Content-Type': 'text/html; charset=utf-8' }
  if (request.url.startsWith('/refused')) headers['X-Frame-Options'] = 'DENY'
  response.writeHead(200, headers)
  const routes = {
    '/second': '<h2>Page two</h2>',
    '/bridge': bridged('http://localhost:5173'),
    '/bridge-other-app': bridged('https://not-this-app.example'),
    // The script loaded from the app without naming it: it obeys where it came from.
    '/bridge-hosted': bridged('').replace(' data-app-origin=""', ''),
    '/bridge2': `<h2>Page two</h2><script>parent.postMessage({ test: 'on page two' }, '*')</script>${script('http://localhost:5173')}`,
  }
  response.end(routes[request.url.split('?')[0]] ?? page)
}).listen(5198, '127.0.0.1', () => console.log('other site on http://127.0.0.1:5198/'))
