import type { Declaration } from '#shared/registry'

interface PublicPage {
  path: string
  title: string
  description: string
  noindex?: boolean
  image?: string
  imageAlt?: string
  type?: 'AboutPage' | 'CollectionPage'
  declaration?: Declaration
  entries?: Declaration[]
}

// Metadata is rendered on the server and follows client-side route changes.
export function usePublicPage(input: PublicPage | (() => PublicPage)) {
  const { pl } = useAppConfig()
  const origin = new URL(useRuntimeConfig().public.siteUrl).origin
  const page = computed(() => toValue(input))
  const url = computed(() => origin + page.value.path)
  const title = computed(() => page.value.title + ' | ' + pl.name)
  const image = computed(() => origin + (page.value.image || '/images/author-social.jpg'))

  useSeoMeta({
    title: () => page.value.title,
    description: () => page.value.description,
    robots: () => page.value.noindex ? 'noindex, follow' : 'max-image-preview:large',
    ogUrl: () => page.value.noindex ? undefined : url.value,
    ogTitle: title,
    ogDescription: () => page.value.description,
    ogImage: image,
    ogImageWidth: 1200,
    ogImageHeight: 630,
    ogImageAlt: () => page.value.imageAlt || pl.name + ' — ' + pl.title,
    twitterCard: 'summary_large_image',
    twitterTitle: title,
    twitterDescription: () => page.value.description,
    twitterImage: image,
  })

  useHead(() => {
    const current = page.value
    if (current.noindex) return {}
    const siteId = origin + '/#website'
    const home = current.path === '/'
    const record = current.declaration
    const graph: object[] = []
    if (home) {
      graph.push({
        '@type': 'WebSite', '@id': siteId, url: origin + '/', name: pl.name,
        description: current.description, inLanguage: 'pl-PL',
      })
    } else {
      const trail = [{ name: pl.home, item: origin + '/' }]
      if (record) trail.push({ name: pl.listing.title, item: origin + '/rejestr' })
      trail.push({ name: record?.title ?? current.title, item: url.value })
      graph.push({
        '@type': 'BreadcrumbList', '@id': url.value + '#breadcrumb',
        itemListElement: trail.map((step, index) => ({ '@type': 'ListItem', position: index + 1, ...step })),
      })
    }
    graph.push({
      '@type': current.type || 'WebPage', '@id': url.value + '#webpage', url: url.value,
      name: current.title, description: current.description, inLanguage: 'pl-PL',
      isPartOf: { '@id': siteId },
      breadcrumb: home ? undefined : { '@id': url.value + '#breadcrumb' },
      datePublished: record?.published_at,
      identifier: record?.code,
      about: record ? { '@type': 'CreativeWork', name: record.title, genre: pl.fields[record.category] } : undefined,
      mainEntity: current.entries?.length ? {
        '@type': 'ItemList',
        itemListElement: current.entries.map((entry, index) => ({
          '@type': 'ListItem', position: index + 1, name: entry.title, url: origin + '/d/' + entry.code,
        })),
      } : undefined,
    })

    // Public titles and descriptions can contain HTML, including a closing script tag.
    const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c')
    return {
      link: [{ rel: 'canonical', href: url.value }],
      script: [{ key: 'public-page', type: 'application/ld+json', innerHTML: json }],
    }
  })
}
