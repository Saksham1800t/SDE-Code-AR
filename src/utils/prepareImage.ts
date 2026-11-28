import { IMAGE_LIMITS, IMAGE_TYPES, type ImageKind } from '../shared/design'

const QUALITIES = [0.9, 0.8, 0.7, 0.6]

const asBlob = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality))

const asDataAddress = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })

/**
 * Makes a chosen picture small enough to be stored, as a `data:` address. Redrawing it
 * also leaves behind anything the file carried besides the picture, such as where a
 * photo was taken. Throws an `Error` whose message can be shown.
 */
export async function prepareImage(file: File, kind: ImageKind): Promise<string> {
  const unusable = () => new Error('Choose a PNG, JPEG or WebP picture')
  if (!IMAGE_TYPES.some((type) => type === file.type)) throw unusable()
  const picture = await createImageBitmap(file).catch(() => {
    throw unusable()
  })
  const { side, bytes } = IMAGE_LIMITS[kind]
  const canvas = document.createElement('canvas')
  const first = Math.min(1, side / Math.max(picture.width, picture.height))
  try {
    for (let scale = first; scale > first / 8; scale *= 0.8) {
      canvas.width = Math.max(1, Math.round(picture.width * scale))
      canvas.height = Math.max(1, Math.round(picture.height * scale))
      canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height)
      for (const quality of QUALITIES) {
        const blob = await asBlob(canvas, quality)
        if (blob && blob.size <= bytes) return await asDataAddress(blob)
      }
    }
  } finally {
    picture.close()
  }
  throw new Error('This picture could not be made small enough')
}
