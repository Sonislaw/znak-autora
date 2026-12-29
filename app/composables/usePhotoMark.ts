import type { Declaration } from '#shared/registry'
import { decodeMark } from '~/lib/photo'

type Status = 'empty' | 'invalid' | 'checking' | 'active' | 'inactive' | 'unavailable'
type PhotoMark = { entry: Declaration, image: HTMLImageElement }

export function usePhotoMark() {
  const route = useRoute()
  const routeCode = () => typeof route.query.kod === 'string' ? route.query.kod : ''
  const input = ref(routeCode())
  const code = computed(() => input.value.trim().toUpperCase())
  const mark = shallowRef<PhotoMark>()
  const status = ref<Status>('empty')
  const retry = ref(0)
  let request: AbortController | undefined

  async function getEntry(value: string, signal: AbortSignal) {
    const entry = await $fetch<Declaration>('/api/registry/' + value, { cache: 'no-store', retry: 0, signal })
    if (entry.code !== value) throw new Error('Unexpected public entry')
    return entry
  }

  function failed(error: unknown) {
    mark.value = undefined
    status.value = (error as { statusCode?: number }).statusCode === 404 ? 'inactive' : 'unavailable'
  }

  watch(routeCode, value => { input.value = value })
  onMounted(() => {
    watch([code, retry], async ([value]) => {
      request?.abort()
      mark.value = undefined
      if (!/^ZA-[A-F0-9]{12}$/.test(value)) {
        status.value = value ? 'invalid' : 'empty'
        return
      }
      status.value = 'checking'
      request = new AbortController()
      const { signal } = request
      try {
        const entry = await getEntry(value, signal)
        const blob = await $fetch<Blob>('/api/marks/' + value, { responseType: 'blob', cache: 'no-store', retry: 0, signal })
        const image = await decodeMark(blob)
        if (signal.aborted) return
        mark.value = { entry, image }
        status.value = 'active'
      } catch (error) {
        if (!signal.aborted) failed(error)
      }
    }, { immediate: true, flush: 'sync' })
  })
  onBeforeUnmount(() => request?.abort())

  // A tab can outlive an entry. Recheck visibility before exporting.
  async function revalidate() {
    const previous = mark.value
    if (!previous || !request) return
    const { signal } = request
    try {
      const entry = await getEntry(previous.entry.code, signal)
      if (signal.aborted) return
      mark.value = { entry, image: previous.image }
      return mark.value
    } catch (error) {
      if (!signal.aborted) failed(error)
    }
  }

  return { input, code, mark, status, revalidate, retry: () => { retry.value++ } }
}
