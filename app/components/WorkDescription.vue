<script setup lang="ts">
import { h, type VNodeChild } from 'vue'
import { cleanDocument, matchesDescription, type DescriptionDoc } from '#shared/description'

const props = defineProps<{ text: string, doc?: DescriptionDoc }>()

// Only fixed tags and validated HTTP(S) addresses are ever rendered. Text
// stays a Vue text node even if an author writes an HTML example.
function renderNode(node: DescriptionDoc): VNodeChild {
  if (node.type === 'text') {
    let child: VNodeChild = node.text ?? ''
    for (const mark of node.marks ?? []) {
      if (mark.type === 'bold') child = h('strong', [child])
      if (mark.type === 'italic') child = h('em', [child])
      if (mark.type === 'link') {
        child = h('a', { href: mark.attrs!.href, target: '_blank', rel: 'noopener noreferrer nofollow ugc' }, [child])
      }
    }
    return child
  }
  if (node.type === 'hardBreak') return h('br')
  const children = node.content?.map(renderNode) ?? []
  switch (node.type) {
    case 'paragraph': return h('p', children.length ? children : [h('br')])
    case 'bulletList': return h('ul', children)
    case 'orderedList': return h('ol', { start: node.attrs?.start }, children)
    case 'listItem': return h('li', children)
  }
}

function Content() {
  const descriptionDoc = props.doc && cleanDocument(props.doc)
  if (descriptionDoc && matchesDescription({ description: props.text, descriptionDoc })) {
    return h('div', { class: 'work-story' }, descriptionDoc.content!.map(renderNode))
  }
  return h('p', { class: 'plain-story' }, props.text)
}
</script>

<template>
  <Content />
</template>
