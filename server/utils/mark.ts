import qrcode from 'qrcode-generator'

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

export function personalizedMark(template: string, url: string) {
  // Retain the supplied artwork, including the exact monogram and outlined lettering.
  const start = template.indexOf('<rect x=')
  const end = template.indexOf('<circle cx="14.5"')
  if (start < 0 || end <= start) throw new Error('Unsupported mark template')
  const header = template.slice(0, start).replace('https://znakautora.pl', url)
  return header + matrix(url) + template.slice(end)
}
