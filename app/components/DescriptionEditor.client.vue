<script setup lang="ts">
import { Extension } from '@tiptap/core'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import { StarterKit } from '@tiptap/starter-kit'
import { Placeholder } from '@tiptap/extensions'
import { Plugin } from '@tiptap/pm/state'
import { cleanDocument, descriptionText, matchesDescription, plainDocument, type DescriptionDoc } from '#shared/description'
import { descriptionLimit, isValidWorkLink } from '#shared/registry'

const props = defineProps<{ fieldId: string, label: string, disabled: boolean, optional?: boolean }>()
const text = defineModel<string>({ required: true })
const doc = defineModel<DescriptionDoc>('doc')
const { pl } = useAppConfig()
const t = pl.form.editor
const warning = ref('')
const linkOpen = ref(false)
const urlInput = useTemplateRef<HTMLInputElement>('urlInput')
const url = ref('')
const linkLabel = ref('')
const linkError = ref(false)
const existing = ref(false)
const needsLabel = ref(false)

function content() {
  const clean = doc.value && cleanDocument(doc.value)
  return clean && matchesDescription({ description: text.value, descriptionDoc: clean }) ? clean : plainDocument(text.value)
}

// Reject an oversized transaction before it can replace the last valid draft.
// Count one character per line break and none for list markers or link URLs.
const limits = Extension.create({
  name: 'descriptionLimits',
  addProseMirrorPlugins() {
    return [new Plugin({
      filterTransaction(tr) {
        if (!tr.docChanged) return true
        const next = tr.doc.toJSON()
        if (descriptionText(next).length > descriptionLimit) warning.value = t.tooLong
        else if (!cleanDocument(next)) warning.value = t.tooComplex
        else warning.value = ''
        return !warning.value
      },
    })]
  },
})

const editor = useEditor({
  extensions: [
    StarterKit.configure({
      blockquote: false, code: false, codeBlock: false, heading: false, horizontalRule: false,
      strike: false, underline: false, trailingNode: false,
      link: {
        openOnClick: false, autolink: false, defaultProtocol: 'https',
        isAllowedUri: href => Boolean(href) && isValidWorkLink(href),
      },
    }),
    Placeholder.configure({ placeholder: pl.form.hint }),
    limits,
  ],
  content: content(),
  editable: !props.disabled,
  injectCSS: false,
  editorProps: {
    attributes: {
      id: props.fieldId, class: 'work-story', role: 'textbox', 'aria-multiline': 'true',
      'aria-labelledby': props.fieldId + '-label', 'aria-describedby': props.fieldId + '-count',
      'aria-placeholder': pl.form.hint, lang: 'pl',
    },
    handleKeyDown(_view, event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        openLink()
        return true
      }
      return false
    },
  },
  onUpdate({ editor: instance }) {
    const next = cleanDocument(instance.getJSON())
    if (!next) return
    const value = descriptionText(next)
    text.value = value
    doc.value = value.trim() ? next : undefined
  },
})

watch(() => props.disabled, disabled => editor.value?.setEditable(!disabled, false))
watch([text, doc], () => {
  const instance = editor.value
  if (!instance) return
  const current = cleanDocument(instance.getJSON())
  if (current && descriptionText(current) === text.value && (!doc.value || JSON.stringify(current) === JSON.stringify(doc.value))) return
  linkOpen.value = false
  instance.commands.setContent(content(), { emitUpdate: false })
})

function openLink() {
  const instance = editor.value
  if (!instance || props.disabled) return
  existing.value = instance.isActive('link')
  needsLabel.value = !existing.value && instance.state.selection.empty
  url.value = instance.getAttributes('link').href ?? ''
  linkLabel.value = ''
  linkError.value = false
  linkOpen.value = true
  nextTick(() => urlInput.value?.focus())
}

function closeLink() {
  linkOpen.value = false
  editor.value?.commands.focus()
}

function applyLink() {
  const instance = editor.value
  if (!instance || props.disabled) return
  const raw = url.value.trim()
  const href = /^[a-z][\w+.-]*:/i.test(raw) ? raw : 'https://' + raw
  if (!raw || !isValidWorkLink(href)) {
    linkError.value = true
    urlInput.value?.focus()
    return
  }
  const chain = instance.chain().focus()
  if (needsLabel.value) {
    // Clear the typing mark at the cursor without removing the new link.
    chain.insertContent({ type: 'text', text: linkLabel.value.trim() || raw, marks: [{ type: 'link', attrs: { href } }] })
      .unsetMark('link').run()
  } else {
    chain.extendMarkRange('link').setLink({ href }).run()
  }
  if (!warning.value) linkOpen.value = false
}

function removeLink() {
  editor.value?.chain().focus().extendMarkRange('link').unsetLink().run()
  linkOpen.value = false
}
</script>

