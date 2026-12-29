import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'

test('places a verified mark on a local photo and prevents stale or inactive exports', async ({
  page, request, baseURL,
}, testInfo) => {
  const email = 'photo-' + testInfo.project.name + '@example.org'
  const headers = { origin: baseURL! }
  const created = await request.post('/api/registry', {
    headers,
    data: {
      requestId: crypto.randomUUID(), title: 'The orchard', author: 'Artist', email, category: 'fotografia',
      method: 'human', consent: true, termsAccepted: true, termsVersion: '2026-12-25',
    },
  })
  expect(created.status()).toBe(202)
  const messages = await (await request.get('http://127.0.0.1:3976/mailbox?email=' + encodeURIComponent(email))).json()
  const message: string = messages[0].text
  const verify = message.match(/https?:\/\/[^\s]+\/potwierdz#[a-z]+\.[a-f0-9]{64}/)![0]
  const code = message.match(/ZA-[A-F0-9]{12}/)![0]
  await page.goto(verify)
  await expect(page).toHaveURL(baseURL + '/d/' + code)
  const tool = '/narzedzie?kod=' + code
  const invitation = page.locator('.success .photo-invitation')
  await expect(invitation).toContainText('Zdjęcie nie opuszcza Twojego urządzenia')
  const start = invitation.getByRole('link', { name: 'Umieść znak na zdjęciu' })
  await expect(start).toHaveAttribute('href', tool)
  await start.click()
  await expect(page).toHaveURL(baseURL + tool)
  await expect(page.locator('#photo-code')).toHaveValue(code)
  await expect(page.locator('.confirmed')).toContainText('The orchard')
  await page.goto('/d/' + code)
  await expect(page.locator('main .photo-invitation')).toHaveCount(0)
  await expect(page.locator('footer a[href^="/narzedzie"]')).toHaveAttribute('href', tool)
  await page.locator('.badge-panel .photo-link').click()
  await expect(page).toHaveURL(baseURL + tool)
  const field = page.locator('#photo-code')
  const download = page.locator('.download-photo')
  await expect(field).toHaveValue(code)
  await expect(page.locator('.confirmed')).toContainText('The orchard')
  await expect(download).toBeDisabled()
  await expect(page.locator('main input[type="checkbox"]')).toHaveCount(0)
  await expect(page.locator('.privacy')).toContainText('Zdjęcie nie opuszcza Twojego urządzenia')

  const requests: string[] = []
  page.on('request', req => {
    if (req.method() !== 'GET' || req.url().includes('private-file')) requests.push(req.url())
  })
  const file = page.locator('input[type="file"]')
  await expect(page.locator('.choose-photo small')).toHaveText('JPG, PNG, WebP lub HEIC z telefonu')
  await expect(page.locator('input[value="jpg"]')).toBeChecked()
  const problem = page.locator('.photo-stage [role="alert"]')
  await file.setInputFiles({ name: 'private-file.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') })
  await expect(problem).toContainText('Nieobsługiwany format')
  await file.setInputFiles({ name: 'private-file.jpg', mimeType: '', buffer: Buffer.from([255, 216, 255, 0]) })
  await expect(problem).toContainText('zdekodować zdjęcia')
  const tooBig = PNG.sync.write(new PNG({ width: 4, height: 4 }))
  tooBig.writeUInt32BE(10000, 16)
  tooBig.writeUInt32BE(10000, 20)
  await file.setInputFiles({ name: 'private-file.png', mimeType: 'image/png', buffer: tooBig })
  await expect(problem).toContainText('za duże')
  await expect(download).toBeDisabled()

  // Simulate a gallery returning an unknown MIME type, EXIF orientation 6
  // and a second stream appended after the main JPEG.
  const source = await readFile('public/images/author-social.jpg')
  const exif = Buffer.from('ffe1002245786966000049492a0008000000010012010300010000000600000000000000', 'hex')
  const camera = Buffer.concat([source.subarray(0, 2), exif, source.subarray(2), Buffer.from('MotionPhoto_Data')])
  await file.setInputFiles({ name: 'private-file.jpg', mimeType: 'application/octet-stream', buffer: camera })
  await expect(page.locator('.resolution')).toContainText('630 × 1200')
  await expect(page.locator('canvas')).toHaveAttribute('width', '630')
  await page.locator('input[value="topRight"]').check()
  const [upright] = await Promise.all([page.waitForEvent('download'), download.click()])
  expect(upright.suggestedFilename()).toBe('znak-autora-' + code + '.jpg')
  const bytes = await readFile(await upright.path())
  const portrait = await page.evaluate(async (base64) => {
    const img = new Image()
    img.src = 'data:image/jpeg;base64,' + base64
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 100
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 630 - 16 - 100, 16, 100, 100, 0, 0, 100, 100)
    return { width: img.naturalWidth, height: img.naturalHeight, data: [...ctx.getImageData(0, 0, 100, 100).data] }
  }, bytes.toString('base64'))
  expect([portrait.width, portrait.height]).toEqual([630, 1200])
  expect(jsQR(new Uint8ClampedArray(portrait.data), 100, 100)?.data).toBe(baseURL + '/d/' + code)
  await page.locator('input[value="bottomRight"]').check()
  await page.locator('input[value="png"]').check()
  const original = new PNG({ width: 1100, height: 800 })
  original.data.fill(0)
  await file.setInputFiles({ name: 'private-file.png', mimeType: 'image/png', buffer: PNG.sync.write(original) })
  await expect(download).toBeEnabled()
  await field.fill('ZA-000000000000')
  await expect(download).toBeDisabled()
  await expect(page.locator('#code-feedback')).toContainText('Nie znaleźliśmy aktywnej deklaracji')
  await field.fill(code.toLowerCase())
  await expect(download).toBeEnabled()
  const preview = page.locator('canvas')
  const initial = await preview.screenshot()
  await page.locator('input[value="topLeft"]').check()
  for (const [size, side] of [['small', 84], ['medium', 100], ['large', 120]] as const) {
    await page.locator('input[value="' + size + '"]').check()
    const [result] = await Promise.all([page.waitForEvent('download'), download.click()])
    expect(result.suggestedFilename()).toBe('znak-autora-' + code + '.png')
    const { width, height, data } = PNG.sync.read(await readFile(await result.path()))
    expect([width, height]).toEqual([1100, 800])
    // On a transparent photo only the original SVG rectangle should be opaque.
    const alpha = (x: number, y: number) => data[(y * width + x) * 4 + 3]
    const bottom = 20 + Math.round(side * 1074 / 888)
    expect(alpha(20, 20)).toBe(255)
    expect(alpha(20 + side - 1, bottom - 1)).toBe(255)
    expect(alpha(20 + side, 20)).toBe(0)
    expect(alpha(20, bottom)).toBe(0)
    expect(alpha(19, 20)).toBe(0)
    const scan = jsQR(new Uint8ClampedArray(data), width, height)
    expect(scan?.data).toBe(baseURL + '/d/' + code)
    expect(scan!.location.bottomRightCorner.x).toBeLessThan(20 + side)
    expect(scan!.location.bottomRightCorner.y).toBeLessThan(bottom)
  }
  expect((await preview.screenshot()).equals(initial)).toBe(false)
  await expect(page.locator('.tip a')).toHaveAttribute('href', '/d/' + code + '#embed-title')
  await file.setInputFiles('public/images/author-social.jpg')
  await expect(page.locator('.resolution')).toContainText('1200 × 630')
  await page.locator('input[value="jpg"]').check()
  const [jpg] = await Promise.all([page.waitForEvent('download'), download.click()])
  expect(jpg.suggestedFilename()).toBe('znak-autora-' + code + '.jpg')
  expect((await readFile(await jpg.path())).subarray(0, 3)).toEqual(Buffer.from([255, 216, 255]))
  await file.setInputFiles('public/images/author-at-work-480.webp')
  await expect(page.locator('.resolution')).toContainText('480 ×')
  await expect(page.locator('.tip')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  // Simulate an entry hidden after the preview loaded, without changing production data.
  await page.route('**/api/registry/' + code, route => route.fulfill({ status: 404, json: {} }))
  await download.click()
  await expect(page.locator('#code-feedback')).toContainText('Nie znaleźliśmy aktywnej deklaracji')
  await expect(download).toBeDisabled()
  await expect(page.locator('.tip')).toHaveCount(0)
  expect(requests).toEqual([])
})

