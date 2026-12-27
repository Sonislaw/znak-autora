import { initWasm, Resvg } from '@resvg/resvg-wasm'
import wasm from '@resvg/resvg-wasm/index_bg.wasm?module'
import art, { type CardFont } from '#social-art'

let ready: Promise<void> | undefined
const textWidth = 642

function glyph(char: string, font: CardFont) {
  const face = font.glyphs[char] ? font : art.sans
  const [advance, path] = face.glyphs[char] ?? face.glyphs['?']!
  return { path, units: face.units, width: advance / face.units }
}

// Only trusted glyph paths enter the SVG. Public text is never interpolated as markup.
function line(text: string, font: CardFont, size: number, x: number, y: number, spacing = 0) {
  let left = x
  const paths = []
  for (const char of text) {
    const { path, units, width } = glyph(char, font)
    const scale = size / units
    if (path) paths.push('<path transform="translate(' + left + ' ' + y + ') scale(' + scale + ' ' + -scale + ')" d="' + path + '"/>')
    left += width * size + spacing
  }
  return paths.join('')
}

// Fit the entire public value, including names and titles without spaces.
function fit(value: string, font: CardFont, maxSize: number, height: number) {
  const chars = Array.from(value.normalize('NFC').trim().replace(/\s+/gu, ' '))
  const widths = chars.map(char => glyph(char, font).width)
  for (let size = maxSize; ; size -= 2) {
    const lines: string[] = []
    let start = 0
    while (start < chars.length) {
      let width = 0
      let end = start
      let boundary = -1
      while (end < chars.length && width + widths[end]! * size <= textWidth) {
        width += widths[end]! * size
        if (chars[end] === ' ') boundary = end
        end++
      }
      if (end < chars.length && chars[end] !== ' ' && boundary > start) end = boundary
      lines.push(chars.slice(start, end).join('').trim())
      start = chars[end] === ' ' ? end + 1 : end
    }
    const step = Math.round(size * 1.1)
    if (step * lines.length <= height || size <= 14) return { lines, size, step }
  }
}

export async function socialImage(title: string, author: string, mark: string) {
  await (ready ??= initWasm(wasm))
  const { pl } = useAppConfig()
  const work = fit(title, art.serif, 94, 244)
  const by = fit(author, art.sans, 36, 100)
  const top = 324 - (work.lines.length * work.step + by.lines.length * by.step + 22) / 2
  const authorTop = top + work.lines.length * work.step + 22
  const logo = art.logo.replace('<svg ', '<svg x="68" y="58" ').replace('width="574" height="298"', 'width="80" height="42"')
  const badge = mark.slice(mark.indexOf('<svg ')).replace('<svg ', '<svg x="764" y="84" ').replace('width="888" height="1074"', 'width="382" height="462"')
  const source = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">',
    '<rect width="1200" height="630" fill="#f5eedb"/>',
    logo,
    '<g fill="#064738">',
    line(pl.name, art.serif, 48, 164, 96),
    ...work.lines.map((text, i) => line(text, art.serif, work.size, 68, top + work.size * 0.83 + i * work.step)),
    '</g><g fill="#1d4037">',
    ...by.lines.map((text, i) => line(text, art.sans, by.size, 71, authorTop + by.size * 0.83 + i * by.step)),
    '</g><g fill="#925512"><rect x="72" y="544" width="48" height="2"/>',
    line(pl.entry.heading.toUpperCase(), art.sans, 22, 139, 553, 3.2),
    '</g>',
    badge,
    '</svg>',
  ].join('')
  const renderer = new Resvg(source)
  try {
    const image = renderer.render()
    try {
      return image.asPng()
    } finally {
      image.free()
    }
  } finally {
    renderer.free()
  }
}