<template>
  <div class="story-editor">
    <label :id="fieldId + '-label'" class="story-label" @click="editor?.commands.focus()">
      {{ label }} <span v-if="optional">({{ pl.form.optional }})</span>
    </label>
    <div class="editor-frame">
      <div v-if="editor" class="editor-tools" role="group" :aria-label="t.tools" @mousedown.prevent>
        <button
          type="button" :title="t.paragraph" :aria-label="t.paragraph"
          :aria-pressed="!editor.isActive('listItem')" @click="editor.chain().focus().clearNodes().setParagraph().run()"
        >
          <UIcon name="i-lucide-pilcrow" /><span>{{ t.paragraph }}</span>
        </button>
        <button
          type="button" :title="t.bold" :aria-label="t.bold" :aria-pressed="editor.isActive('bold')"
          @click="editor.chain().focus().toggleBold().run()"
        ><UIcon name="i-lucide-bold" /></button>
        <button
          type="button" :title="t.italic" :aria-label="t.italic" :aria-pressed="editor.isActive('italic')"
          @click="editor.chain().focus().toggleItalic().run()"
        ><UIcon name="i-lucide-italic" /></button>
        <button
          type="button" :title="t.bulletList" :aria-label="t.bulletList" :aria-pressed="editor.isActive('bulletList')"
          @click="editor.chain().focus().toggleBulletList().run()"
        ><UIcon name="i-lucide-list" /></button>
        <button
          type="button" :title="t.orderedList" :aria-label="t.orderedList" :aria-pressed="editor.isActive('orderedList')"
          @click="editor.chain().focus().toggleOrderedList().run()"
        ><UIcon name="i-lucide-list-ordered" /></button>
        <button
          type="button" :title="t.link" :aria-label="t.link" :aria-pressed="editor.isActive('link')"
          :aria-expanded="linkOpen" aria-keyshortcuts="Control+k Meta+k" @click="linkOpen ? closeLink() : openLink()"
        ><UIcon name="i-lucide-link" /><span>{{ t.link }}</span></button>
      </div>
      <div
        v-if="linkOpen" class="link-editor" role="group" :aria-label="t.link"
        @keydown.esc.prevent.stop="closeLink"
      >
        <label :for="fieldId + '-url'">{{ t.address }}</label>
        <input
          :id="fieldId + '-url'" ref="urlInput" v-model="url" inputmode="url" placeholder="https://"
          maxlength="2048" autocapitalize="none" autocomplete="off" spellcheck="false"
          :aria-invalid="linkError" @input="linkError = false" @keydown.enter.prevent.stop="applyLink"
        >
        <p v-if="linkError" role="alert">{{ t.invalid }}</p>
        <template v-if="needsLabel">
          <label :for="fieldId + '-link-label'">{{ t.linkText }} ({{ pl.form.optional }})</label>
          <input :id="fieldId + '-link-label'" v-model="linkLabel" :maxlength="descriptionLimit" @keydown.enter.prevent.stop="applyLink">
        </template>
        <div class="link-actions">
          <button type="button" class="button compact" @click="applyLink">{{ existing ? t.update : t.insert }}</button>
          <button v-if="existing" type="button" class="text-link" @click="removeLink">{{ t.unlink }}</button>
          <button type="button" class="text-link" @click="closeLink">{{ t.cancel }}</button>
        </div>
      </div>
      <EditorContent :editor="editor" />
    </div>
    <small :id="fieldId + '-count'" class="character-count">{{ text.length }} / {{ descriptionLimit }} {{ pl.form.characters }}</small>
    <small v-if="warning" role="alert">{{ warning }}</small>
  </div>
</template>

<style scoped>
.story-editor {
  container-type: inline-size;
}

.story-label {
  display: block;
  font-weight: 650;
  margin-bottom: .45rem;
  cursor: text;
}

.story-label span {
  font-weight: 400;
  color: var(--muted);
}

.editor-frame {
  background: var(--light);
  border: 1px solid #baaf91;
  border-radius: .5rem;
}

.editor-frame:focus-within {
  border-color: var(--pine);
  box-shadow: 0 0 0 1px var(--pine);
}

.editor-tools {
  display: flex;
  flex-wrap: wrap;
  gap: .25rem;
  padding: .4rem;
  background: #f3eddb;
  border-radius: .5rem .5rem 0 0;
  border-bottom: 1px solid var(--line);
}

.editor-tools button {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: .35rem;
  min-height: 2.5rem;
  min-width: 2.5rem;
  padding-inline: .5rem;
  font-size: .9375rem;
  color: var(--pine);
  font-weight: 650;
  border-radius: .35rem;
}

.editor-tools button:hover {
  background: #dfe6d6;
}

.editor-tools button[aria-pressed="true"] {
  background: var(--pine);
  color: white;
}

.editor-tools button:focus-visible {
  outline-offset: 0;
}

.story-editor :deep(.tiptap) {
  position: relative;
  min-height: 12rem;
  padding: .8rem 1rem;
  line-height: 1.5;
  outline: none;
  cursor: text;
}

.story-editor :deep(.tiptap p.is-editor-empty:first-child::before) {
  content: attr(data-placeholder);
  color: #647064;
  float: left;
  height: 0;
  pointer-events: none;
}

.link-editor {
  display: grid;
  padding: 1rem;
  gap: .45rem;
  border-bottom: 1px solid var(--line);
}

.link-editor label {
  font-size: .9rem;
  font-weight: 650;
}

.link-actions {
  display: flex;
  gap: .65rem 1rem;
  align-items: center;
  flex-wrap: wrap;
  margin-top: .5rem;
}

.story-editor [role="alert"] {
  color: #802c23;
}

@container (width < 24rem) {
  .editor-tools button span:not(.iconify) {
    display: none;
  }

  .editor-tools {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: .15rem;
    padding: .3rem;
  }

  .editor-tools button {
    min-width: 0;
    padding: 0;
    min-height: 2.75rem;
  }
}
</style>