test('links to the photo tool from the public guides and Instagram FAQ', async ({ page, baseURL }) => {
  for (const [path, selector] of [
    ['/', '.columns + .photo-invitation'],
    ['/materialy', '.social + .photo-invitation'],
    ['/dla-mediow', '.media-row ol + p'],
    ['/o-projekcie', '.about-intro'],
    ['/o-projekcie#pytania', '#pytania details:last-of-type'],
  ] as const) {
    await page.goto(path)
    const section = page.locator('main ' + selector)
    if (path.endsWith('#pytania')) {
      const question = section.locator('summary')
      await expect(question).toHaveText('Jak umieścić znak na zdjęciu na Instagramie?')
      await question.click()
    }
    const link = section.locator('a[href="/narzedzie"]')
    await expect(link).toBeVisible()
    await expect(section).toContainText(/urządzeni[au]/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await link.click()
    await expect(page).toHaveURL(baseURL + '/narzedzie')
    await expect(page.locator('#photo-code')).toHaveValue('')
  }
})

test('retains the selection until the gallery read finishes and falls back when bitmap decoding fails', async ({ page }) => {
  await page.goto('/narzedzie')
  const file = page.locator('input[type="file"]')
  await page.locator('.choose-photo').waitFor()
  await page.evaluate(() => {
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!
    File.prototype.arrayBuffer = async function () {
      await new Promise(resolve => setTimeout(resolve, 100))
      input.dataset.selection = input.files?.[0] === this ? 'retained' : 'cleared'
      throw new DOMException('Gallery read failed', 'NotReadableError')
    }
    window.createImageBitmap = async () => { throw new DOMException('Decoder unavailable', 'InvalidStateError') }
  })
  await file.setInputFiles({
    name: 'photo', mimeType: '', buffer: await readFile('public/images/author-social.jpg'),
  })
  await expect(page.locator('.resolution')).toContainText('1200 × 630')
  await expect(file).toHaveAttribute('data-selection', 'retained')
  await expect(file).toHaveValue('')
  await expect(page.locator('canvas')).toBeVisible()
  expect(await page.evaluate(() => performance.getEntriesByType('resource').some(r => r.name.includes('heif.worker-')))).toBe(false)
})
