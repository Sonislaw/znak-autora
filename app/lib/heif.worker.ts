import init from 'libheif-js/libheif-wasm/libheif-bundle.mjs'
import { checkDimensions, fitted, PhotoError } from './photo-source'

// The decoder and its WASM heap live only for a single preview or export.
// No file data is sent over the network.
self.onmessage = async ({ data }: MessageEvent<{ blob: Blob, limit?: number }>) => {
  try {
    const { HeifDecoder } = await init()
    const images = new HeifDecoder().decode(new Uint8Array(await data.blob.arrayBuffer()))
    try {
      const primary = images.find(image => image.is_primary()) ?? images[0]
      if (!primary) throw new PhotoError('decode')
      const width = primary.get_width()
      const height = primary.get_height()
      checkDimensions(width, height)
      const pixels = await new Promise<ImageData | null>(resolve => primary.display(new ImageData(width, height), resolve))
      if (!pixels) throw new PhotoError('decode')
      const size = fitted({ width, height }, data.limit)
      const bitmap = await createImageBitmap(pixels, {
        resizeWidth: size.width, resizeHeight: size.height, resizeQuality: 'high',
      })
      self.postMessage({ width, height, bitmap }, { transfer: [bitmap] })
    } finally {
      for (const image of images) image.free()
    }
  } catch (error) {
    self.postMessage({ issue: error instanceof RangeError ? 'tooLarge' : error instanceof PhotoError ? error.issue : 'decode' })
  }
}
