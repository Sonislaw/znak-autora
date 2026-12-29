import { readFile, writeFile } from 'node:fs/promises'
import { Resvg, initWasm } from '@resvg/resvg-wasm'
import { createRequire } from 'node:module'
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
const require = createRequire(import.meta.url)
await initWasm(await readFile(require.resolve('@resvg/resvg-wasm/index_bg.wasm')))
const renderer = new Resvg(svg, { fitTo: { mode: 'zoom', value: 2 } })
const image = renderer.render()
try {
  await writeFile('public/images/author-mark-qr.svg', svg)
  await writeFile('public/media/author-mark-qr.png', image.asPng())
} finally {
  image.free()
  renderer.free()
}
