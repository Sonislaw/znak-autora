import type { JSONContent } from '@tiptap/core'
import { descriptionLimit, isValidWorkLink } from './registry'

export type DescriptionDoc = JSONContent
export const documentByteLimit = 65536

// Existing declarations and older drafts contain plain text, never HTML.
export function plainDocument(text: string): DescriptionDoc {
  return {
    type: 'doc',
    content: text.split(/\r\n?|\n/).map(line => line
      ? { type: 'paragraph', content: [{ type: 'text', text: line }] }
      : { type: 'paragraph' }),
  }
}

export function descriptionText(node: DescriptionDoc): string {
  if (node.type === 'text') return node.text ?? ''
  if (node.type === 'hardBreak') return '\n'
  return (node.content ?? []).map(descriptionText).join(node.type === 'paragraph' ? '' : '\n')
}

// Rebuild a small, bounded subset of the Tiptap document. In particular, never
// forward pasted attributes, arbitrary HTML, custom node names or link targets.
export function cleanDocument(value: unknown): DescriptionDoc | undefined {
  function visit(raw: unknown, parent: string, depth: number): DescriptionDoc {
    if (!raw || typeof raw !== 'object' || depth > 12) throw new Error()
    const { type, content, marks, text, attrs } = raw as JSONContent
    if (parent === 'paragraph') {
      if (type === 'hardBreak') return { type }
      if (type !== 'text' || !text || typeof text !== 'string' || /[\u0000\r\n]/.test(text)) throw new Error()
      const leaf: JSONContent = { type, text }
      if (marks !== undefined) {
        if (!Array.isArray(marks) || marks.length > 3) throw new Error()
        const used = new Set<string>()
        leaf.marks = marks.map((mark) => {
          if (used.has(mark.type)) throw new Error()
          used.add(mark.type)
          if (mark.type === 'bold' || mark.type === 'italic') return { type: mark.type }
          const href = mark.attrs?.href
          if (mark.type !== 'link' || !href || typeof href !== 'string' || !isValidWorkLink(href)) throw new Error()
          return { type: 'link', attrs: { href: new URL(href).href } }
        })
      }
      return leaf
    }
    const list = type === 'orderedList' || type === 'bulletList'
    if (parent === 'root' ? type !== 'doc'
      : parent === 'bulletList' || parent === 'orderedList' ? type !== 'listItem'
        : type !== 'paragraph' && !list) throw new Error()
    if (type === 'paragraph' && content === undefined) return { type }
    if (!type || !Array.isArray(content) || (!content.length && type !== 'paragraph')) throw new Error()
    if (type === 'listItem' && content[0]?.type !== 'paragraph') throw new Error()
    const node: JSONContent = { type, content: content.map(child => visit(child, type, depth + 1)) }
    if (type === 'orderedList') {
      const start = attrs?.start ?? 1
      if (!Number.isSafeInteger(start) || start < 1 || start > 999999) throw new Error()
      node.attrs = { start }
    }
    return node
  }
  try {
    const doc = visit(value, 'root', 0)
    if (descriptionText(doc).length > descriptionLimit) return
    if (new TextEncoder().encode(JSON.stringify(doc)).length > documentByteLimit) return
    return doc
  } catch {
    return undefined
  }
}

export function matchesDescription(fields: { description: string, descriptionDoc?: DescriptionDoc }) {
  return !fields.descriptionDoc || descriptionText(fields.descriptionDoc).trim() === fields.description.trim()
}
