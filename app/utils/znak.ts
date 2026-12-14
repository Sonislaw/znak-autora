import qrcode from 'qrcode-generator'
import { formatDate } from '#shared/deklaracje'
import type { Declaration } from '#shared/deklaracje'
import { partLabel, processSummaries, publicExclusions } from '#shared/formularz'
import { scopeText } from '#shared/zasady'
import copy from '#shared/teksty-pl.json' with { type: 'json' }
import sygnet from '~~/public/znak-autora.svg?raw'

const ink = '#192e27'
const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }

function xml(text: string) {
  return text.replace(/[&<>"']/g, character => escapes[character]!)
}

function qrPath(payload: string) {
  qrcode.stringToBytes = value => Array.from(new TextEncoder().encode(value))
  const code = qrcode(0, 'M')
  code.addData(payload)
  code.make()
  const modules = code.getModuleCount()
  const path: string[] = []
  for (let y = 0; y < modules; y++) {
    let x = 0
    while (x < modules) {
      if (!code.isDark(y, x)) {
        x++
        continue
      }
      const start = x
      while (x < modules && code.isDark(y, x)) x++
      path.push(`M${start + 4} ${y + 4}h${x - start}v1h-${x - start}z`)
    }
  }
  return { path: path.join(''), size: modules + 8 }
}

function fitLines(value: string, context: CanvasRenderingContext2D, width: number) {
  const lines: string[] = []
  let line = ''
  for (const word of value.split(' ')) {
    const joined = line ? `${line} ${word}` : word
    if (context.measureText(joined).width <= width) {
      line = joined
      continue
    }
    if (line) lines.push(line)
    line = ''
    for (const letter of word) {
      if (line && context.measureText(line + letter).width > width) {
        lines.push(line)
        line = ''
      }
      line += letter
    }
  }
  if (line) lines.push(line)
  return lines
}

export function badgeSvg(entry: Declaration, draft?: 'demo' | 'public') {
  const context = document.createElement('canvas').getContext('2d')
  if (!context) throw new Error('Nie można przygotować obrazu znaku.')
  const accent = entry.tasks.length ? '#825110' : '#155b44'
  const wash = entry.tasks.length ? '#fcf2dd' : '#ebf3e8'
  const elements: string[] = []
  const text = (value: string, x: number, y: number, size: number, color = ink, weight = 700, anchor = 'start', family = 'Arial, sans-serif') => {
    elements.push(`<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${color}">${xml(value)}</text>`)
  }
  const lines = (value: string, y: number, size: number, width: number, color = ink, weight = 700) => {
    context.font = `${weight} ${size}px Arial, sans-serif`
    for (const line of fitLines(value, context, width * 0.96)) {
      text(line, 62, y, size, color, weight)
      y += Math.round(size * 1.24)
    }
    return y
  }

  elements.push(`<g transform="translate(57 61) scale(${106 / 574})" aria-hidden="true">${sygnet}</g>`)
  text('Znak Autora', 180, 111, 58, accent, 700, 'start', 'Georgia, serif')
  text('OŚWIADCZENIE TWÓRCY', 1098, 83, 24, accent, 700, 'end')
  text(draft ? 'PODGLĄD' : entry.number, 1098, 123, 27, ink, 700, 'end', 'monospace')
  elements.push(`<path d="M62 164H1098" stroke="${accent}" stroke-width="2"/>`)
  let y = lines(`${entry.kind.toLocaleUpperCase('pl-PL')} / ${entry.version}`, 224, 26, 675, accent)
  const subject = entry.snapshot?.subject
  if (subject) y = lines(subject.label, y + 11, 34, 680, accent)
  y = lines(entry.signature, y + (subject ? 22 : 34), entry.signature.length > 70 ? 39 : 52, 680)
  if (entry.snapshot) {
    if (!subject || entry.snapshot.included.length) {
      y = lines(!subject && entry.extent === 'all' ? copy.statement.whole : 'Obejmuje', y + 10, 30, 681, accent)
    }
    for (const part of entry.snapshot.included) y = lines(`• ${partLabel(part)}`, y + 3, 25, 680)
    const excluded = publicExclusions(entry)
    if (excluded.length) y = lines(copy.statement.exclude, y + 9, 26, 680, '#42594e')
    for (const part of excluded) y = lines(`• ${part}`, y + 3, 25, 680, '#42594e', 400)
  } else {
    y = lines(entry.scope ? `${copy.statement.scope}: ${entry.scope}` : copy.statement.whole, y + 10, 30, 681, accent)
    if (entry.exclude) y = lines(`${copy.statement.exclude}: ${entry.exclude}`, y + 4, 25, 680, '#42594e', 400)
  }
  if (draft || !entry.url) {
    elements.push(`<rect x="792" y="215" width="290" height="276" rx="8" fill="${wash}"/>`)
    const hint = draft === 'public' ? copy.availability.publicQr : copy.availability.demoQr
    context.font = '700 29px Arial, sans-serif'
    const rows = fitLines(hint, context, 246)
    rows.forEach((row, index) => text(row, 937, 361 + (index - (rows.length - 1) / 2) * 35, 29, accent, 700, 'middle'))
  } else {
    const qr = qrPath(entry.url)
    elements.push(`<g transform="translate(771 186) scale(${332 / qr.size})" shape-rendering="crispEdges"><rect width="${qr.size}" height="${qr.size}" fill="#fff"/><path fill="#142b24" d="${qr.path}"/></g>`)
  }
  const edge = Math.max(y + 5, 535)
  elements.push(`<path d="M62 ${edge}H1098" stroke="#b8c2bc" stroke-width="2"/>`)
  y = lines(`„${entry.title}”`, edge + 61, 37, 1035)
  y = lines(entry.name, y + 4, 31, 1035, '#43584f', 400)
  const summaries = processSummaries(entry.snapshot)
  if (summaries.length) {
    y = lines('Jak powstały poszczególne części', y + 29, 26, 1035, accent)
    for (const item of summaries) y = lines(`${item.label} — ${item.signature}`, y + 8, 24, 1035, ink, 400)
  }
  const height = y + 86
  elements.push(`<rect x="4" y="${height - 64}" width="1152" height="60" fill="${wash}"/>`)
  text('znakautora.pl', 62, height - 23, 24, accent)
  text([draft ? 'PODGLĄD' : entry.demo ? 'DEMO' : '', draft ? '' : formatDate(entry.issuedAt), `ZASADY ${entry.rulesVersion}`]
    .filter(Boolean).join('   /   '), 1098, height - 23, 22, accent, 700, 'end')
  const title = xml([entry.title, subject?.label, scopeText(entry), entry.signature].filter(text => text && (!subject || text !== copy.statement.whole)).join(' · '))
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1160" height="${height}" viewBox="0 0 1160 ${height}" role="img"><title>${title}</title><rect x="2" y="2" width="1156" height="${height - 4}" rx="7" fill="#fffef9" stroke="${accent}" stroke-width="4"/>${elements.join('')}</svg>`
  return { svg, height }
}

export const svgUrl = (svg: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)

export function downloadFile(content: Blob, name: string) {
  const address = URL.createObjectURL(content)
  const link = document.createElement('a')
  link.href = address
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(address), 20_000)
}

export async function badgePng(entry: Declaration) {
  const { svg, height } = badgeSvg(entry)
  const image = new Image()
  image.src = svgUrl(svg)
  await image.decode()
  const canvas = document.createElement('canvas')
  const width = 1160
  const scale = Math.min(2, 16_384 / height, Math.sqrt(32_000_000 / (width * height)))
  canvas.width = Math.floor(width * scale)
  canvas.height = Math.floor(height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Nie można przygotować obrazu PNG.')
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Nie można zapisać obrazu PNG.')
  return blob
}
