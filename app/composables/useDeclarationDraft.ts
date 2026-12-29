import { cleanDocument, matchesDescription } from '#shared/description'
import { categories, methods, termsVersion } from '#shared/registry'
import type { DeclarationInput } from '#shared/registry'

type Draft = Omit<DeclarationInput, 'termsVersion'> & { email: string }
const storageKey = 'za.declaration.draft.v1'
const stringFields = ['author', 'email', 'title', 'description', 'link', 'method', 'category'] as const

export function useDeclarationDraft(fields: Draft, enabled: () => boolean) {
  // A client-only fallback keeps same-tab navigation usable if storage is blocked.
  const memory = useState<string>('draft-fallback', () => '')
  const persistent = ref(true)
  const hasDraft = computed(() => Object.values(fields).some(Boolean))
  let ready = false

  onMounted(() => {
    // Never read, overwrite or clear a new submission while editing a published entry.
    if (!enabled()) return
    let saved = memory.value
    try {
      saved ||= sessionStorage.getItem(storageKey) ?? ''
    } catch {
      persistent.value = false
    }
    if (saved) {
      try {
        const data = JSON.parse(saved)
        for (const key of stringFields) {
          if (typeof data?.[key] === 'string') fields[key] = data[key]
        }
        const descriptionDoc = cleanDocument(data?.descriptionDoc)
        if (descriptionDoc && matchesDescription({ description: fields.description, descriptionDoc })) {
          fields.descriptionDoc = descriptionDoc
        }
        if (!categories.some(category => category === fields.category)) fields.category = ''
        if (!methods.some(method => method === fields.method)) fields.method = ''
        if (data?.termsVersion === termsVersion) {
          fields.consent = data.consent === true
          fields.termsAccepted = data.termsAccepted === true
        }
      } catch {
        // Ignore an unreadable draft. The next input replaces it.
      }
    }
    ready = true
  })

  watch([fields, enabled], () => {
    if (!ready) return
    const saved = enabled() && hasDraft.value ? JSON.stringify({ ...fields, termsVersion }) : ''
    try {
      if (saved) sessionStorage.setItem(storageKey, saved)
      else sessionStorage.removeItem(storageKey)
      memory.value = ''
      persistent.value = true
    } catch {
      memory.value = saved
      persistent.value = false
    }
  }, { deep: true, flush: 'sync' })

  function clearDraft() {
    for (const key of stringFields) fields[key] = ''
    fields.descriptionDoc = undefined
    fields.consent = fields.termsAccepted = false
  }
  return { hasDraft, persistent, clearDraft }
}
