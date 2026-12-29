import { expect, it } from 'vitest'
import { cleanDocument, descriptionText, matchesDescription, plainDocument } from '../shared/description'
import { descriptionLimit } from '../shared/registry'

function linked(href: string) {
  return { type: 'doc', content: [{ type: 'paragraph', content: [{
    type: 'text', text: 'Example', marks: [
      { type: 'link', attrs: { href, style: 'color:red', target: '_self', class: 'wrong' } },
      { type: 'bold' },
    ],
  }] }] }
}

it('keeps literal text, blank paragraphs and the complete 3000 character budget', () => {
  const text = '<em>Just text</em>\n\nSecond line & "quotes"'
  expect(descriptionText(plainDocument(text))).toBe(text)
  const long = linked('https://example.org/' + 'a'.repeat(800))
  long.content[0]!.content[0]!.text = 'a'.repeat(descriptionLimit)
  expect(cleanDocument(long)).toBeDefined()
  long.content[0]!.content[0]!.text += 'b'
  expect(cleanDocument(long)).toBeUndefined()
})

it('only keeps valid web links and rejects inconsistent plain text', () => {
  const descriptionDoc = cleanDocument(linked('https://example.org'))!
  const link = descriptionDoc.content![0]!.content![0]!.marks![0]!
  expect(link).toEqual({ type: 'link', attrs: { href: 'https://example.org/' } })
  expect(matchesDescription({ description: 'Example', descriptionDoc })).toBe(true)
  expect(matchesDescription({ description: 'Different', descriptionDoc })).toBe(false)
  for (const href of ['javascript:alert(1)', 'data:text/html,hi', 'https://bob@site.com/', '//example.org', '', 'file:///test']) {
    expect(cleanDocument(linked(href))).toBeUndefined()
  }
})

it('limits formatting to text, paragraphs, breaks, lists and supported marks', () => {
  const paragraph = { type: 'paragraph', content: [{ type: 'text', text: 'One' }, { type: 'hardBreak' }, { type: 'text', text: 'Two' }] }
  const doc = { type: 'doc', content: [{ type: 'orderedList', content: [
    { type: 'listItem', content: [paragraph] }, { type: 'listItem', content: [paragraph] },
  ] }] }
  expect(descriptionText(cleanDocument(doc)!)).toBe('One\nTwo\nOne\nTwo')
  for (const invalid of [null, {}, { type: 'html' }, { type: 'listItem' }, { type: 'paragraph', content: [{ type: 'image' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'No', marks: [{ type: 'code' }] }] }]) {
    expect(cleanDocument({ type: 'doc', content: [invalid] })).toBeUndefined()
  }
})
