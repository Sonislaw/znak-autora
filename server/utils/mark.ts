import qrcode from 'qrcode-generator'
import letters from '../templates/address-glyphs.json' with { type: 'json' }

// QR versions 2–6 use one alignment marker, versions 7–13 use a third axis.
function alignmentCenters(size: number) {
  if (size === 21) return []
  if (size <= 41) return [6, size - 7]
  return [6, Math.floor(size / 2), size - 7]
}

function matrix(url: string) {
  const qr = qrcode(0, 'H')
  qr.addData(url)
  qr.make()
  const size = qr.getModuleCount()
  const centers = alignmentCenters(size)
  const tiles = ['<g transform="scale(' + 29 / size + ')">']
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!qr.isDark(y, x)) continue
      if ((x < 7 && (y < 7 || y >= size - 7)) || (x >= size - 7 && y < 7)) continue

      const isAlignment = centers.some(cx => Math.abs(x - cx) <= 2)
        && centers.some(cy => Math.abs(y - cy) <= 2)
      if (x === 6 || y === 6 || isAlignment) {
        tiles.push(`<rect x="${x}" y="${y}" width="1" height="1" rx=".04"/>`)
      } else {
        tiles.push(`<rect x="${x}.035" y="${y}.035" width=".93" height=".93" rx=".23"/>`)
      }
    }
  }

  for (const [x, y] of [[0, 0], [size - 7, 0], [0, size - 7]] as const) {
    tiles.push(`<g transform="translate(${x} ${y})">
      <rect width="7" height="7" rx="1.35"/>
      <rect x="1" y="1" width="5" height="5" rx=".85" fill="white"/>
      <rect x="2" y="2" width="3" height="3" rx=".65"/>
    </g>`)
  }
  tiles.push('</g>')
  return tiles.join('')
}

type Alphabet = Record<string, { advance: number, path: string }>

// Use outlines so the address keeps its typeface in print tools and browser PNGs.
function addressLettering(prefix: string, code: string) {
  let x = 0
  const paths: string[] = []
  function append(text: string, alphabet: Alphabet) {
    for (const character of text) {
      const glyph = alphabet[character]
      if (!glyph) throw new Error('Unsupported address character')
      paths.push(`<path transform="translate(${x} 0)" d="${glyph.path}"/>`)
      x += glyph.advance
    }
  }
  append(prefix, letters.regular)
  append(code, letters.bold)
  // Fit the printed line to the same 29 units as the QR, with a fixed baseline.
  return `<g transform="translate(4 41.65) scale(${29 / x} ${-1.73 / letters.unitsPerEm})">${paths.join('')}</g>`
}

export function personalizedMark(template: string, target: URL) {
  const match = target.pathname.match(/^\/d\/(ZA-[A-F0-9]{12})$/)
  if (!match || !/^https?:$/.test(target.protocol) || target.username || target.password || target.search || target.hash) {
    throw new Error('Expected a public declaration URL')
  }
  const prefix = target.host + '/d/'
  const code = match[1]!
  return template
    .replaceAll('{{target}}', target.href)
    .replace('{{address}}', prefix + code)
    .replace('{{lettering}}', addressLettering(prefix, code))
    .replace('{{matrix}}', matrix(target.href))
}

export async function declarationMark(code: string, siteUrl: string) {
  const asset = await useStorage('assets:marks').getItemRaw<string | Uint8Array>('author-mark.svg')
  if (!asset) throw createError({ statusCode: 500, statusMessage: 'Mark template unavailable' })
  const template = typeof asset === 'string' ? asset : new TextDecoder().decode(asset)
  return personalizedMark(template, new URL('/d/' + code, siteUrl))
}
