import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test'
import { createHash, randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'

const contactEmail = 'info@andrzejsobczyk.pl'
const contactHref = 'mailto:' + contactEmail

const expectedCategories = [
  ['literatura', 'Literatura'],
  ['dziennikarstwo', 'Dziennikarstwo i publicystyka'],
  ['copywriting', 'Tekst i copywriting'],
  ['fotografia', 'Fotografia'],
  ['grafika', 'Grafika i ilustracja'],
  ['sztuki-wizualne', 'Malarstwo i sztuki wizualne'],
  ['muzyka', 'Muzyka'],
  ['podcast', 'Podcast i audio'],
  ['film', 'Film i wideo'],
  ['oprogramowanie', 'Aplikacja i oprogramowanie'],
  ['gra', 'Gra'],
  ['design', 'Design i projektowanie'],
  ['rekodzielo', 'Rękodzieło i rzemiosło'],
  ['strona-internetowa', 'Strona internetowa'],
  ['inne', 'Inne'],
] as const
const labels = expectedCategories.map(([, label]) => label)

async function checkMark(page: Page, file: Buffer, format: string, url: string) {
  let bytes = file
  if (format === 'svg') {
    const source = file.toString()
    expect(source).toContain('viewBox="0 0 37 44.75"')
    expect(source).not.toContain('Dzieło')
    expect(source).toContain('href="' + url + '"')
    const target = new URL(url)
    expect(source).toContain('<title>' + target.host + target.pathname + '</title>')
    const rendered = await page.evaluate(async (data) => {
      const image = new Image()
      image.src = 'data:image/svg+xml;base64,' + data
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth / 2
      canvas.height = image.naturalHeight / 2
      canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
      return canvas.toDataURL().split(',')[1]!
    }, file.toString('base64'))
    bytes = Buffer.from(rendered, 'base64')
  }
  const { data, width, height } = PNG.sync.read(bytes)
  expect([width, height]).toEqual(format === 'svg' ? [444, 537] : [1776, 2148])
  expect(jsQR(new Uint8ClampedArray(data), width, height)?.data).toBe(url)

  // Both ends of the address must be visible below the original slogan.
  const row = Math.round(height * 40 / 44.75)
  const columns = new Set<number>()
  for (let i = row * width; i < width * height; i++) {
    if (data[i * 4]! < 128 && data[i * 4 + 3]! > 128) columns.add(i % width)
  }
  expect(Math.min(...columns) / width).toBeCloseTo(4 / 37, 1)
  expect(Math.max(...columns) / width).toBeCloseTo(33 / 37, 1)
}

async function filterByCategory(page: Page, id: string) {
  const dropdown = page.locator('#registry-category')
  if (await dropdown.isVisible()) await dropdown.selectOption(id)
  else await page.locator('.filters a[href$="kategoria=' + id + '"]').click()
  await expect.poll(() => new URL(page.url()).searchParams.get('kategoria')).toBe(id)
}

async function mailbox(request: APIRequestContext, email: string, count = 1) {
  const receive = async () => (await (await request.get('http://127.0.0.1:3976/mailbox?email=' + encodeURIComponent(email))).json()) as { text: string, html: string }[]
  await expect.poll(async () => (await receive()).length).toBe(count)
  const message = (await receive())[count - 1]!
  const verify = message.text.match(/https?:\/\/[^\s]+\/potwierdz#[a-z]+\.[a-f0-9]{64}/)![0]
  const edit = message.text.match(/https?:\/\/[^\s]+\/edycja#[a-f0-9]{64}/)![0]
  const code = message.text.match(/ZA-[A-F0-9]{12}/)![0]
  expect(message.html).toContain(edit)
  expect(message.html).toContain(verify)
  return { verify, edit, code }
}

test('keeps the protocol visible while typing, pasting and clearing an optional work URL', async ({ page }) => {
  await page.goto('/deklaracja')
  // Wait for the client-only editor above the URL field to finish shifting the layout.
  await expect(page.locator('#description')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const prefix = page.locator('#link-prefix')
  const address = page.locator('#link')
  await expect(prefix).toHaveText('https://')
  await prefix.click()
  await expect(address).toBeFocused()
  await address.pressSequentially('example.org/work')
  await expect(prefix).toBeVisible()
  await expect(address).toHaveValue('example.org/work')
  await address.fill('https://example.org/work')
  await expect(address).toHaveValue('example.org/work')
  await address.fill('http://example.org/art?size=large#photo')
  await expect(prefix).toHaveText('http://')
  await expect(address).toHaveValue('example.org/art?size=large#photo')
  await address.clear()
  await expect(prefix).toHaveText('https://')
  await address.fill('https://example.org/' + 'a'.repeat(120))
  await address.press('End')
  await expect(prefix).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  for (const invalid of ['bad address', 'ftp://example.org', 'https://user:pass@example.org']) {
    await address.fill(invalid)
    expect(await address.evaluate(input => (input as HTMLInputElement).checkValidity())).toBe(false)
  }
  await address.clear()
  await expect(address).toHaveValue('')
  expect(await address.evaluate(input => (input as HTMLInputElement).checkValidity())).toBe(true)
  await expect(page.locator('.draft-note')).toHaveCount(0)
})

test('publish and edit with the original email only, without public access requests', async ({ page, baseURL }, testInfo) => {
  test.setTimeout(80000)
  const title = 'Swallow sketch ' + testInfo.project.name
  const email = 'private-' + testInfo.project.name + '@example.org'
  await page.goto('/deklaracja')
  expect((await page.content()).includes('http://127.0.0.1:3976')).toBe(true)
  await page.locator('#author').fill('Studio Z')
  await page.locator('#email').fill(email)
  await page.locator('#title').fill(title)
  await page.locator('#category').selectOption({ label: 'Strona internetowa' })
  await page.locator('#description').fill('Dry ink on handmade paper.')
  await page.locator('#link').fill('example.org/art')
  await page.locator('input[value="assisted"]').check()
  await page.locator('button[type="submit"]').click()
  await expect(page).toHaveURL(/\/deklaracja$/)
  await page.locator('input[name="consent"]').check()
  await page.locator('button[type="submit"]').click()
  await expect(page.locator('input[name="terms"]')).toBeVisible()
  await page.locator('input[name="terms"]').check()
  await page.locator('button[type="submit"]').click()
  await expect(page.locator('section[role="status"]')).toContainText(email)
  const { verify, edit, code: pendingCode } = await mailbox(page.request, email)
  expect(verify).toBeTruthy()
  expect((await page.request.get('/api/registry/' + pendingCode)).status()).toBe(404)
  expect((await page.request.get('/api/marks/' + pendingCode)).status()).toBe(404)
  expect((await page.request.get('/znak/' + pendingCode + '.svg')).status()).toBe(404)
  expect((await (await page.request.get('/api/registry?q=' + pendingCode)).json()).total).toBe(0)
  expect((await page.request.get(verify)).status()).toBe(200)
  expect((await page.request.get('/api/registry/' + pendingCode)).status()).toBe(404)
  await page.goto(verify)
  await expect(page).toHaveURL(/\/d\/ZA-[A-F0-9]{12}$/)
  const entryUrl = page.url()
  const code = entryUrl.split('/').pop()!
  await expect(page.locator('h1')).toHaveText(title)
  await expect(page.locator('article a[target="_blank"]')).toHaveAttribute('href', 'https://example.org/art')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', entryUrl)
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', entryUrl)
  await expect(page.locator('.success')).toBeVisible()
  await expect(page.locator('.badge-panel').locator('h2, .downloads a')).toHaveText([
    'Pobierz znak z kodem QR', 'Pobierz SVG', 'Pobierz PNG', 'Umieść znak na swojej stronie',
  ])
  expect(await page.content()).not.toContain(email)
  await expect(page.locator('.detail form, .detail details, #owner-email')).toHaveCount(0)
  await expect(page.locator('.detail .report-link a')).toHaveAttribute('href', '/zglos-naruszenie?kod=' + code)
  const retired = await page.request.post('/api/ownership', {
    headers: { origin: baseURL! }, data: { action: 'recover', code, email },
  })
  expect(retired.status()).toBe(422)
  const details = await page.request.get('/api/registry/' + code)
  expect(await details.text()).not.toContain(email)
  await page.context().grantPermissions(['clipboard-write', 'clipboard-read'], { origin: baseURL })
  const snippet = page.locator('.code-field textarea')
  const embed = (size: number) => '<a href="' + entryUrl + '"><img src="' + baseURL + '/znak/' + code
    + '.svg" alt="Znak Autora — deklaracja twórcy o udziale AI" width="' + size + '"></a>'
  await expect(snippet).toHaveValue(embed(160))
  for (const size of [120, 220, 160]) {
    await page.getByRole('button', { name: size + ' px' }).click()
    await expect(snippet).toHaveValue(embed(size))
    await expect(page.locator('.embed img')).toHaveAttribute('width', String(size))
    await page.locator('.copy-code').click()
    await expect(page.locator('.copy-code')).toHaveText('Kod skopiowany')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(embed(size))
  }
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  const external = await page.context().browser()!.newPage({ javaScriptEnabled: false })
  try {
    // Load a real second origin so the browser knows both servers are on loopback.
    await external.goto('http://127.0.0.1:3976/ready')
    await external.setContent('<!doctype html>' + copied)
    await expect(external.locator('a > img')).toHaveJSProperty('naturalWidth', 888)
    await external.locator('img').click()
    await expect(external).toHaveURL(entryUrl)
    await expect(external.locator('h1')).toHaveText(title)
    const invitation = external.getByRole('region', { name: 'Ty też tworzysz?' })
    await expect(invitation).toBeVisible()
    await expect(invitation.getByRole('link', { name: 'Zobacz, jak to działa' })).toHaveAttribute('href', '/o-projekcie')
    await invitation.getByRole('link', { name: 'Złóż deklarację' }).click()
    await expect(external).toHaveURL(baseURL + '/deklaracja')
    await expect(external.locator('#author')).toBeVisible()
  } finally {
    await external.close()
  }
  expect(await (await page.request.get('/znak/' + code + '.svg')).text()).toContain(code)
  await expect(page.locator('.downloads')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Umieść znak na swojej stronie' })).toBeVisible()
  for (const extension of ['svg', 'png']) {
    const download = page.waitForEvent('download')
    await page.locator('.downloads').getByText(new RegExp(extension, 'i')).click()
    const file = await download
    expect(file.suggestedFilename()).toBe(code + '.' + extension)
    const bytes = await readFile(await file.path())
    await checkMark(page, bytes, extension, entryUrl)
    const hosted = await page.request.get('/znak/' + code + '.' + extension)
    expect((await hosted.body()).equals(bytes)).toBe(true)
  }
  await page.goto('/rejestr')
  await expect(page.locator('.examples article')).toHaveCount(expectedCategories.length)
  await expect(page.locator('.example-label span')).toHaveText(labels.map(() => 'Przykład'))
  await expect(page.locator('.examples a[href^="/d/"]')).toHaveCount(0)
  await page.locator('[name="q"]').fill(code)
  await page.locator('.search button').click()
  await expect(page.locator('.entries li')).toHaveCount(1)
  await expect(page.locator('.result-count')).toHaveText('1 wpis')
  await expect(page.locator('.examples')).toHaveCount(0)
  await filterByCategory(page, 'fotografia')
  await expect(page.locator('.result-count')).toHaveText('0 wpisów')
  await expect(page.locator('.empty')).toBeVisible()
  await filterByCategory(page, 'strona-internetowa')
  await expect(page.locator('.filters .selected')).toHaveText('Strona internetowa')
  await expect(page.locator('.entries .entry-category')).toHaveText('Strona internetowa')
  await page.locator('.entries').getByText(title, { exact: true }).click()
  await expect(page).toHaveURL(entryUrl)
  await page.reload()
  await expect(page.locator('h1')).toHaveText(title)
  await expect(page.locator('.success')).toHaveCount(0)
  const opening = page.waitForResponse(response => response.url().endsWith('/api/ownership') && response.request().method() === 'POST')
  await page.goto(edit)
  const opened = await (await opening).json()
  expect(Object.keys(opened)).toEqual(['entry'])
  expect(opened.entry).not.toHaveProperty('email')
  await expect(page.locator('#author')).toHaveValue('Studio Z')
  await expect(page.locator('#link-prefix')).toHaveText('https://')
  await expect(page.locator('#link')).toHaveValue('example.org/art')
  await expect(page.locator('#category')).toHaveValue('strona-internetowa')
  await expect(page).toHaveURL(baseURL + '/edycja')
  await expect(page.locator('#email, input[type="email"]')).toHaveCount(0)
  expect(await page.content()).not.toContain(email)
  await page.locator('#author').fill('Revised author')
  await page.locator('#title').fill('Revised title')
  await expect(page.locator('#category option:not([value=""])')).toHaveText(labels)
  await page.locator('#category').selectOption('oprogramowanie')
  await page.locator('#description').fill('Notes')
  await page.locator('#link').fill('https://example.org/other')
  await page.locator('input[value="human"]').check()
  await page.locator('[name="consent"]').check()
  await page.locator('[name="terms"]').check()
  await page.locator('.declaration button[type="submit"]').click()
  await expect(page).toHaveURL(entryUrl)
  await expect(page.locator('h1')).toHaveText('Revised title')
  await expect(page.locator('.detail dd').first()).toHaveText('Aplikacja i oprogramowanie')
  await expect(page.locator('.byline')).toHaveText('Revised author')
  await expect(page.locator('.description')).toHaveText('Notes')
  await expect(page.locator('article a[target="_blank"]')).toHaveAttribute('href','https://example.org/other')
  await page.goto(edit)
  await expect(page.locator('#title')).toHaveValue('Revised title')
  await page.locator('#title').fill('Revised again')
  await page.locator('#category').selectOption('strona-internetowa')
  await page.locator('[name="consent"]').check()
  await page.locator('[name="terms"]').check()
  await page.locator('.declaration button[type="submit"]').click()
  await expect(page).toHaveURL(entryUrl)
  await expect(page.locator('h1')).toHaveText('Revised again')
  await expect(page.locator('.detail dd').first()).toHaveText('Strona internetowa')
  expect((await mailbox(page.request, email)).edit).toBe(edit)
})

test('blocks email changes, allows long edits and revokes access upon deletion', async ({ page, baseURL }, testInfo) => {
  const email = 'long-edit-' + testInfo.project.name + '@example.org'
  const headers = { origin: baseURL! }
  const form = {
    title: 'Before editing ' + testInfo.project.name, author: 'Creator', category: 'fotografia',
    method: 'human', consent: true, termsAccepted: true, termsVersion: '2026-12-25',
  }
  const unsafe = { type: 'text', text: 'Notes', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] }
  for (const node of [unsafe, { type: 'image' }, { type: 'text', text: 'Mismatched' }]) {
    const descriptionDoc = { type: 'doc', content: [{ type: 'paragraph', content: [node] }] }
    const invalid = await page.request.post('/api/registry', {
      headers, data: { ...form, email, requestId: crypto.randomUUID(), description: 'Notes', descriptionDoc },
    })
    expect(invalid.status()).toBe(422)
  }
  const submitted = await page.request.post('/api/registry', {
    headers, data: { ...form, email, requestId: crypto.randomUUID() },
  })
  expect(submitted.status()).toBe(202)
  const { verify, edit, code } = await mailbox(page.request, email)
  const entryUrl = baseURL + '/d/' + code
  const sitemap = async () => (await page.request.get('/sitemap.xml')).text()
  const imageUrl = baseURL + '/og/' + code + '/image.png'
  expect((await page.request.get(imageUrl)).status()).toBe(404)
  expect(await sitemap()).not.toContain(code)
  await page.goto(verify)
  await expect(page).toHaveURL(entryUrl)
  const record = await (await page.request.get('/api/registry/' + code)).json()
  const published = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' }).format(new Date(record.published_at))
  expect(await sitemap()).toContain('<loc>' + entryUrl + '</loc><lastmod>' + published + '</lastmod>')
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', imageUrl)
  await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute('content', '„' + form.title + '” — Creator. Znak Autora z kodem QR do deklaracji ' + code + '.')
  const cover = await page.request.get(imageUrl)
  expect(cover.status()).toBe(200)
  expect((await page.request.head(imageUrl)).status()).toBe(200)
  expect((await page.request.post(imageUrl)).status()).toBe(405)
  expect(cover.headers()['content-type']).toContain('image/png')
  const original = await cover.body()
  const { data, width, height } = PNG.sync.read(original)
  expect([width, height]).toEqual([1200, 630])
  expect(jsQR(new Uint8ClampedArray(data), width, height)?.data).toBe(entryUrl)
  const graph = await page.locator('script[type="application/ld+json"]').textContent()
  expect(JSON.parse(graph!)['@graph']).toContainEqual(expect.objectContaining({ identifier: code, url: entryUrl }))
  expect(graph).not.toContain(email)
  const token = new URL(edit).hash.slice(1)
  const other = 'changed-' + testInfo.project.name + '@example.org'
  const change = await page.request.post('/api/ownership', {
    headers, data: { action: 'save', token, form: { ...form, email: other } },
  })
  expect(change.status()).toBe(422)
  const transfer = await page.request.post('/api/ownership', {
    headers, data: { action: 'confirm', purpose: 'transfer', token },
  })
  expect(transfer.status()).toBe(422)
  expect(await (await page.request.get('http://127.0.0.1:3976/mailbox?email=' + encodeURIComponent(other))).json()).toEqual([])
  await page.clock.install()
  await page.goto(edit)
  await expect(page.locator('#category')).toHaveValue('fotografia')
  await expect(page.locator('input[value="human"]')).toBeChecked()
  await page.locator('#title').fill('Saved after an hour')
  await page.clock.fastForward(60 * 60 * 1000)
  await expect(page.locator('#title')).toHaveValue('Saved after an hour')
  await page.locator('[name="consent"]').check()
  await page.locator('[name="terms"]').check()
  await page.locator('.declaration button[type="submit"]').click()
  await expect(page).toHaveURL(entryUrl)
  await expect(page.locator('h1')).toHaveText('Saved after an hour')
  const revised = await page.request.get(imageUrl)
  expect(revised.status()).toBe(200)
  expect((await revised.body()).equals(original)).toBe(false)
  await page.goto(edit)
  await expect(page.locator('#email')).toHaveCount(0)
  await page.locator('.remove-link').click()
  await expect(page.locator('.remove-confirm')).toBeDisabled()
  await page.locator('#delete-code').fill(code)
  await page.locator('.remove-confirm').click()
  await expect(page.locator('.private-panel a[href="/rejestr"]')).toBeVisible()
  expect((await page.request.get('/api/registry/' + code)).status()).toBe(404)
  expect((await page.request.get('/api/marks/' + code)).status()).toBe(404)
  expect(await (await page.request.get('/znak/' + code + '.svg')).text()).toContain('Deklaracja nieaktywna')
  expect((await page.request.get(imageUrl)).status()).toBe(404)
  expect((await page.goto(entryUrl))?.status()).toBe(404)
  expect(await sitemap()).not.toContain(code)
  await page.goto(edit)
  await expect(page.locator('.private-panel a[href^="mailto:"]')).toHaveAttribute('href', contactHref)
  await expect(page.locator('.declaration, #author, #email')).toHaveCount(0)
  expect((await mailbox(page.request, email)).edit).toBe(edit)
})

test('preserves the original palette with automatic darkening enabled', async ({ page }) => {
  const session = await page.context().newCDPSession(page)
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/deklaracja')
  const intro = page.locator('.page-intro')
  const light = await intro.screenshot()

  await page.emulateMedia({ colorScheme: 'dark' })
  await session.send('Emulation.setAutoDarkModeOverride', { enabled: true })
  await page.reload()
  await expect(page.locator('html')).not.toHaveClass(/\bdark\b/)
  await expect(page.locator('#author')).toHaveCSS('color-scheme', /^(only light|light only)$/)
  const dark = await intro.screenshot()
  expect(dark.equals(light)).toBe(true)
})

test('loads the main navigation, FAQ and a genuine 404 at mobile and desktop widths', async ({ page, baseURL }) => {
  await page.goto('/')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', baseURL + '/')
  const menu = page.locator('.menu-button')
  if (await menu.isVisible()) await menu.click()
  const project = page.locator('#navigation').getByRole('button', { name: 'O projekcie' })
  await project.click()
  await page.locator('#navigation').getByRole('link', { name: 'Poznajmy się' }).click()
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', baseURL + '/o-projekcie')
  const founder = page.locator('#od-pomyslodawcy')
  await expect(founder.locator('h2')).toHaveText('Od pomysłodawcy…')
  const portrait = founder.getByRole('img', { name: 'Andrzej Sobczyk, pomysłodawca Znaku Autora' })
  await portrait.scrollIntoViewIfNeeded()
  await portrait.evaluate((image: HTMLImageElement) => image.decode())
  await expect(founder.getByRole('link', { name: 'współtwórcą wraz z AI' })).toHaveAttribute('href', '/d/ZA-7B2D65193456')
  await expect(page.locator('#od-pomyslodawcy + #pytania')).toHaveCount(1)
  const first = page.locator('details').first()
  await first.locator('summary').click()
  await expect(first.locator('p')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const response = await page.goto('/d/ZA-000000000000')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('region', { name: 'Ty też tworzysz?' })).toHaveCount(0)
})

test('protects private requests and handles a failed mail provider', async ({ request, baseURL }, testInfo) => {
  const form = {
    requestId: crypto.randomUUID(), title: 'Undelivered ' + testInfo.project.name, author: 'Creator',
    email: 'reject-' + testInfo.project.name + '@example.org', category: 'inne',
    description: '', link: '', method: 'human', consent: true, termsAccepted: true, termsVersion: '2026-12-25',
  }
  const headers = { origin: baseURL! }
  expect((await request.post('/api/registry', { data: form, headers: { origin: 'https://other.invalid' } })).status()).toBe(403)
  expect((await request.post('/api/registry', { data: { ...form, termsVersion: undefined }, headers })).status()).toBe(422)
  expect((await request.post('/api/registry', { data: { ...form, termsAccepted: false }, headers })).status()).toBe(422)
  for (let attempt = 0; attempt < 2; attempt++) {
    expect((await request.post('/api/registry', { data: form, headers })).status()).toBe(503)
  }
  expect((await (await request.get('/api/registry?q=' + encodeURIComponent(form.title))).json()).total).toBe(0)
  const invalid = await request.post('/api/ownership', { headers, data: { action: 'open', token: 'a'.repeat(64) } })
  expect(invalid.status()).toBe(410)
  expect(await invalid.text()).not.toContain('a'.repeat(64))
})

test('links the legal documents before any submission', async ({ page }) => {
  await page.goto('/deklaracja')
  await expect(page.locator('.declaration a[href="/regulamin"]')).toBeVisible()
  await expect(page.locator('.declaration a[href="/polityka-prywatnosci"]')).toBeVisible()
  for (const path of ['/regulamin', '/polityka-prywatnosci']) {
    await page.goto(path)
    await expect(page.locator('.legal h1')).toBeVisible()
    const contacts = page.locator('.legal a[href^="mailto:"]')
    await expect(contacts).toHaveCount(path === '/regulamin' ? 2 : 1)
    for (const link of await contacts.all()) {
      await expect(link).toHaveText(contactEmail)
      await expect(link).toHaveAttribute('href', contactHref)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('keeps the complete draft through back navigation and reload, then resends the original links', async ({ page, baseURL }, testInfo) => {
  test.setTimeout(60000)
  const email = 'draft-' + testInfo.project.name + '@example.org'
  const story = 'My story. '.repeat(130)
  const input = { author: 'Draft author', email, title: 'Draft work', description: story, link: 'example.org/studio' }
  const headers = { origin: baseURL! }
  await page.goto('/deklaracja')
  for (const [field, value] of Object.entries(input)) await page.locator('#' + field).fill(value)
  await page.locator('#category').selectOption('podcast')
  await page.locator('[value="collaboration"]').check()
  await page.locator('[name="consent"]').check()
  await page.locator('[name="terms"]').check()
  const editor = page.locator('#description')
  await expect(editor).toHaveAccessibleName(/Opowiedz o swojej pracy/)
  const tool = (name: string) => page.locator('.story-editor').getByRole('button', { name, exact: true })
  await editor.press('Control+a')
  await tool('Pogrubienie').click()
  await tool('Kursywa').click()
  await tool('Link').click()
  await page.locator('#description-url').fill('javascript:alert(1)')
  await tool('Dodaj link').click()
  await expect(page.locator('.link-editor [role="alert"]')).toBeVisible()
  await page.locator('#description-url').fill('example.org/story')
  await tool('Dodaj link').click()
  await tool('Lista punktowana').click()
  await expect(editor.locator('ul li strong')).toHaveText(story)
  await tool('Akapit').click()
  await expect(editor.locator('ul')).toHaveCount(0)
  await tool('Lista numerowana').click()
  await expect(page.locator('#description-count')).toContainText('1300 / 3000')
  async function checkDraft() {
    for (const [field, value] of Object.entries(input)) {
      if (field !== 'description') await expect(page.locator('#' + field)).toHaveValue(value)
    }
    await expect(editor.locator('ol li strong')).toHaveText(story)
    await expect(editor.locator('em')).toHaveText(story)
    await expect(editor.locator('a')).toHaveAttribute('href', 'https://example.org/story')
    await expect(page.locator('#link-prefix')).toHaveText('https://')
    await expect(page.locator('#category')).toHaveValue('podcast')
    for (const control of ['[value="collaboration"]','[name="consent"]','[name="terms"]']) {
      await expect(page.locator(control)).toBeChecked()
    }
  }
  for (const path of ['/regulamin', '/polityka-prywatnosci']) {
    await page.locator('.declaration a[href="' + path + '"]').click()
    await expect(page).toHaveURL(baseURL + path)
    await page.goBack()
    await checkDraft()
  }
  await page.reload()
  await checkDraft()
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(email)
  const response = page.waitForResponse(r => r.url().endsWith('/api/registry') && r.request().method() === 'POST')
  await page.locator('.declaration button[type="submit"]').click()
  const submitted = await response
  expect(submitted.status()).toBe(202)
  expect(submitted.request().postDataJSON().link).toBe('https://example.org/studio')
  expect(await submitted.json()).toEqual({ pending: true })
  const { requestId } = submitted.request().postDataJSON()
  await expect(page.locator('.entry-preview h2')).toHaveText(input.title)
  await expect(page.locator('.preview-description ol li strong')).toHaveText(story)
  await expect(page.locator('.preview-description a')).toHaveAttribute('href', 'https://example.org/story')
  await expect(page.locator('.entry-preview .entry-category')).toHaveText('Podcast i audio')
  await expect(page.locator('.entry-preview')).not.toContainText(email)
  await expect(page.locator('.private-panel')).toContainText('kod deklaracji')
  expect(await page.evaluate(() => sessionStorage.getItem('za.declaration.draft.v1'))).toBeNull()
  const first = await mailbox(page.request, email)
  const resendRoute = '/api/registry/resend'
  expect((await page.request.post(resendRoute, { headers, data: { requestId, email: 'other@example.org' } })).status()).toBe(422)
  const button = page.getByRole('button', { name: 'Wyślij link ponownie' })
  await button.click()
  await expect(page.locator('.private-panel .success')).toBeVisible()
  await expect(button).toBeDisabled()
  const second = await mailbox(page.request, email, 2)
  expect(second).toEqual(first)
  expect((await page.request.post(resendRoute, { headers, data: { requestId } })).status()).toBe(429)
  expect((await page.request.get('/api/registry/' + first.code)).status()).toBe(404)
  await page.goto(first.verify)
  await expect(page.locator('h1')).toHaveText(input.title)
  await page.reload()
  await expect(page.locator('.description ol li strong')).toHaveText(story)
  await expect(page.locator('.description em')).toHaveText(story)
  await expect(page.locator('.description a')).toHaveAttribute('rel', 'noopener noreferrer nofollow ugc')
  await expect(page.locator('meta[name="description"]')).not.toHaveAttribute('content', /https:|<ol>|bulletList/)
  expect((await page.request.post(resendRoute, { headers, data: { requestId } })).status()).toBe(410)
  await page.goto(second.edit)
  await expect(page.locator('#title')).toHaveValue(input.title)
  await expect(editor.locator('ol li a')).toHaveAttribute('href', 'https://example.org/story')
  await editor.press('Control+a')
  await tool('Link').click()
  await tool('Usuń link').click()
  await expect(editor.locator('a')).toHaveCount(0)
  await page.locator('input[name="consent"]').check()
  await page.locator('input[name="terms"]').check()
  await page.locator('.declaration button[type="submit"]').click()
  await expect(page.locator('.description ol li strong')).toHaveText(story)
  await expect(page.locator('.description a')).toHaveCount(0)
  await page.goto('/deklaracja')
  await expect(page.locator('#email')).toHaveValue('')
  await expect(page.locator('[name="terms"]')).not.toBeChecked()
})

test('adds and updates links at the cursor and keeps the editor within its text budget', async ({ page }) => {
  await page.goto('/deklaracja')
  const field = page.locator('#description')
  const editor = page.locator('.story-editor')
  const link = editor.getByRole('button', { name: 'Link', exact: true })
  await link.click()
  await page.locator('#description-url').fill('example.org')
  await page.locator('#description-link-label').fill('Portfolio')
  await page.locator('#description-link-label').press('Enter')
  await expect(field.locator('a')).toHaveText('Portfolio')
  await field.press('End')
  await field.pressSequentially(' and more')
  await expect(field.locator('a')).toHaveText('Portfolio')
  await field.locator('a').click()
  await field.press('Control+k')
  await page.locator('#description-url').fill('https://example.org/books')
  await editor.getByRole('button', { name: 'Zapisz link' }).click()
  await expect(field.locator('a')).toHaveAttribute('href', 'https://example.org/books')
  await field.fill('a'.repeat(3000))
  await field.press('End')
  await field.press('b')
  await expect(field).toHaveText('a'.repeat(3000))
  await expect(editor.getByRole('alert')).toContainText('3000')
  await field.press('Backspace')
  await expect(page.locator('#description-count')).toContainText('2999 / 3000')
  page.once('dialog', dialog => dialog.accept())
  await page.locator('.draft-note button').click()
  await expect(field).toHaveText('')
  await field.press('Control+z')
  await expect(field).toHaveText('')
  expect(await page.evaluate(() => sessionStorage.getItem('za.declaration.draft.v1'))).toBeNull()
})

test('drops outdated acceptance without losing draft text and clears a draft on request', async ({ page }) => {
  await page.goto('/deklaracja')
  await page.locator('#author').fill('Writer')
  await page.locator('[name="terms"]').check()
  await page.locator('[name="consent"]').check()
  await page.evaluate(() => {
    const key = 'za.declaration.draft.v1'
    sessionStorage.setItem(key, JSON.stringify({ ...JSON.parse(sessionStorage.getItem(key)!), termsVersion: 'older' }))
  })
  await page.reload()
  await expect(page.locator('#author')).toHaveValue('Writer')
  await expect(page.locator('[name="consent"]')).not.toBeChecked()
  await expect(page.locator('[name="terms"]')).not.toBeChecked()
  page.once('dialog', dialog => dialog.accept())
  await page.locator('.draft-note button').click()
  await expect(page.locator('#author')).toHaveValue('')
  await page.reload()
  await expect(page.locator('#author')).toHaveValue('')
})

test('reports a published declaration privately with its code and an idempotent receipt', async ({ page, baseURL }, testInfo) => {
  const headers = { origin: baseURL! }
  const email = 'report-work-' + testInfo.project.name + '@example.org'
  const requestId = crypto.randomUUID()
  const submitted = await page.request.post('/api/registry', {
    headers, data: { requestId, title: 'Reported work', author: 'Author', email, category: 'inne',
      method: 'human', consent: true, termsAccepted: true, termsVersion: '2026-12-25' },
  })
  expect(submitted.status()).toBe(202)
  const { code, verify } = await mailbox(page.request, email)
  const report = { requestId: crypto.randomUUID(), code, details: 'Incorrect attribution ' + testInfo.project.name, goodFaith: true }
  expect((await page.request.post('/api/reports', { headers, data: report })).status()).toBe(410)
  await page.goto(verify)
  await expect(page).toHaveURL(baseURL + '/d/' + code)
  await expect(page.locator('footer a[href*="zglos-naruszenie"]')).toHaveAttribute('href', '/zglos-naruszenie?kod=' + code)
  await page.locator('.detail .report-link a').click()
  await expect(page.locator('#report-code')).toHaveValue(code)
  await expect(page.locator('main a[href^="mailto:"]')).toHaveAttribute('href', contactHref)
  await page.locator('#report-details').fill(report.details)
  await page.locator('#report-email').fill('confidential@example.org')
  await page.locator('#report-name').fill('Reporting artist')
  await page.locator('.report-form button').click()
  await expect(page.locator('[name="goodFaith"]')).toBeVisible()
  await page.locator('[name="goodFaith"]').check()
  const response = page.waitForResponse(r => r.url().endsWith('/api/reports'))
  await page.locator('.report-form button').click()
  const stored = await response
  expect(stored.status()).toBe(201)
  const result = await stored.json()
  expect(result).toEqual({ id: expect.any(String) })
  await expect(page.locator('.private-panel')).toContainText(result.id)
  const repeat = await page.request.post('/api/reports', { headers, data: stored.request().postDataJSON() })
  expect(await repeat.json()).toEqual(result)
  const notifications = async () => (await (await page.request.get('http://127.0.0.1:3976/mailbox?email=' + encodeURIComponent(contactEmail))).json())
    .filter((mail: { text: string }) => mail.text.includes(result.id))
  await expect.poll(async () => (await notifications()).length).toBe(1)
  expect(JSON.stringify(await notifications())).not.toContain('confidential@example.org')
  const listing = await (await page.request.get('/api/registry/' + code)).text()
  expect(listing).not.toContain(report.details)
  expect(listing).not.toContain('confidential@example.org')
  expect((await page.request.post('/api/reports', { headers, data: { ...report, goodFaith: false } })).status()).toBe(422)
  expect((await page.request.post('/api/reports', { headers, data: { ...report, website: 'bot' } })).status()).toBe(422)
  await page.goto('/rejestr')
  await page.locator('footer a[href="/zglos-naruszenie"]').click()
  await expect(page.locator('#report-code')).toHaveValue('')
})

test('a failed resend leaves the first activation usable', async ({ page, baseURL }, testInfo) => {
  const email = 'retry-' + testInfo.project.name + '@example.org'
  const requestId = crypto.randomUUID()
  const headers = { origin: baseURL! }
  const submitted = await page.request.post('/api/registry', {
    headers, data: { requestId, email, title: 'Retry', author: 'Author', method: 'human', category: 'film',
      consent: true, termsAccepted: true, termsVersion: '2026-12-25' },
  })
  expect(submitted.status()).toBe(202)
  const { code, verify } = await mailbox(page.request, email)
  expect((await page.request.post('/api/registry/resend', { headers, data: { requestId } })).status()).toBe(503)
  await page.goto(verify)
  await expect(page).toHaveURL(baseURL + '/d/' + code)
})

test('shows identical ordered categories on forms, filters and fictional examples', async ({ page }) => {
  test.setTimeout(60000)
  await page.goto('/deklaracja')
  const options = page.locator('#category option:not([value=""])')
  await expect(options).toHaveText(labels)
  expect(await options.evaluateAll(items => items.map(item => (item as HTMLOptionElement).value)))
    .toEqual(expectedCategories.map(([id]) => id))
  await page.goto('/rejestr')
  await expect(page.locator('.filters a:not(:first-child)')).toHaveText(labels)
  await expect(page.locator('#registry-category option:not([value=""])')).toHaveText(labels)
  await expect(page.locator('.example-category')).toHaveText(labels)
  for (const [id, label] of expectedCategories) {
    await filterByCategory(page, id)
    await expect(page.locator('.example-category')).toHaveText([label])
    await expect(page.locator('.example-label span')).toHaveText('Przykład')
    await expect(page.locator('.filters .selected')).toHaveText(label)
    await expect(page.locator('#registry-category')).toHaveValue(id)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  if (await page.locator('#registry-category').isVisible()) await page.locator('#registry-category').selectOption('')
  else await page.locator('.filters a').first().click()
  await expect(page.locator('.example-category')).toHaveText(labels)
})

test('links to voluntary support without loading BuyCoffee on the site', async ({ page }) => {
  const supportUrl = 'https://buycoffee.to/znak-autora'
  const notice = 'Wpłata jest dobrowolna i nie wiąże się z żadnymi świadczeniami w zamian.'
  const requests: string[] = []
  await page.context().route('https://buycoffee.to/**', route => {
    requests.push(route.request().url())
    return route.fulfill({ contentType: 'text/html', body: 'BuyCoffee' })
  })
  for (const [path, selector] of [
    ['/', 'footer'],
    ['/o-projekcie', '#od-pomyslodawcy'],
    ['/materialy', 'main header'],
  ] as const) {
    await page.goto(path)
    const support = page.locator(selector).locator('a[href="' + supportUrl + '"]')
    await expect(support).toBeVisible()
    await expect(support).toHaveAttribute('target', '_blank')
    await expect(support).toHaveAttribute('rel', 'noopener noreferrer')
    await expect(support).toHaveAccessibleName(/otwiera się w nowej karcie/)
    for (const link of await page.locator('a[href="' + supportUrl + '"]').all()) {
      await expect(link).toHaveAccessibleDescription(notice)
      await expect(link.locator('..').getByText(notice, { exact: true })).toBeVisible()
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  expect(requests).toEqual([])
  const opened = page.waitForEvent('popup')
  await page.locator('main a[href="' + supportUrl + '"]').click()
  const popup = await opened
  await expect(popup).toHaveURL(supportUrl)
  expect(requests).toEqual([supportUrl])
  await popup.close()
  await page.goto('/deklaracja')
  await expect(page.locator('main a[href*="buycoffee.to"]')).toHaveCount(0)
})

test('links the footer QR to the same project declaration it encodes', async ({ page }) => {
  await page.goto('/')
  const qr = page.locator('footer').getByRole('link', { name: /Kod QR/ })
  const path = '/d/ZA-7B2D65193456'
  await expect(qr).toHaveAttribute('href', path)
  await qr.scrollIntoViewIfNeeded()
  await qr.locator('img').evaluate((image: HTMLImageElement) => image.decode())
  const { data, width, height } = PNG.sync.read(await qr.screenshot())
  expect(height / width).toBeCloseTo(1074 / 888, 1)
  expect(jsQR(new Uint8ClampedArray(data), width, height)?.data).toBe('https://znakautora.pl' + path)

  // Both the slogan and the address must be visible below the QR matrix.
  for (const row of [37.5, 41]) {
    const y = Math.round(height * row / 44.75)
    const ink = data.subarray(y * width * 4, (y + 1) * width * 4)
    expect(ink.filter((value, i) => i % 4 === 0 && value < 200).length).toBeGreaterThan(width * .1)
  }
})

test('opens the media page from the footer and copies only the two quoted paragraphs', async ({ page, context, baseURL }) => {
  await context.grantPermissions(['clipboard-write', 'clipboard-read'], { origin: baseURL })
  await page.goto('/')
  await page.locator('footer').getByRole('link', { name: 'Dla mediów' }).click()
  await expect(page).toHaveURL(baseURL + '/dla-mediow')
  await expect(page).toHaveTitle('Dla mediów: deklaracje twórców o udziale AI | Znak Autora')
  await expect(page.locator('main h1')).toHaveText('Dla mediów')
  await expect(page.locator('main h2')).toHaveText([
    'O projekcie (tekst do zacytowania)', 'Trzy kategorie deklaracji', 'Czego Znak Autora nie robi',
    'Jak to działa', 'Materiały do pobrania', 'Kontakt dla mediów',
  ])
  for (const region of ['main', 'footer']) {
    await expect(page.locator(region).getByRole('link', { name: contactEmail })).toHaveAttribute('href', contactHref)
  }
  const quote = page.locator('main section').first()
  const profile = quote.locator('figure')
  await expect(profile.locator('figcaption')).toContainText('Andrzej Sobczyk')
  await expect(profile.locator('img')).toHaveAttribute('src', '/images/andrzej-sobczyk.webp')
  await profile.scrollIntoViewIfNeeded()
  await profile.locator('img').evaluate((image: HTMLImageElement) => image.decode())
  const paragraphs = await quote.locator('p').allTextContents()
  expect(paragraphs).toHaveLength(2)
  expect(paragraphs[0]).toMatch(/^Znak Autora \(znakautora.pl\) to publiczny rejestr/)
  await quote.getByRole('button', { name: 'Kopiuj tekst' }).click()
  await expect(quote.getByRole('button')).toHaveText('Tekst skopiowany')
  const clipboard = await page.evaluate(() => navigator.clipboard.readText())
  expect(clipboard.replace(/\r\n/g, '\n')).toBe(paragraphs.join('\n\n'))

  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await quote.getByRole('button').click()
  await expect(quote.getByRole('status')).toBeVisible()
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(paragraphs.join('\n\n'))
})

test('serves a social preview and all six press downloads at desktop and mobile widths', async ({ page, baseURL }) => {
  await page.goto('/dla-mediow')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Znak Autora.*rejestr/)
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Dla mediów: deklaracje twórców o udziale AI | Znak Autora')
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', baseURL + '/dla-mediow')
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', baseURL + '/media/social-preview.jpg')
  const links = page.locator('main a[download]')
  await expect(links).toHaveCount(6)
  for (const link of await links.all()) {
    const path = await link.getAttribute('href')
    const pending = page.waitForEvent('download')
    await link.click()
    const file = await pending
    expect(file.url()).toBe(baseURL + path)
    const bytes = await readFile(await file.path())
    expect(bytes.equals(await readFile('public' + path))).toBe(true)
    if (path === '/media/author-mark-qr.png' || path === '/images/author-mark-qr.svg') {
      await checkMark(page, bytes, path.slice(-3), 'https://znakautora.pl/d/ZA-7B2D65193456')
    }
  }
  const previews = page.locator('main .materials figure img')
  await expect(previews).toHaveCount(4)
  await previews.evaluateAll(images => Promise.all(images.map(image => (image as HTMLImageElement).decode())))
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('moves the example carousel by three cards on desktop or one swipe on mobile', async ({ page, isMobile }) => {
  await page.goto('/rejestr')
  const track = page.locator('#example-track')
  const previous = page.getByRole('button', { name: 'Poprzednie przykłady' })
  const next = page.getByRole('button', { name: 'Następne przykłady' })
  const position = page.locator('.example-controls [aria-live]')
  const visibleCards = () => track.evaluate(element => {
    const viewport = element.getBoundingClientRect()
    return Array.from(element.querySelectorAll('article'), (card, index): [number, number] => {
      const rect = card.getBoundingClientRect()
      const width = Math.min(rect.right, viewport.right) - Math.max(rect.left, viewport.left)
      return [index, Math.round(width / rect.width * 100)]
    }).filter(([, percent]) => percent > 0)
  })

  await track.scrollIntoViewIfNeeded()
  await expect(previous).toBeDisabled()
  await expect(position).toHaveText(isMobile ? '1 z 15' : '1–3 z 15')
  const start = isMobile ? [[0, 100], [1, 25]] : [[0, 100], [1, 100], [2, 100]]
  await expect.poll(visibleCards).toEqual(start)
  if (isMobile) {
    const box = (await track.boundingBox())!
    const session = await page.context().newCDPSession(page)
    for (let i = 0; i <= 8; i++) {
      await session.send('Input.dispatchTouchEvent', {
        type: i === 0 ? 'touchStart' : 'touchMove',
        touchPoints: [{ x: box.x + box.width * (.75 - i * .08), y: box.y + box.height / 2 }],
      })
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await session.detach()
  } else {
    await next.click()
  }
  await expect.poll(visibleCards).toEqual(isMobile ? [[1, 100], [2, 25]] : [[3, 100], [4, 100], [5, 100]])
  await expect(position).toHaveText(isMobile ? '2 z 15' : '4–6 z 15')
  await track.press('ArrowLeft')
  await expect.poll(visibleCards).toEqual(start)
  await track.evaluate(el => el.scrollTo({ left: el.scrollWidth, behavior: 'instant' }))
  await expect(next).toBeDisabled()
  await expect(position).toHaveText(isMobile ? '15 z 15' : '13–15 z 15')
  expect((await visibleCards()).at(-1)).toEqual([14, 100])
  await previous.click()
  await expect(position).toHaveText(isMobile ? '14 z 15' : '10–12 z 15')
  await filterByCategory(page, 'literatura')
  await expect(page.locator('.example-category')).toHaveText(['Literatura'])
  await expect(page.locator('.example-controls')).toHaveCount(0)
  await expect.poll(visibleCards).toEqual([[0, 100]])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('secures the operator dashboard and moderates a declaration without losing the author link', async ({ page, baseURL, request }, testInfo) => {
  const headers = { origin: baseURL! }
  const email = 'admin-' + testInfo.project.name + '@example.org'
  const creator = 'moderated-' + crypto.randomUUID() + '@example.org'
  const form = {
    title: 'Studio ' + testInfo.project.name, author: 'Creator', category: 'fotografia', method: 'human',
    consent: true, termsAccepted: true, termsVersion: '2026-12-25',
  }
  // Seed the pending row in the loopback database without consuming the
  // public submission quota shared by both browser projects on localhost.
  const digest = (token: string) => createHash('sha256').update(token).digest('hex')
  const verify = randomBytes(32).toString('hex')
  const edit = randomBytes(32).toString('hex')
  const receipt = await request.post('http://127.0.0.1:3976/rest/v1/rpc/za_submit', {
    headers: { apikey: 'local-write' },
    data: { p_input: {
      form: { ...form, email: creator, requestId: crypto.randomUUID(), link: '', description: '' },
      verify: digest(verify), edit: digest(edit), seed: randomBytes(32).toString('hex'),
    } },
  })
  expect(receipt.status()).toBe(200)
  const { code } = await receipt.json()
  const api = (data: object) => page.request.post('/api/admin', { headers, data })
  const guest = (data: object) => request.post('/api/admin', { headers, data })
  const mailboxFor = async (address: string) => (await (await request.get('http://127.0.0.1:3976/mailbox?email=' + encodeURIComponent(address))).json()) as {text: string}[]
  expect((await api({ action: 'adminList' })).status()).toBe(401)
  expect((await api({ action: 'adminDetails', code })).status()).toBe(401)
  expect((await api({ action: 'adminList', session: 'a'.repeat(64) })).status()).toBe(422)
  expect((await request.post('/api/admin', { headers: { origin: 'https://other.invalid' }, data: { action: 'adminLogin', email } })).status()).toBe(403)
  const unknown = 'unknown-' + testInfo.project.name + '@example.org'
  expect(await (await guest({ action: 'adminLogin', email: unknown })).json()).toEqual({ accepted: true })
  expect(await mailboxFor(unknown)).toEqual([])
  const response = await page.goto('/admin')
  expect(response!.headers()['x-robots-tag']).toContain('noindex')
  expect(response!.headers()['cache-control']).toContain('no-store')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.locator('#admin-email').fill(email)
  await fits()
  await button('Wyślij kod').click()
  const pin = page.locator('#admin-otp')
  await expect(pin).toBeVisible()
  const otp = (await mailboxFor(email))[0]!.text.match(/\b[A-F0-9]{8}\b/)![0]
  expect((await guest({ action: 'adminVerify', otp })).status()).toBe(401)
  await pin.fill(otp === '00000000' ? '11111111' : '00000000')
  await button('Zaloguj się').click()
  await expect(page.getByRole('alert')).toBeVisible()
  await pin.fill(otp)
  await button('Zaloguj się').click()
  await expect(button('Wyloguj się')).toBeVisible()
  expect((await page.context().cookies()).find(item => item.name === 'za-admin')).toMatchObject({ httpOnly: true, sameSite: 'Strict' })
  expect(await page.evaluate(() => document.cookie)).not.toContain('za-admin')
  await page.reload()
  const search = page.locator('.tools input')
  await search.fill(code)
  await button('Szukaj').click()
  const row = page.locator('.record').filter({ hasText: code })
  await expect(row).toContainText('Oczekuje na e-mail')
  await row.click()
  await expect(button('Przywróć wpis')).toHaveCount(0)
  await expect(button('Edytuj deklarację')).toHaveCount(0)
  const activate = await request.post('/api/ownership', { headers, data: { action: 'confirm', purpose: 'activate', token: verify } })
  expect(activate.ok()).toBe(true)
  const badge = '/znak/' + code
  expect((await request.head(badge + '.svg')).status()).toBe(200)
  expect((await request.get('/znak/ZA-000000000000.svg')).status()).toBe(404)
  expect((await request.get('/znak/unknown.png')).status()).toBe(404)
  expect((await request.get(badge + '.jpg')).status()).toBe(404)
  expect((await request.post(badge + '.png')).status()).toBe(405)
  const stats = async () => (await (await api({ action: 'adminDetails', code })).json()).mark_views
  expect(await stats()).toBe(0)
  const originalSvg = await request.get(badge + '.svg')
  expect(originalSvg.headers()['content-type']).toContain('image/svg+xml')
  expect(originalSvg.headers()['cache-control']).toContain('must-revalidate')
  expect(originalSvg.headers()['set-cookie']).toBeUndefined()
  expect(await originalSvg.text()).toContain('<title>ZA TYM DZIEŁEM STOI CZŁOWIEK.</title>')
  expect(await originalSvg.text()).not.toContain('Dzieło w całości stworzone przez człowieka')
  const originalTag = originalSvg.headers().etag!
  const again = await request.get(badge + '.svg', { headers: { 'If-None-Match': originalTag } })
  expect(again.status()).toBe(304)
  const png = await request.get(badge + '.png')
  expect(png.headers()['content-type']).toBe('image/png')
  expect(png.headers()['set-cookie']).toBeUndefined()
  expect((await png.body()).equals(await (await request.get('/api/marks/' + code + '?format=png')).body())).toBe(true)
  expect((await originalSvg.body()).equals(await (await request.get('/api/marks/' + code)).body())).toBe(true)
  expect(await stats()).toBe(3)
  const details = 'Review requested ' + testInfo.project.name
  expect((await request.post('/api/reports', { headers, data: { code, details, goodFaith: true, requestId: crypto.randomUUID() } })).status()).toBe(201)
  await button('Wróć do listy').click()
  await page.locator('.filters button').filter({ hasText: 'Zgłoszone' }).click()
  await expect(row).toContainText('Opublikowana')
  await expect(row.locator('.mark-views')).toHaveText('Wyświetlenia znaku 3')
  await fits()
  await row.click()
  await expect(page.locator('.entry-admin')).toContainText(creator)
  await expect(page.locator('.entry-admin .mark-views')).toHaveText('3')
  await expect(page.locator('.complaint')).toContainText(details)
  await fits()
  await button('Oznacz jako rozpatrzone').click()
  await expect(button('Przywróć do rozpatrzenia')).toBeVisible()
  await button('Edytuj deklarację').click()
  const revised = 'Revised ' + testInfo.project.name
  await page.locator('#entry-title').fill(revised)
  await page.locator('#entry-description').fill('Revised description')
  await page.locator('#entry-description').press('Control+a')
  await page.getByRole('button', { name: 'Kursywa' }).click()
  await page.locator('#entry-method').selectOption('assisted')
  await fits()
  await button('Zapisz zmiany').click()
  await expect(page.locator('h1')).toHaveText(revised)
  await expect(page.locator('.entry-admin dd em')).toHaveText('Revised description')
  const entry = async () => request.get('/api/registry/' + code)
  expect(await (await entry()).json()).toMatchObject({ title: revised, code, method: 'assisted' })
  const unchanged = await request.get(badge + '.svg', { headers: { 'If-None-Match': originalTag } })
  expect(unchanged.status()).toBe(304)
  expect(unchanged.headers().etag).toBe(originalTag)
  expect(await (await request.get(badge + '.svg')).text()).toBe(await originalSvg.text())
  expect((await (await request.get(badge + '.png')).body()).equals(await png.body())).toBe(true)
  await button('Ukryj wpis').click()
  await expect(button('Przywróć wpis')).toBeVisible()
  const disabled = await request.get(badge + '.svg', { headers: { 'If-None-Match': originalTag } })
  expect(disabled.status()).toBe(200)
  expect(await disabled.text()).toContain('Deklaracja nieaktywna')
  expect(await disabled.text()).not.toContain('Dzieło człowieka ze wsparciem AI')
  const inactivePng = await request.get(badge + '.png')
  expect(inactivePng.status()).toBe(200)
  const inactive = PNG.sync.read(await inactivePng.body())
  expect(jsQR(new Uint8ClampedArray(inactive.data), inactive.width, inactive.height)).toBeNull()
  expect((await inactivePng.body()).equals(await png.body())).toBe(false)
  for (const url of ['/d/' + code, '/api/registry/' + code, '/api/marks/' + code, '/og/' + code + '/image.png']) {
    expect((await request.get(url)).status()).toBe(404)
  }
  const tool = await page.context().newPage()
  try {
    await tool.goto('/narzedzie?kod=' + code)
    await tool.locator('input[type="file"]').setInputFiles('public/images/author-social.jpg')
    await expect(tool.locator('#code-feedback')).toContainText('Nie znaleźliśmy aktywnej deklaracji')
    await expect(tool.locator('.download-photo')).toBeDisabled()
  } finally {
    await tool.close()
  }
  expect(await (await request.get('/sitemap.xml')).text()).not.toContain(code)
  const owner = await request.post('/api/ownership', { headers, data: { action: 'open', token: edit } })
  expect((await owner.json()).entry).toMatchObject({ code, title: revised, hidden: true })
  await button('Przywróć wpis').click()
  await expect(button('Ukryj wpis')).toBeVisible()
  expect(await (await request.get(badge + '.svg')).text()).toBe(await originalSvg.text())
  expect((await entry()).status()).toBe(200)
  expect(await (await request.get('/sitemap.xml')).text()).toContain(code)
  await button('Usuń deklarację').click()
  await page.locator('#delete-code').fill('ZA-000000000000')
  await expect(button('Usuń bezpowrotnie')).toBeDisabled()
  await page.locator('#delete-code').fill(code)
  await button('Usuń bezpowrotnie').click()
  await expect(page.locator('.message')).toHaveText('Deklaracja usunięta')
  expect(await (await request.get(badge + '.svg')).text()).toBe(await disabled.text())
  expect((await (await request.get(badge + '.png')).body()).equals(await inactivePng.body())).toBe(true)
  expect((await entry()).status()).toBe(404)
  await button('Wyloguj się').click()
  await expect(page.locator('#admin-email')).toBeVisible()
  expect((await api({ action: 'adminList' })).status()).toBe(401)
  expect(await page.locator('main').textContent()).not.toContain(creator)
})

test('downloads promotional artwork and copies a responsive HTTPS embed for every banner', async ({ page, context, baseURL }) => {
  await context.grantPermissions(['clipboard-write', 'clipboard-read'], { origin: baseURL })
  await page.goto('/')
  await page.locator('footer a[href="/materialy"]').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Materiały do pobrania')
  await expect(page.locator('main h2')).toHaveText([
    'Grafiki do social mediów', 'Banery na stronę internetową', 'Zasady używania', 'Zostań partnerem',
  ])
  const formats = [[1080, 1080], [1080, 1920], [1200, 630], [728, 90], [300, 250], [468, 60]]
  const downloads = page.locator('main a[download]')
  await expect(downloads).toHaveCount(6)
  for (const [index, dimensions] of formats.entries()) {
    const [download] = await Promise.all([page.waitForEvent('download'), downloads.nth(index).click()])
    const { width, height } = PNG.sync.read(await readFile(await download.path()))
    expect([width, height]).toEqual(dimensions)
    expect(download.suggestedFilename()).toContain(dimensions.join('x') + '.png')
  }
  for (const figure of await page.locator('figure.banner').all()) {
    const image = figure.locator('img')
    await image.scrollIntoViewIfNeeded()
    await image.evaluate((img: HTMLImageElement) => img.decode())
    const button = figure.getByRole('button')
    await button.click()
    await expect(button).toContainText('Kod skopiowany')
    const copied = await page.evaluate(async () => {
      const doc = new DOMParser().parseFromString(await navigator.clipboard.readText(), 'text/html')
      const img = doc.querySelector('a > img')!
      return [doc.querySelector('a')!.getAttribute('href'), img.getAttribute('src'), img.getAttribute('width'), img.getAttribute('height')]
    })
    expect(copied).toEqual(['https://znakautora.pl', 'https://znakautora.pl' + await image.getAttribute('src'),
      await image.getAttribute('width'), await image.getAttribute('height')])
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.locator('main a[href="/partnerzy"]').click()
  await expect(page.locator('main h1')).toHaveText('Partnerzy')
  const illustration = page.locator('.partners header img')
  await expect(illustration).toHaveAttribute('alt', 'Złoty monogram ZA na ciemnozielonej płóciennej okładce')
  const ratio = await illustration.evaluate(async (image: HTMLImageElement) => {
    await image.decode()
    const bounds = image.getBoundingClientRect()
    return { source: image.naturalWidth / image.naturalHeight, displayed: bounds.width / bounds.height }
  })
  expect(ratio.source).toBeCloseTo(1143 / 868, 2)
  expect(ratio.displayed).toBeCloseTo(1143 / 868, 2)
  await expect(page.locator('.join a[href^="mailto:"]')).toHaveAttribute('href', contactHref)
  await page.locator('main a[href="/materialy"]').click()
  await expect(page.locator('main h1')).toHaveText('Materiały do pobrania')
})

test('manages partners through the protected dashboard and publishes only visible rows', async ({ page, baseURL, request }, testInfo) => {
  const name = 'Studio ' + testInfo.project.name
  const email = 'partners-' + testInfo.project.name + '@example.org'
  const headers = { origin: baseURL! }
  const action = (data: object) => page.request.post('/api/admin', { headers, data })
  expect((await action({ action: 'adminPartnerList' })).status()).toBe(401)
  expect((await action({ action: 'adminPartnerCreate', form: { name } })).status()).toBe(401)
  const button = (label: string) => page.getByRole('button', { name: label, exact: true })
  const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.goto('/admin')
  await page.locator('#admin-email').fill(email)
  await button('Wyślij kod').click()
  await expect(page.locator('#admin-otp')).toBeVisible()
  const messages = await (await request.get('http://127.0.0.1:3976/mailbox?email=' + encodeURIComponent(email))).json()
  await page.locator('#admin-otp').fill(messages[0].text.match(/\b[A-F0-9]{8}\b/)[0])
  await button('Zaloguj się').click()
  await button('Partnerzy').click()
  for (const form of [{ name: '  ' }, { name, description: 'a'.repeat(201) }, { name, link: 'javascript:alert(1)' }]) {
    expect((await action({ action: 'adminPartnerCreate', form })).status()).toBe(422)
  }
  await button('Dodaj partnera').click()
  await expect(page.locator('.editor button[type="submit"]')).toBeDisabled()
  await page.locator('#partner-name').fill(name)
  await page.locator('#partner-link').fill('example.org/work')
  await page.locator('#partner-description').fill('Illustration and prints')
  await page.locator('#partner-city').fill('Gdańsk')
  await fits()
  await button('Dodaj partnera').click()
  const row = page.locator('.partner-row').filter({ hasText: name })
  await expect(row.locator('.badge')).toHaveText('Widoczny')
  await expect(row.locator('.meta')).toContainText('Data dodania')
  await fits()
  const visitor = await page.context().browser()!.newPage({ baseURL, javaScriptEnabled: false })
  try {
    await visitor.goto('/partnerzy')
    const partner = visitor.locator('.directory li').filter({ hasText: name })
    await expect(partner.locator('h2 a')).toHaveAttribute('href', 'https://example.org/work')
    await expect(partner).toContainText('Gdańsk')
    await expect(partner).toContainText('Illustration and prints')
    expect(await visitor.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await row.getByRole('button', { name: 'Ukryj na stronie' }).click()
    await expect(row.locator('.badge')).toHaveText('Ukryty')
    await visitor.reload()
    await expect(partner).toHaveCount(0)
    expect(await visitor.content()).not.toContain(name)
    expect(await (await request.get('/api/partners')).text()).not.toContain(name)
    await row.getByRole('button', { name: 'Edytuj partnera' }).click()
    await expect(page.locator('.publish input')).not.toBeChecked()
    await page.locator('#partner-link').fill('')
    await page.locator('#partner-description').fill('Updated text')
    await button('Zapisz zmiany').click()
    await expect(row).toContainText('Updated text')
    await row.getByRole('button', { name: 'Pokaż na stronie' }).click()
    await expect(row.locator('.badge')).toHaveText('Widoczny')
    await visitor.reload()
    await expect(partner).toContainText('Updated text')
    await expect(partner.locator('a')).toHaveCount(0)
    await row.getByRole('button', { name: 'Usuń partnera' }).click()
    await page.locator('#partner-confirm').fill(name.toLowerCase())
    await expect(button('Usuń bezpowrotnie')).toBeDisabled()
    await page.locator('#partner-confirm').fill(name)
    await button('Usuń bezpowrotnie').click()
    await expect(row).toHaveCount(0)
    await visitor.reload()
    await expect(partner).toHaveCount(0)
    await button('Deklaracje').click()
    await expect(page.locator('main h1')).toHaveText('Deklaracje')
    await button('Wyloguj się').click()
    await expect(page.locator('#admin-email')).toBeVisible()
  } finally {
    await visitor.close()
  }
})

test('expands the project links independently and leaves the footer destinations unchanged', async ({ page, isMobile }) => {
  await page.goto('/')
  const menu = page.locator('.menu-button')
  const trigger = page.getByRole('button', { name: 'O projekcie' })
  const links = page.locator('#project-links')
  const press = async (target: Locator) => isMobile ? target.tap() : target.click()
  const destinations = [
    ['Poznajmy się', '/o-projekcie'],
    ['Partnerzy', '/partnerzy'],
    ['Dla mediów', '/dla-mediow'],
  ] as const
  if (isMobile) await press(menu)
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await press(trigger)
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(links.getByRole('link')).toHaveText(destinations.map(([label]) => label))
  await press(trigger)
  await expect(links).toBeHidden()
  await trigger.press('Enter')
  await expect(links).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(links.getByRole('link').first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(links).toBeHidden()
  await expect(trigger).toBeFocused()
  await press(trigger)
  if (isMobile) await press(menu)
  else await page.locator('main h1').click()
  await expect(links).toBeHidden()
  for (const [label, path] of destinations) {
    if (isMobile) await press(menu)
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await press(trigger)
    await press(links.getByRole('link', { name: label }))
    await expect(page).toHaveURL(new RegExp(path + '$'))
    await expect(links).toBeHidden()
    if (isMobile) await expect(menu).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('footer a[href="' + path + '"]')).toHaveText(path === '/o-projekcie' ? 'O projekcie' : label)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  if (isMobile) await press(menu)
  await press(trigger)
  await press(page.locator('#navigation a[href="/deklaracja"]'))
  await expect(page).toHaveURL(/\/deklaracja$/)
})
