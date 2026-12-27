import { readFile } from 'node:fs/promises'
import { create } from 'fontkitten'
import woff2 from 'wawoff2'

// Only the server renderer needs these outlines. Extract them at build time.
async function font(name, weight, subsets) {
  const glyphs = {}
  let units = 0
  for (const subset of subsets) {
    const file = 'node_modules/@fontsource-variable/' + name + '/files/' + name + '-' + subset + '-wght-normal.woff2'
    const source = create(await woff2.decompress(await readFile(file)))
    const face = source.getVariation({ wght: weight })
    units = face.unitsPerEm
    for (const point of source.characterSet) {
      const character = String.fromCodePoint(point)
      if (glyphs[character]) continue
      const glyph = face.glyphForCodePoint(point)
      glyphs[character] = [Math.round(glyph.advanceWidth), glyph.path.toSVG()]
    }
  }
  return { units, glyphs }
}

export async function socialArt() {
  const subsets = ['latin', 'latin-ext', 'cyrillic']
  const art = {
    logo: await readFile('public/images/author-mark-green.svg', 'utf8'),
    serif: await font('cormorant-garamond', 650, subsets),
    sans: await font('manrope', 570, [...subsets, 'greek']),
  }
  return 'export default ' + JSON.stringify(art)
}

export const campaignCopy = { brand: 'Znak Autora', heading: 'Za tym dziełem', emphasis: 'stoi człowiek.' }
