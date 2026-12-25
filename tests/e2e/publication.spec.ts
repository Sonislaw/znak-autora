import { expect, test, type APIRequestContext } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'


async function mailbox(request: APIRequestContext, email: string) {
  const receive = async () => (await (await request.get('http://127.0.0.1:3976/mailbox?email=' + encodeURIComponent(email))).json()) as { text: string, html: string }[]
  await expect.poll(async () => (await receive()).length).toBe(1)
  const message = (await receive())[0]!
  const verify = message.text.match(/https?:\/\/[^\s]+\/potwierdz#[a-z]+\.[a-f0-9]{64}/)![0]
  const edit = message.text.match(/https?:\/\/[^\s]+\/edycja#[a-f0-9]{64}/)![0]
  const code = message.text.match(/ZA-[A-F0-9]{12}/)![0]
  expect(message.html).toContain(edit)
  expect(message.html).toContain(verify)
  return { verify, edit, code }
}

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
  await page.locator('#link').fill('https://example.org/art')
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
  expect((await (await page.request.get('/api/registry?q=' + pendingCode)).json()).total).toBe(0)
  expect((await page.request.get(verify)).status()).toBe(200)
  expect((await page.request.get('/api/registry/' + pendingCode)).status()).toBe(404)
  await page.goto(verify)
  await expect(page).toHaveURL(/\/d\/ZA-[A-F0-9]{12}$/)
  const entryUrl = page.url()
  const code = entryUrl.split('/').pop()!
  await expect(page.locator('h1')).toHaveText(title)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', entryUrl)
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', entryUrl)
  await expect(page.locator('.success')).toBeVisible()
  expect(await page.content()).not.toContain(email)
  await expect(page.locator('.detail form, .detail details, #owner-email')).toHaveCount(0)
  await expect(page.locator('.detail a[href="/regulamin#zgloszenia"]')).toBeVisible()
  const retired = await page.request.post('/api/ownership', {
    headers: { origin: baseURL! }, data: { action: 'recover', code, email },
  })
  expect(retired.status()).toBe(422)
  const details = await page.request.get('/api/registry/' + code)
  expect(await details.text()).not.toContain(email)
  await expect(page.locator('.downloads')).toBeVisible()
  for (const extension of ['svg', 'png']) {
    const download = page.waitForEvent('download')
    await page.locator('.downloads').getByText(new RegExp(extension, 'i')).click()
    const file = await download
    expect(file.suggestedFilename()).toBe(code + '.' + extension)
    let bytes = await readFile(await file.path())
    if (extension === 'svg') {
      expect(bytes.toString()).toContain('viewBox="0 0 37 39.70000"')
      const rendered = await page.evaluate(async (source) => {
        const image = new Image()
        image.src = 'data:image/svg+xml;base64,' + source
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = 444
        canvas.height = 476
        canvas.getContext('2d')!.drawImage(image, 0, 0, 444, 476)
        return canvas.toDataURL().split(',')[1]!
      }, bytes.toString('base64'))
      bytes = Buffer.from(rendered, 'base64')
    }
    const { data, width, height } = PNG.sync.read(bytes)
    expect(jsQR(new Uint8ClampedArray(data), width, height)?.data).toBe(baseURL + '/d/' + code)
  }
  await page.goto('/rejestr')
  await page.locator('[name="q"]').fill(code)
  await page.locator('.search button').click()
  await expect(page.locator('.entries li')).toHaveCount(1)
  await page.locator('.filters a[href*="fotografia"]').click()
  await expect(page.locator('.empty')).toBeVisible()
  await page.locator('.filters a[href*="strona-internetowa"]').click()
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
  await expect(page.locator('#category')).toHaveValue('strona-internetowa')
  await expect(page).toHaveURL(baseURL + '/edycja')
  await expect(page.locator('#email, input[type="email"]')).toHaveCount(0)
  expect(await page.content()).not.toContain(email)
  await page.locator('#author').fill('Revised author')
  await page.locator('#title').fill('Revised title')
  await page.locator('#category').selectOption('fotografia')
  await page.locator('#description').fill('Notes')
  await page.locator('#link').fill('https://example.org/other')
  await page.locator('input[value="human"]').check()
  await page.locator('[name="consent"]').check()
  await page.locator('[name="terms"]').check()
  await page.locator('.declaration button[type="submit"]').click()
  await expect(page).toHaveURL(entryUrl)
  await expect(page.locator('h1')).toHaveText('Revised title')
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
  const submitted = await page.request.post('/api/registry', {
    headers, data: { ...form, email, requestId: crypto.randomUUID() },
  })
  expect(submitted.status()).toBe(202)
  const { verify, edit, code } = await mailbox(page.request, email)
  const entryUrl = baseURL + '/d/' + code
  await page.goto(verify)
  await expect(page).toHaveURL(entryUrl)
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
  await page.goto(edit)
  await expect(page.locator('#email')).toHaveCount(0)
  await page.locator('.remove-link').click()
  await expect(page.locator('.remove-confirm')).toBeDisabled()
  await page.locator('#delete-code').fill(code)
  await page.locator('.remove-confirm').click()
  await expect(page.locator('.private-panel a[href="/rejestr"]')).toBeVisible()
  expect((await page.request.get('/api/registry/' + code)).status()).toBe(404)
  expect((await page.request.get('/api/marks/' + code)).status()).toBe(404)
  expect((await page.goto(entryUrl))?.status()).toBe(404)
  await page.goto(edit)
  await expect(page.locator('.private-panel a[href^="mailto:"]')).toBeVisible()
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
  await page.locator('header a[href="/o-projekcie"]').click()
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', baseURL + '/o-projekcie')
  const first = page.locator('details').first()
  await first.locator('summary').click()
  await expect(first.locator('p')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const response = await page.goto('/d/ZA-000000000000')
  expect(response?.status()).toBe(404)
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
    await expect(page.locator('.legal a[href="mailto:info@znakautora.pl"]').first()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})
