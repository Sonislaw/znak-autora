import { describe, expect, it } from 'vitest'
import { fitted, photoSource, readPhoto } from '../app/lib/photo-source'

function bytes(hex: string) {
  return Uint8Array.from(Buffer.from(hex, 'hex'))
}

describe('local camera files', () => {
  it('keeps only the primary JPEG and applies EXIF outside of the decoder', async () => {
    const start = bytes('ffd8')
    const exif = bytes('ffe100224578696600004d4d002a00000008000101120003000000010006000000000000')
    const mpf = bytes('ffe200064d504600')
    const scan = bytes('ffc0000b080bd00fc001011100ffda0008010100003f0001ff00d902ffd9')
    const file = new File([start, exif, mpf, scan, 'MotionPhoto_Data', start, scan], 'gallery', { type: '' })
    const photo = await readPhoto(file)
    expect(photo).toMatchObject({ width: 4032, height: 3024, rotation: 6 })
    expect(photo.blob.type).toBe('image/jpeg')
    expect(new Uint8Array(await photo.blob.arrayBuffer())).toEqual(new Uint8Array([...start, ...scan]))
    expect(fitted({ width: 3024, height: 4032 }, 1200)).toEqual({ width: 900, height: 1200 })
  })

  it('ignores a misleading MIME type and does not rotate a HEIF container twice', async () => {
    const header = bytes('00000018667479706d696631000000006d69663168656963')
    const rotation = bytes('0000000969726f7403')
    const exif = bytes('45786966000049492a0008000000010012010300010000000600000000000000')
    const file = new File([header, rotation, exif], 'image.jpg', { type: 'image/jpeg' })
    const photo = await readPhoto(file)
    expect(photo.rotation).toBe(1)
    expect(photo.blob.type).toBe('image/heic')
    expect(photoSource(new Uint8Array([...header, ...exif]).buffer).rotation).toBe(6)
  })

  it('rejects oversized files before reading them and distinguishes unreadable files', async () => {
    const file = new File([], 'photo.jpg')
    await expect(readPhoto(file)).rejects.toMatchObject({ issue: 'unreadable' })
    Object.defineProperty(file, 'size', { value: 64 * 1024 * 1024 + 1 })
    await expect(readPhoto(file)).rejects.toMatchObject({ issue: 'tooLarge' })
  })
})
