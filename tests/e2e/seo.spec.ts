import { expect, test } from '@playwright/test'

const paths = ['/', '/o-projekcie', '/deklaracja', '/narzedzie', '/rejestr', '/dla-mediow', '/materialy', '/partnerzy', '/regulamin', '/polityka-prywatnosci']

test.describe('server-rendered search metadata', () => {
  test.use({ javaScriptEnabled: false })

  test('exposes clean public URLs, distinct snippets and structured data without JavaScript', async ({ page, baseURL }) => {
    const titles = new Set<string>()
    const descriptions = new Set<string>()
    for (const path of paths) {
      const result = await page.goto(path + '?utm_source=test', { waitUntil: 'domcontentloaded' })
      expect(result?.status()).toBe(200)
      await expect(page.locator('h1')).toHaveCount(1)
      await expect(page.locator('img:not([alt]), img:not([width]), img:not([height])')).toHaveCount(0)
      const canonical = baseURL + path
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', canonical)
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical)
      await expect(page.locator('meta[name=robots]')).not.toHaveAttribute('content', /noindex/)
      const title = await page.title()
      const description = await page.locator('meta[name=description]').getAttribute('content')
      expect(description?.length).toBeGreaterThan(65)
      if (path === '/') {
        await expect(page.locator('.sample img')).toHaveAttribute('alt', 'Przykładowe oznaczenie Znaku Autora z kodem QR prowadzącym do deklaracji twórcy')
        await expect(page.locator('.sample figcaption')).toHaveText('Przykładowe oznaczenie')
      } else if (path === '/deklaracja') {
        expect(title).toBe('Złóż deklarację i pobierz znak z kodem QR | Znak Autora')
        expect(description).toBe('Wypełnij formularz i potwierdź publikację linkiem z e-maila. Bez zakładania konta otrzymasz własny znak z kodem QR.')
      } else if (path === '/dla-mediow') {
        expect(title).toBe('Dla mediów: deklaracje twórców o udziale AI | Znak Autora')
        expect(description).toBe('Znak Autora to publiczny rejestr deklaracji twórców o tym, jak powstały ich dzieła i jaką rolę odegrała AI. Opis projektu, materiały i kontakt dla mediów.')
      }
      expect(title).toContain('Znak Autora')
      titles.add(title)
      descriptions.add(description!)
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', title)
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image')
      const json = await page.locator('script[type="application/ld+json"]').textContent()
      const graph = JSON.parse(json!)['@graph']
      expect(graph).toContainEqual(expect.objectContaining({ url: canonical, description }))
      expect(graph).toContainEqual(expect.objectContaining({ '@type': path === '/' ? 'WebSite' : 'BreadcrumbList' }))
    }
    expect(titles.size).toBe(paths.length)
    expect(descriptions.size).toBe(paths.length)
  })

  test('excludes private operations, filters, internal searches, missing pages and APIs', async ({ page, request }) => {
    for (const path of ['/edycja', '/potwierdz', '/zglos-naruszenie', '/rejestr?kategoria=film', '/rejestr?q=test']) {
      const result = await page.goto(path, { waitUntil: 'domcontentloaded' })
      expect(result?.status()).toBe(200)
      await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
      await expect(page.locator('link[rel=canonical],script[type="application/ld+json"]')).toHaveCount(0)
      if (!path.includes('?')) expect(result?.headers()['x-robots-tag']).toContain('noindex')
    }
    for (const path of ['/d/ZA-000000000000', '/rejestr?strona=999999', '/missing-seo-page']) {
      expect((await page.goto(path))?.status()).toBe(404)
      await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
    }
    expect((await request.get('/api/registry')).headers()['x-robots-tag']).toContain('noindex')
  })
})

test('links valid XML from robots and redirects duplicate paths without losing query parameters', async ({ request, page, baseURL }) => {
  for (const file of ['/robots.txt', '/sitemap.xml']) {
    expect((await request.head(file)).status()).toBe(200)
    expect((await request.post(file)).status()).toBe(405)
  }
  const robots = await request.get('/robots.txt')
  expect(robots.status()).toBe(200)
  expect(robots.headers()['content-type']).toContain('text/plain')
  expect(await robots.text()).toContain('Sitemap: ' + baseURL + '/sitemap.xml')
  const map = await request.get('/sitemap.xml')
  expect(map.status()).toBe(200)
  expect(map.headers()['content-type']).toContain('application/xml')
  const urls = await page.evaluate(xml => {
    const doc = new DOMParser().parseFromString(xml, 'application/xml')
    if (doc.querySelector('parsererror') || doc.documentElement.namespaceURI !== 'http://www.sitemaps.org/schemas/sitemap/0.9') {
      throw new Error('Bad sitemap XML')
    }
    return Array.from(doc.querySelectorAll('url'), entry => {
      const date = entry.querySelector('lastmod')?.textContent ?? ''
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))) throw new Error('Bad sitemap date')
      return entry.querySelector('loc')!.textContent!
    })
  }, await map.text())
  expect(urls.slice(0, paths.length)).toEqual(paths.map(path => baseURL + path))
  expect(new Set(urls).size).toBe(urls.length)
  for (const url of urls.slice(paths.length)) {
    expect(url.startsWith(baseURL + '/d/')).toBe(true)
    expect(url).toMatch(/\/d\/ZA-[A-F0-9]{12}$/)
  }
  expect((await request.get('/sitemap.xml?part=0')).status()).toBe(404)
  const faq = await request.get('/faq', { maxRedirects: 0 })
  expect(faq.status()).toBe(301)
  expect(faq.headers().location).toBe(baseURL + '/o-projekcie#pytania')
  await page.goto('/faq')
  await expect(page).toHaveURL(baseURL + '/o-projekcie#pytania')
  await expect(page.locator('#pytania')).toBeVisible()
  const redirect = await request.get('/rejestr/?kategoria=film', { maxRedirects: 0 })
  expect(redirect.status()).toBe(308)
  expect(redirect.headers().location).toBe(baseURL + '/rejestr?kategoria=film')
})

test('keeps the first render light and the menu usable after returning home', async ({ page, isMobile }) => {
  await page.goto('/?utm_source=test')
  await expect(page.locator('script[src], link[rel="modulepreload"], link[rel="stylesheet"]')).toHaveCount(0)
  const picture = page.locator('.hero img')
  await picture.evaluate(async image => (image as HTMLImageElement).decode())
  expect(await picture.evaluate(image => (image as HTMLImageElement).currentSrc)).toMatch(/\.avif$/)
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready
    return performance.getEntriesByType('resource').filter(entry => entry.name.endsWith('.woff2')).length
  })
  expect(fonts).toBeLessThanOrEqual(3)

  await page.locator('.hero a[href="/deklaracja"]').click()
  await expect(page.locator('#description')).toBeVisible()
  await page.locator('.masthead .brand').click()
  await expect(picture).toBeVisible()
  if (isMobile) await page.locator('.menu-button').tap()
  await page.locator('.project-toggle').click()
  await expect(page.locator('#project-links')).toBeVisible()
})
