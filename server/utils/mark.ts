import type { CardFont } from '#social-art'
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

// Only inactive marks get a status overlay. Use outlines for print and PNG.
function inactiveOverlay(label: string, font: CardFont) {
  const size = 4.1 / font.units
  const rows = label.split(' ').map((line, i) => {
    let x = 0
    const paths = Array.from(line, char => {
      const [advance, path] = font.glyphs[char]!
      const glyph = path ? `<path transform="translate(${x} 0)" d="${path}"/>` : ''
      x += advance
      return glyph
    })
    const y = 26.9 + i * 4.6
    return `<g transform="translate(${(37 - x * size) / 2} ${y}) scale(${size} ${-size})">${paths.join('')}</g>`
  })
  const band = '<rect x="1.5" y="22.5" width="34" height="10.8" rx="1" fill="#822c22"/>'
  return band + '<g fill="white">' + rows.join('') + '</g>'
}

export function personalizedMark(template: string, target: URL, inactive?: { label: string, font: CardFont }) {
  const match = target.pathname.match(/^\/d\/(ZA-[A-F0-9]{12})$/)
  if (!match || !/^https?:$/.test(target.protocol) || target.username || target.password || target.search || target.hash) {
    throw new Error('Expected a public declaration URL')
  }
  const prefix = target.host + '/d/'
  const code = match[1]!
  const qr = matrix(target.href)
  const title = inactive?.label ?? 'ZA TYM DZIEŁEM STOI CZŁOWIEK.'
  const description = inactive ? title + '. ' + prefix + code : 'Kod QR do ' + target.href + '. ' + title
  return template
    .replaceAll('{{target}}', target.href)
    .replaceAll('{{address}}', prefix + code)
    .replace('{{title}}', title)
    .replace('{{description}}', description)
    .replace('{{lettering}}', addressLettering(prefix, code))
    .replace('{{matrix}}', inactive ? '<g opacity=".16">' + qr + '</g>' : qr)
    .replace('{{overlay}}', inactive ? inactiveOverlay(inactive.label, inactive.font) : '')
}
