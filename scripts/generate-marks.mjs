import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { create } from 'fontkitten'
import woff2 from 'wawoff2'

// Only the public declaration about Znak Autora is used as the press example.
const example = new URL('https://znakautora.pl/d/ZA-7B2D65193456')
const fontFile = 'node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2'
const manrope = create(await woff2.decompress(await readFile(fontFile)))

function alphabet(weight, characters) {
  const font = manrope.getVariation({ wght: weight })
  return Object.fromEntries([...characters].map((character) => {
    const glyph = font.glyphForCodePoint(character.codePointAt(0))
    const advance = Math.round(glyph.advanceWidth - font.unitsPerEm * 0.007)
    return [character, { advance, path: glyph.path.toSVG() }]
  }))
}

// Precompute only the outlines used by the address. No font library runs on the Worker.
const letters = {
  unitsPerEm: manrope.unitsPerEm,
  regular: alphabet(530, 'abcdefghijklmnopqrstuvwxyz0123456789-./:[]'),
  bold: alphabet(760, 'ZABCDEF-0123456789'),
}
await writeFile('server/templates/address-glyphs.json', JSON.stringify(letters, null, 2) + '\n')

const { personalizedMark } = await import('../server/utils/mark.ts')
const template = await readFile('server/templates/author-mark.svg', 'utf8')
const svg = personalizedMark(template, example)
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const png = await page.evaluate(async (source) => {
    const image = new Image()
    image.src = 'data:image/svg+xml;base64,' + source
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth * 2
    canvas.height = image.naturalHeight * 2
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png').split(',')[1]
  }, Buffer.from(svg).toString('base64'))
  await writeFile('public/images/author-mark-qr.svg', svg)
  await writeFile('public/media/author-mark-qr.png', Buffer.from(png, 'base64'))
} finally {
  await browser.close()
}
