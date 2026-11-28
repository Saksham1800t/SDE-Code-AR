/**
 * Draws the sample websites shown in the front page's 3D window: one kind of page for
 * each kind of business.
 */
import type { Sample, SamplePage } from './content'

/** The picture's size: twice the size it is usually seen. */
export const PICTURE = { width: 1440, height: 900 }
const BAR_HEIGHT = 96
const INK = '#15161a'
const SOFT = '#6c6c78'

/** A side view of a shoe, 38 units wide, standing on its sole. */
const SHOE = 'M0 0C0-9 5-13 10-12L19-5C27-2 36-2 38 4V8H0Z'

type Pen = CanvasRenderingContext2D

function text(
  g: Pen,
  words: string,
  x: number,
  y: number,
  size: number,
  color: string,
  weight = 400,
  align: CanvasTextAlign = 'left',
) {
  g.font = `${weight} ${size}px system-ui, 'Segoe UI', Roboto, sans-serif`
  g.fillStyle = color
  g.textAlign = align
  g.fillText(words, x, y)
}

function box(g: Pen, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) {
  g.fillStyle = fill
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fill()
}

function oval(g: Pen, x: number, y: number, rx: number, ry: number, fill: string) {
  g.fillStyle = fill
  g.beginPath()
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  g.fill()
}

function ring(g: Pen, x: number, y: number, r: number, color: string, width: number) {
  g.strokeStyle = color
  g.lineWidth = width
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.stroke()
}

function line(g: Pen, path: string, color: string, width: number) {
  g.strokeStyle = color
  g.lineWidth = width
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.stroke(new Path2D(path))
}

function blend(g: Pen, x: number, y: number, w: number, h: number, from: string, to: string) {
  const fill = g.createLinearGradient(x, y, x + w, y + h)
  fill.addColorStop(0, from)
  fill.addColorStop(1, to)
  return fill
}

/** A button: a pill with its words in the middle. */
function pill(g: Pen, words: string, x: number, y: number, w: number, fill: string, color: string) {
  box(g, x, y, w, 76, 38, fill)
  text(g, words, x + w / 2, y + 39, 30, color, 700, 'center')
}

function shoe(g: Pen, x: number, y: number, size: number, color: string, sole: string) {
  g.save()
  g.translate(x, y)
  g.scale(size, size)
  g.fillStyle = color
  g.fill(new Path2D(SHOE))
  box(g, 0, 6.5, 38, 4, 2, sole)
  line(g, 'M13-8.5L10-5M16-6L13-2.5', sole, 1.2)
  g.restore()
}

type Draw<Kind extends SamplePage['kind']> = (
  g: Pen,
  page: Extract<SamplePage, { kind: Kind }>,
) => void

/** A café: today's menu, beside a cup of coffee. */
const menu: Draw<'menu'> = (g, page) => {
  const brown = '#5b3420'
  text(g, page.title, 64, 236, 72, brown, 800)
  text(g, page.note, 64, 300, 30, SOFT)
  page.items.forEach(([name, detail, price], i) => {
    const y = 380 + i * 104
    text(g, name, 64, y, 40, INK, 700)
    const end = 64 + g.measureText(name).width
    text(g, detail, 64, y + 40, 26, SOFT)
    g.setLineDash([3, 12])
    line(g, `M${end + 24} ${y + 6}H720`, '#cbb8a4', 4)
    g.setLineDash([])
    text(g, price, 830, y, 40, brown, 700, 'right')
  })

  box(g, 900, 180, 476, 672, 32, '#f0d9bb')
  oval(g, 1128, 620, 190, 40, '#fff')
  ring(g, 1262, 506, 52, '#fff', 30)
  g.fillStyle = '#fff'
  g.fill(new Path2D('M1000 430H1256V496C1256 580 1198 622 1128 622S1000 580 1000 496Z'))
  oval(g, 1128, 430, 128, 30, '#fff')
  oval(g, 1128, 432, 108, 22, '#6b4128')
  for (const x of [1076, 1128, 1180]) {
    line(g, `M${x} 390C${x - 34} 346 ${x + 34} 318 ${x} 262`, '#fff', 12)
  }
  pill(g, page.action, 958, 728, 360, brown, '#fff')
}

/** A shoe shop: an offer, then goods with their prices. */
const shop: Draw<'shop'> = (g, page) => {
  box(g, 48, 188, 1344, 360, 28, blend(g, 48, 188, 1344, 360, '#1a2f9e', '#2f7bff'))
  text(g, page.title, 104, 290, 84, '#fff', 800)
  text(g, page.note, 104, 368, 32, '#dbe6ff')
  pill(g, page.action, 104, 430, 280, '#fff', INK)
  oval(g, 1080, 492, 250, 22, 'rgba(0,0,0,0.22)')
  g.save()
  g.translate(1080, 360)
  g.rotate(-0.16)
  shoe(g, -228, 10, 12, '#ff8a3d', '#fff')
  g.restore()

  page.products.forEach(([name, price, color], i) => {
    const x = 48 + i * 456
    box(g, x, 578, 432, 278, 24, '#f2f2f6')
    oval(g, x + 216, 716, 120, 10, 'rgba(0,0,0,0.12)')
    shoe(g, x + 102, 670, 6, color, '#2a2d38')
    text(g, name, x + 30, 772, 34, INK, 700)
    text(g, price, x + 30, 818, 30, SOFT, 600)
    oval(g, x + 376, 796, 30, 30, INK)
    line(g, `M${x + 362} 796H${x + 390}M${x + 376} 782V810`, '#fff', 5)
  })
}

