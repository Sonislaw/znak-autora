import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'

test('publish, rediscover the work and decode its downloads', async ({ page, baseURL }, testInfo) => {
  const title = 'Swallow sketch ' + testInfo.project.name
  const email = 'private-' + testInfo.project.name + '@example.org'
  await page.goto('/deklaracja')
  expect((await page.content()).includes('http://127.0.0.1:3976')).toBe(true)
  await page.locator('#author').fill('Studio Z')
  await page.locator('#email').fill(email)
  await page.locator('#title').fill(title)
  await page.locator('#category').selectOption('grafika')
  await page.locator('#description').fill('Dry ink on handmade paper.')
  await page.locator('#link').fill('https://example.org/art')
  await page.locator('input[value="assisted"]').check()
  await page.locator('button[type="submit"]').click()
  await expect(page).toHaveURL(/\/deklaracja$/)
  await page.locator('input[name="consent"]').check()
  await page.locator('button[type="submit"]').click()
  await expect(page).toHaveURL(/\/d\/ZA-[A-F0-9]{12}$/)
  const entryUrl = page.url()
  const code = entryUrl.split('/').pop()!
  await expect(page.locator('h1')).toHaveText(title)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', entryUrl)
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', entryUrl)
  await expect(page.locator('.success')).toBeVisible()
  expect(await page.content()).not.toContain(email)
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
  await page.locator('.filters a[href*="grafika"]').click()
  await page.locator('.entries').getByText(title, { exact: true }).click()
  await expect(page).toHaveURL(entryUrl)
  await page.reload()
  await expect(page.locator('h1')).toHaveText(title)
  await expect(page.locator('.success')).toHaveCount(0)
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
