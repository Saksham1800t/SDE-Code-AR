/**
 * Draws the picture shown when a client's link is shared: their logo and name beside a
 * drawing of a website floating in the room. Drawn in the administrator's browser and
 * stored, since the server cannot draw.
 */
import { fontStack, type ClientLook } from '../components/pageLook'
import { DEFAULT_ACCENT } from '../config/constants'
import { IMAGE_LIMITS } from '../shared/design'
import { SHARE_PICTURE } from '../shared/share'
import { DARK_TEXT, LIGHT_TEXT, mix, textOn } from './colour'

const ACTION = 'Open it in AR'
const LEFT = 76
const NAME_WIDTH = 570
/** The name's size: as large as fits on two lines, between these. */
const LARGEST = 88
const SMALLEST = 52

async function loadPicture(address: string): Promise<HTMLImageElement | null> {
  const picture = new Image()
  picture.src = address
  try {
    await picture.decode()
    return picture
  } catch {
    return null // the initial stands in
  }
}

/** The words in lines no wider than `width`; a word too long for one is cut up. */
function wrap(context: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    const longer = line ? `${line} ${word}` : word
    if (context.measureText(longer).width <= width) {
      line = longer
      continue
    }
    if (line) lines.push(line)
    line = ''
    for (const letter of word) {
      if (context.measureText(line + letter).width > width) {
        lines.push(line)
        line = ''
      }
      line += letter
    }
  }
  return [...lines, line]
}

function box(
  context: CanvasRenderingContext2D,
  [x, y, width, height]: number[],
  radius: number,
  colour: string,
) {
  context.beginPath()
  context.roundRect(x, y, width, height, radius)
  context.fillStyle = colour
  context.fill()
}

/** The website floating over its shadow, on a grid 200 wide and 150 high. */
function floatingWebsite(context: CanvasRenderingContext2D, accent: string) {
  context.beginPath()
  context.ellipse(100, 136, 70, 9, 0, 0, Math.PI * 2)
  context.fillStyle = 'rgb(0 0 0 / 13%)'
  context.fill()
  box(context, [18, 12, 164, 104], 10, LIGHT_TEXT)
  context.lineWidth = 2
  context.strokeStyle = DARK_TEXT
  context.stroke()
  box(context, [30, 24, 60, 7], 3.5, DARK_TEXT)
  box(context, [30, 42, 96, 11], 3, accent)
  box(context, [30, 58, 74, 11], 3, accent)
  box(context, [30, 80, 48, 17], 5, DARK_TEXT)
  box(context, [136, 40, 34, 58], 6, mix(accent, LIGHT_TEXT, 0.78))
  box(context, [72, 124, 56, 6], 3, DARK_TEXT)
}

/** The picture as a JPEG `data:` address. */
export async function drawShareCard({ title, logo, design }: ClientLook): Promise<string> {
  const accent = design?.accent ?? DEFAULT_ACCENT
  const font = fontStack(design?.font)
  const picture = logo ? await loadPicture(logo) : null
  const canvas = document.createElement('canvas')
  canvas.width = SHARE_PICTURE.width
  canvas.height = SHARE_PICTURE.height
  const context = canvas.getContext('2d')!
  context.fillStyle = mix('#ffffff', accent, 0.07)
  context.fillRect(0, 0, canvas.width, canvas.height)

  context.save()
  context.translate(680, 142)
  context.scale(2.35, 2.35)
  floatingWebsite(context, accent)
  context.restore()

  let size = LARGEST
  let lines: string[]
  for (;;) {
    context.font = `800 ${size}px ${font}`
    lines = wrap(context, title, NAME_WIDTH)
    if (lines.length <= 2 || size <= SMALLEST) break
    size -= 4
  }
  if (lines.length > 3) lines = [...lines.slice(0, 2), `${lines[2].slice(0, -1)}…`]

  // The logo, the name and the pill, together in the middle of the height.
  const LOGO = 144
  const lineHeight = size * 1.12
  const PILL = 80
  const GAP = 34
  let top = (canvas.height - (LOGO + GAP + lines.length * lineHeight + GAP + PILL)) / 2

  context.save()
  context.beginPath()
  context.roundRect(LEFT, top, LOGO, LOGO, LOGO * 0.22)
  context.clip()
  if (picture) {
    const fit = LOGO / Math.max(picture.naturalWidth, picture.naturalHeight)
    const width = picture.naturalWidth * fit
    const height = picture.naturalHeight * fit
    context.drawImage(picture, LEFT + (LOGO - width) / 2, top + (LOGO - height) / 2, width, height)
  } else {
    context.fillStyle = accent
    context.fill()
    context.fillStyle = textOn(accent)
    context.font = `800 ${LOGO / 2}px ${font}`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText([...title.trim()][0]?.toUpperCase() ?? '', LEFT + LOGO / 2, top + LOGO / 2)
  }
  context.restore()
  top += LOGO + GAP

  context.fillStyle = DARK_TEXT
  context.font = `800 ${size}px ${font}`
  context.textBaseline = 'middle'
  for (const line of lines) {
    context.fillText(line, LEFT, top + lineHeight / 2)
    top += lineHeight
  }
  top += GAP

  context.font = `800 40px ${font}`
  const pill = context.measureText(ACTION).width + 96
  box(context, [LEFT, top, pill, PILL], PILL / 2, DARK_TEXT)
  context.fillStyle = LIGHT_TEXT
  context.fillText(ACTION, LEFT + 48, top + PILL / 2 + 2)

  for (const quality of [0.9, 0.75, 0.6]) {
    const address = canvas.toDataURL('image/jpeg', quality)
    // Four characters carry three bytes.
    if ((address.length * 3) / 4 <= IMAGE_LIMITS.share.bytes) return address
  }
  throw new Error('The link picture could not be made small enough')
}