/** A designer: pieces of work, each with its own artwork. */
const work: Draw<'work'> = (g, page) => {
  text(g, page.title, 64, 228, 70, INK, 800)
  text(g, page.note, 64, 292, 30, SOFT)
  const art: ((x: number, y: number) => void)[] = [
    (x, y) => {
      oval(g, x + 290, y + 100, 74, 74, '#f6c453')
      oval(g, x + 226, y + 130, 54, 54, 'rgba(255,255,255,0.7)')
    },
    (x, y) => {
      for (let i = 0; i < 5; i += 1) {
        line(g, `M${x + 150 + i * 52} ${y + 190}L${x + 230 + i * 52} ${y + 40}`, '#fff', 22)
      }
    },
    (x, y) => {
      g.fillStyle = '#fff'
      g.fill(new Path2D(`M${x + 210} ${y + 40}L${x + 330} ${y + 188}H${x + 90}Z`))
      oval(g, x + 316, y + 66, 28, 28, '#ffd166')
    },
    (x, y) => [78, 52, 26].forEach((r) => ring(g, x + 296, y + 92, r, '#fff', 13)),
    (x, y) => {
      for (let i = 0; i < 3; i += 1) {
        box(g, x + 130 + i * 76, y + 40 + i * 32, 96, 96, 18, `rgba(255,255,255,${0.35 + i * 0.28})`)
      }
    },
    (x, y) => {
      for (let i = 0; i < 3; i += 1) {
        const top = y + 64 + i * 50
        line(g, `M${x + 50} ${top}q50-44 100 0t100 0t100 0`, '#fff', 14)
      }
    },
  ]
  page.pieces.forEach(([name, from, to], i) => {
    const x = 64 + (i % 3) * 446
    const y = 336 + Math.floor(i / 3) * 264
    box(g, x, y, 420, 244, 24, blend(g, x, y, 420, 244, from, to))
    g.save()
    g.beginPath()
    g.roundRect(x, y, 420, 244, 24)
    g.clip()
    art[i % art.length](x, y)
    g.restore()
    text(g, name, x + 28, y + 208, 32, '#fff', 800)
  })
}

/** A product: a setup guide that shows how far the buyer has got. */
const guide: Draw<'guide'> = (g, page) => {
  const violet = '#4b37b0'
  box(g, 48, 180, 520, 672, 32, blend(g, 48, 180, 520, 672, '#3a2b8f', '#8b72f0'))
  oval(g, 308, 760, 170, 24, 'rgba(0,0,0,0.25)')
  box(g, 168, 300, 280, 450, 70, INK)
  ring(g, 308, 590, 92, '#fff', 16)
  oval(g, 308, 590, 34, 34, '#fff')
  ring(g, 308, 396, 36, '#fff', 10)
  for (const r of [58, 92]) {
    line(g, `M${308 - r} ${262}Q308 ${262 - r} ${308 + r} 262`, 'rgba(255,255,255,0.75)', 10)
  }

  text(g, page.title, 624, 232, 66, INK, 800)
  box(g, 624, 292, 752, 16, 8, '#e2ddf6')
  box(g, 624, 292, (752 * page.done) / page.steps.length, 16, 8, violet)
  page.steps.forEach(([name, detail], i) => {
    const y = 340 + i * 132
    const current = i === page.done
    box(g, 624, y, 752, 114, 24, current ? '#eeeaff' : '#f6f5fa')
    if (i < page.done) {
      oval(g, 686, y + 57, 30, 30, violet)
      line(g, `M672 ${y + 58}l10 11l20-22`, '#fff', 7)
    } else {
      ring(g, 686, y + 57, 27, violet, 6)
      text(g, String(i + 1), 686, y + 59, 30, violet, 800, 'center')
    }
    text(g, name, 744, y + 40, 36, INK, 700)
    text(g, detail, 744, y + 82, 28, SOFT)
  })
  pill(g, page.action, 624, 756, 300, violet, '#fff')
}

function drawPage(g: Pen, page: SamplePage) {
  switch (page.kind) {
    case 'menu':
      return menu(g, page)
    case 'shop':
      return shop(g, page)
    case 'work':
      return work(g, page)
    case 'guide':
      return guide(g, page)
  }
}

export function drawSite(canvas: HTMLCanvasElement, site: Sample) {
  const g = canvas.getContext('2d')!
  const { width: W, height: H } = canvas
  g.clearRect(0, 0, W, H)
  g.textBaseline = 'middle'
  box(g, 0, 0, W, H, 44, site.paper)

  // The browser's bar.
  g.save()
  g.beginPath()
  g.roundRect(0, 0, W, H, 44)
  g.clip()
  g.fillStyle = '#fff'
  g.fillRect(0, 0, W, BAR_HEIGHT)
  g.fillStyle = '#e6e6ec'
  g.fillRect(0, BAR_HEIGHT, W, 2)
  g.restore()
  for (let i = 0; i < 3; i += 1) oval(g, 46 + i * 34, 48, 11, 11, '#d4d4dc')
  box(g, 160, 24, 560, 48, 24, '#f1f1f5')
  text(g, site.address, 188, 49, 26, SOFT)

  // The website's name and menu.
  text(g, site.brand, 64, 144, 38, site.ink, 800)
  // Placed from the right edge, each by its own width.
  let right = W - 64
  for (const word of [...site.links].reverse()) {
    text(g, word, right, 144, 28, '#55575f', 600, 'right')
    right -= g.measureText(word).width + 52
  }

  g.save()
  drawPage(g, site.page)
  g.restore()
}
