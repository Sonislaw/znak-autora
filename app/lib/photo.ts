import { checkDimensions, fitted, PhotoError, readPhoto } from './photo-source'
import type { Dimensions } from './photo-source'

export const corners = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'] as const
export const sizes = ['small', 'medium', 'large'] as const
export type Corner = typeof corners[number]
export type MarkSize = typeof sizes[number]
export type PhotoFormat = 'png' | 'jpg'

export interface PhotoSettings {
  corner: Corner
  size: MarkSize
  format: PhotoFormat
}

const previewLimit = 1200
type Source = Awaited<ReturnType<typeof readPhoto>>

interface Frame extends Dimensions {
  image: ImageBitmap | HTMLCanvasElement | HTMLImageElement
  oriented?: boolean
  close: () => void
}

export interface Photo extends Dimensions {
  source: Source
  preview: Frame
  close: () => void
}

function bitmapFrame(bitmap: ImageBitmap, size: Dimensions): Frame {
  return { ...size, image: bitmap, close: () => bitmap.close() }
}

async function decodeHeif(blob: Blob, limit?: number): Promise<Frame> {
  const worker = new Worker(new URL('./heif.worker.ts', import.meta.url), { type: 'module' })
  try {
    return await new Promise<Frame>((resolve, reject) => {
      worker.onmessage = ({ data }) => {
        if (data.issue) reject(new PhotoError(data.issue))
        else resolve(bitmapFrame(data.bitmap, { width: data.width, height: data.height }))
      }
      worker.onerror = worker.onmessageerror = () => reject(new PhotoError('decode'))
      worker.postMessage({ blob, limit })
    })
  } finally {
    worker.terminate()
  }
}

// Some mobile browsers can open a photo via an image element even when
// createImageBitmap rejects it. Only keep the small canvas for a preview.
async function imageFrame(blob: Blob, limit?: number): Promise<Frame> {
  const url = URL.createObjectURL(blob)
  const image = new Image()
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new PhotoError('decode'))
      image.src = url
    })
    const width = image.naturalWidth, height = image.naturalHeight
    checkDimensions(width, height)
    const size = fitted({ width, height }, limit)
    if (size.width === width && size.height === height) {
      return { width, height, image, close: () => image.removeAttribute('src') }
    }
    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new PhotoError('tooLarge')
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    image.removeAttribute('src')
    return { width, height, image: canvas, close: () => { canvas.width = canvas.height = 0 } }
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function decodeFrame(source: Source, limit?: number): Promise<Frame> {
  if (!('width' in source)) {
    try {
      return await decodeHeif(source.blob, limit)
    } catch (error) {
      if (error instanceof PhotoError && error.issue === 'tooLarge') throw error
      // Safari can decode HEIC natively, including its orientation.
      return { ...await imageFrame(source.blob, limit), oriented: true }
    }
  }
  const size = fitted(source, limit)
  try {
    const bitmap = await createImageBitmap(source.blob, limit ? {
      resizeWidth: size.width, resizeHeight: size.height, resizeQuality: 'high',
    } : {})
    return bitmapFrame(bitmap, { width: source.width, height: source.height })
  } catch {
    return imageFrame(source.blob, limit)
  }
}

export async function decodePhoto(file: File): Promise<Photo> {
  const source = await readPhoto(file)
  const preview = await decodeFrame(source, previewLimit)
  const swapped = !preview.oriented && source.rotation >= 5
  return {
    source, preview, close: preview.close,
    width: swapped ? preview.height : preview.width,
    height: swapped ? preview.width : preview.height,
  }
}

export async function decodeMark(blob: Blob) {
  const src = URL.createObjectURL(blob)
  try {
    const image = new Image()
    image.src = src
    await image.decode()
    return image
  } finally {
    URL.revokeObjectURL(src)
  }
}

// These full SVG widths were tested with both PNG and JPEG at the reference size.
// Scale in quarter steps to avoid unreliable subpixel alignments of small QR modules.
const markWidths = { small: 84, medium: 100, large: 120 }
const referenceWidth = 1200

export function markLayout(photo: Dimensions, options: PhotoSettings) {
  const { width, height } = photo
  const gap = Math.max(4, Math.round(Math.min(width, height) * .025))
  const scale = Math.max(1, Math.round(4 * Math.min(width, height * 1.6) / referenceWidth) / 4)
  const ratio = 1074 / 888
  const room = Math.min(width - 2 * gap, (height - 2 * gap) / ratio)
  // Very small photos may only fit a smaller preset. Never crop the quiet zone.
  const side = sizes.map(size => markWidths[size] * scale)
    .findLast(value => value <= room && value <= markWidths[options.size] * scale)
  if (!side) return null
  const markHeight = Math.round(side * ratio)
  return {
    x: options.corner.endsWith('Left') ? gap : width - gap - side,
    y: options.corner.startsWith('top') ? gap : height - gap - markHeight,
    side, markHeight,
  }
}

function draw(canvas: HTMLCanvasElement, photo: Photo, frame: Frame, mark: HTMLImageElement | undefined,
  options: PhotoSettings, preview: boolean) {
  const size = fitted(photo, preview ? previewLimit : undefined)
  canvas.width = size.width
  canvas.height = size.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new PhotoError('tooLarge')
  ctx.scale(canvas.width / photo.width, canvas.height / photo.height)
  if (options.format === 'jpg') {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, photo.width, photo.height)
  }

  // Orient the photograph first. The mark always uses upright coordinates.
  ctx.imageSmoothingQuality = 'high'
  ctx.save()
  const { width, height } = frame
  switch (frame.oriented ? 1 : photo.source.rotation) {
    case 2: ctx.transform(-1, 0, 0, 1, width, 0); break
    case 3: ctx.transform(-1, 0, 0, -1, width, height); break
    case 4: ctx.transform(1, 0, 0, -1, 0, height); break
    case 5: ctx.transform(0, 1, 1, 0, 0, 0); break
    case 6: ctx.transform(0, 1, -1, 0, height, 0); break
    case 7: ctx.transform(0, -1, -1, 0, height, width); break
    case 8: ctx.transform(0, -1, 1, 0, 0, width); break
  }
  ctx.drawImage(frame.image, 0, 0, width, height)
  ctx.restore()
  const layout = mark && markLayout(photo, options)
  if (layout && mark) ctx.drawImage(mark, layout.x, layout.y, layout.side, layout.markHeight)
  else if (!preview) throw new Error('Missing mark or insufficient space')
}

export function paintPhoto(canvas: HTMLCanvasElement, photo: Photo, mark: HTMLImageElement | undefined,
  options: PhotoSettings) {
  draw(canvas, photo, photo.preview, mark, options, true)
}

export async function exportPhoto(photo: Photo, mark: HTMLImageElement, options: PhotoSettings) {
  const canvas = document.createElement('canvas')
  try {
    const frame = await decodeFrame(photo.source)
    try {
      draw(canvas, photo, frame, mark, options, false)
    } finally {
      frame.close()
    }
    const type = options.format === 'jpg' ? 'image/jpeg' : 'image/png'
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, .90))
    if (!blob || blob.type !== type) throw new Error('Image export unavailable')
    return blob
  } finally {
    canvas.width = canvas.height = 0
  }
}
