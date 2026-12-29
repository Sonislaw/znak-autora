import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { personalizedMark } from '../server/utils/mark'

function readSvg(path: string) {
  return readFileSync(path, 'utf8').replace(/\r\n/g, '\n')
}

const template = readSvg('server/templates/author-mark.svg')
const example = new URL('https://znakautora.pl/d/ZA-7B2D65193456')

it('keeps the public example identical to the mark served for the project declaration', () => {
  const sample = readSvg('public/images/author-mark-qr.svg')
  expect(sample).toBe(personalizedMark(template, example))
  expect(sample).toContain('<title>ZA TYM DZIEŁEM STOI CZŁOWIEK.</title>')
  expect(sample).not.toContain('Dzieło')
})

it('prints the full public address from the same URL as the QR, with no sample data', () => {
  for (const code of ['ZA-0123456789AB', 'ZA-CDEF12345678', 'ZA-111111111111', 'ZA-FFFFFFFFFFFF']) {
    const target = new URL('/d/' + code, example)
    const svg = personalizedMark(template, target)
    const address = target.host + target.pathname
    expect(svg).toContain('href="' + target.href + '"')
    expect(svg).toContain('<title>' + address + '</title>')
    expect(svg.split('id="declaration-address"')[1]!.split('</a>')[0]!.match(/<path /g)).toHaveLength(address.length)
    expect(svg).not.toMatch(/7B2D65193456|NaN|undefined|\{\{/)
  }
})

it('never embeds private links or parameters in declaration marks', () => {
  for (const target of ['/edycja#token', '/potwierdz#key', '?email=private', '#secret']) {
    expect(() => personalizedMark(template, new URL(target, example))).toThrow()
  }
})
