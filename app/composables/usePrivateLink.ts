// Fragments are not sent in HTTP requests. Discard them before making the
// protected POST and keep the private token in component memory only.
export function usePrivateLink(open: (fragment: string) => Promise<void>) {
  const router = useRouter()
  useSeoMeta({ robots: 'noindex, nofollow, noarchive', referrer: 'no-referrer' })
  onMounted(async () => {
    const fragment = location.hash.slice(1)
    if (location.hash) await router.replace({ path: location.pathname, hash: '', query: {} })
    if (document.visibilityState === 'hidden') {
      await new Promise<void>((resolve) => {
        document.addEventListener('visibilitychange', () => resolve(), { once: true })
      })
    }
    await open(fragment)
  })
}
