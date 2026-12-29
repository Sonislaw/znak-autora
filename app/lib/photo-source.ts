export interface Dimensions { width: number, height: number }
export type PhotoIssue = 'unsupported' | 'tooLarge' | 'unreadable' | 'decode'

export class PhotoError extends Error {
  constructor(readonly issue: PhotoIssue) { super(issue) }
}

export function checkDimensions(width: number, height: number) {
  if (!width || !height) throw new PhotoError('decode')
  if (width * height > 64_000_000) throw new PhotoError('tooLarge')
}

export function fitted({ width, height }: Dimensions, limit?: number) {
  const scale = limit ? Math.min(1, limit / Math.max(width, height)) : 1
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

function matches(data: Uint8Array, offset: number, text: string) {
  for (let i = 0; i < text.length; i++) {
    if (data[offset + i] !== text.charCodeAt(i)) return false
  }
  return true
}

// Read only Orientation in the first TIFF directory. Broken metadata must not reject a photo.
function orientation(view: DataView, start: number, end: number) {
  if (start + 8 > end) return 1
  const little = view.getUint16(start) === 0x4949
  if (view.getUint16(start + 2, little) !== 42) return 1
  const dir = start + view.getUint32(start + 4, little)
  if (dir + 2 > end) return 1
  const count = view.getUint16(dir, little)
  for (let i = 0, pos = dir + 2; i < count && pos + 12 <= end; i++, pos += 12) {
    if (view.getUint16(pos, little) !== 0x112 || view.getUint16(pos + 2, little) !== 3) continue
    const value = view.getUint16(pos + 8, little)
    return value >= 1 && value <= 8 ? value : 1
  }
  return 1
}

// Keep the primary JPEG and its color profile. Remove EXIF (applied once on
// canvas), XMP and MPF pointers to secondary HDR, depth or motion streams.
function jpegSource(data: Uint8Array<ArrayBuffer>, view: DataView) {
  const parts: BlobPart[] = [data.subarray(0, 2)]
  let width = 0, height = 0, rotation = 1
  for (let pos = 2; pos + 4 <= data.length;) {
    if (data[pos] !== 0xff) break
    if (data[pos + 1] === 0xff) { pos++; continue }
    const marker = data[pos + 1]!
    const end = pos + 2 + view.getUint16(pos + 2)
    if (end > data.length || end < pos + 4) break
    if (marker === 0xda) {
      // Start after SOS so an embedded EXIF thumbnail cannot end the main image.
      let last = data.length
      for (let p = end; p < data.length - 1; p++) {
        if (data[p] === 0xff && data[p + 1] === 0xd9) { last = p + 2; break }
      }
      parts.push(data.subarray(pos, last))
      checkDimensions(width, height)
      return { blob: new Blob(parts, { type: 'image/jpeg' }), width, height, rotation }
    }
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker) && end >= pos + 9) {
      height = view.getUint16(pos + 5)
      width = view.getUint16(pos + 7)
    }
    if (marker === 0xe1) {
      if (matches(data, pos + 4, 'Exif\0\0')) rotation = orientation(view, pos + 10, end)
    } else if (marker !== 0xe2 || !matches(data, pos + 4, 'MPF\0')) {
      parts.push(data.subarray(pos, end))
    }
    pos = end
  }
  throw new PhotoError('decode')
}

function heifOrientation(data: Uint8Array, view: DataView) {
  // libheif already applies HEIF rotation/mirroring. Use EXIF only for files
  // with no corresponding container transform, to avoid a second rotation.
  let rotation = 1
  for (let i = 4; i + 6 <= data.length; i++) {
    if (data[i] === 0x69 && view.getUint32(i - 4) === 9 &&
      (matches(data, i, 'imir') || (matches(data, i, 'irot') && (data[i + 4]! & 3)))) return 1
    if (data[i] === 0x45 && matches(data, i, 'Exif\0\0')) {
      const value = orientation(view, i + 6, data.length)
      if (value !== 1) rotation = value
    }
  }
  return rotation
}

// A gallery may provide an empty or misleading MIME type, even for a normal JPEG.
export function photoSource(buffer: ArrayBuffer) {
  const data = new Uint8Array(buffer)
  const view = new DataView(buffer)
  if (matches(data, 0, '\xff\xd8\xff')) return jpegSource(data, view)
  let type: string, width: number, height: number
  if (matches(data, 0, '\x89PNG\r\n\x1a\n')) {
    if (data.length < 24) throw new PhotoError('decode')
    type = 'image/png'
    width = view.getUint32(16)
    height = view.getUint32(20)
  } else if (matches(data, 0, 'RIFF') && matches(data, 8, 'WEBP')) {
    if (data.length < 30) throw new PhotoError('decode')
    type = 'image/webp'
    if (matches(data, 12, 'VP8X')) {
      width = 1 + (view.getUint32(24, true) & 0xffffff)
      height = 1 + (view.getUint32(26, true) >>> 8)
    } else if (matches(data, 12, 'VP8L')) {
      const bits = view.getUint32(21, true)
      width = 1 + (bits & 0x3fff)
      height = 1 + ((bits >>> 14) & 0x3fff)
    } else if (matches(data, 12, 'VP8 ')) {
      width = view.getUint16(26, true) & 0x3fff
      height = view.getUint16(28, true) & 0x3fff
    } else throw new PhotoError('decode')
  } else if (matches(data, 4, 'ftyp')) {
    const brands: string[] = []
    const end = Math.min(view.getUint32(0), data.length, 256)
    for (let pos = 8; pos + 4 <= end; pos += 4) {
      if (pos !== 12) brands.push(String.fromCharCode(...data.subarray(pos, pos + 4)))
    }
    if (!brands.some(b => /^(hei[cfsxm]|hev[csmx]|mif1|msf1)$/.test(b)) ||
      brands.some(b => b === 'avif' || b === 'avis')) throw new PhotoError('unsupported')
    return { blob: new Blob([data], { type: 'image/heic' }), rotation: heifOrientation(data, view) }
  } else throw new PhotoError('unsupported')
  checkDimensions(width, height)
  return { blob: new Blob([data], { type }), width, height, rotation: 1 }
}

export async function readPhoto(file: File) {
  if (file.size > 64 * 1024 * 1024) throw new PhotoError('tooLarge')
  // Take one snapshot while the gallery URI is still valid. Never depend on
  // sliced Android content URIs or keeping access to the picker until export.
  let bytes: ArrayBuffer
  try {
    bytes = await file.arrayBuffer()
    if (!bytes.byteLength && file.size) throw new PhotoError('unreadable')
  } catch {
    bytes = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as ArrayBuffer)
      reader.onerror = reader.onabort = () => reject(new PhotoError('unreadable'))
      reader.readAsArrayBuffer(file)
    })
  }
  if (!bytes.byteLength) throw new PhotoError('unreadable')
  return photoSource(bytes)
}
