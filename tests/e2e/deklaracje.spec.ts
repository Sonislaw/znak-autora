import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'
import copy from '../../shared/teksty-pl.json' with { type: 'json' }
import { legacyStatement, signature, STATEMENT_VERSION, taskIds, technicalTasks } from '../../shared/zasady'
import type { Work } from '../../shared/zasady'

async function work(page: Page, title: string) {
  await page.goto('/utworz')
  await expect(page.getByRole('button', { name: copy.extra.fill })).toHaveCount(0)
  await page.getByLabel(copy.work.name).fill('Łucja Wydma')
  await page.getByLabel(copy.work.title).fill(title)
  await page.getByLabel(copy.work.kind).selectOption('Książka')
  await page.getByLabel(copy.work.version).fill('wydanie I')
  await page.getByLabel(copy.work.part).check()
  await page.getByLabel(copy.work.scope).fill('tekst główny')
  await page.getByLabel(copy.work.exclude).fill('ilustracje i okładka')
  await page.getByRole('button', { name: copy.work.continue }).click()
  await expect(page.getByRole('heading', { name: copy.process.title })).toBeVisible()
}

async function answer(page: Page, question: string | RegExp, value: 'Tak' | 'Nie' | 'Nie wiem') {
  await page.getByRole('group', { name: question }).getByLabel(value, { exact: true }).check()
}

async function login(page: Page, email: string) {
  await page.getByLabel(copy.account.email).fill(email)
  await page.getByRole('button', { name: copy.account.send }).click()
  await page.getByLabel(copy.account.code).fill('123456')
  await page.getByRole('button', { name: copy.account.verify, exact: true }).click()
}

test('pytania zależą od zakresu i blokują wkład twórczy AI', async ({ page }) => {
  await work(page, 'Latarnia w mgle')
  await answer(page, copy.process.known, 'Nie wiem')
  await expect(page.getByText(copy.outcome.waitTitle)).toBeVisible()
  await expect(page.getByRole('button', { name: copy.process.preview })).toBeDisabled()
  await answer(page, copy.process.known, 'Tak')
  await answer(page, copy.process.use, 'Tak')
  await answer(page, copy.process.creative, 'Tak')
  await expect(page.getByText(copy.outcome.blockCreative)).toBeVisible()
  await expect(page.getByRole('button', { name: copy.process.preview })).toBeDisabled()
  await page.getByRole('button', { name: copy.process.back }).click()
  await page.getByLabel(copy.work.exclude).fill('tekst główny')
  await page.getByRole('button', { name: copy.work.continue }).click()
  await expect(page.getByText(copy.validation.same)).toBeVisible()
})

test('wydaje znak przez API i po wycofaniu zachowuje adres z wydrukowanego QR', async ({ page }, info) => {
  test.setTimeout(60_000)
  const title = `Żółta Łuna nad jeziorem ${info.project.name}`
  await work(page, title)
  await answer(page, copy.process.known, 'Tak')
  await answer(page, copy.process.use, 'Tak')
  await answer(page, copy.process.creative, 'Nie')
  for (const task of technicalTasks) await page.getByRole('checkbox', { name: task.label, exact: true }).check()
  await answer(page, copy.process.effect, 'Tak')
  await page.getByRole('button', { name: copy.process.preview }).click()
  await expect(page.getByRole('heading', { name: copy.statement.reviewTitle })).toBeVisible()
  await expect(page.getByRole('img', { name: new RegExp(copy.availability.publicQr) })).toBeVisible()
  const previewText = (await page.locator('blockquote').textContent())!.trim()
  await login(page, 'tworca@example.test')
  await page.getByRole('checkbox', { name: /Potwierdzam zgodność deklaracji/ }).check()
  await page.getByRole('button', { name: copy.statement.change }).click()
  await page.getByRole('button', { name: copy.process.preview }).click()
  const confirmation = page.getByRole('checkbox', { name: /Potwierdzam zgodność deklaracji/ })
  await expect(confirmation).not.toBeChecked()
  await confirmation.check()
  await page.getByRole('button', { name: copy.statement.publish, exact: true }).click()
  await expect(page.getByRole('heading', { name: copy.statement.published })).toBeVisible()
  const link = page.getByRole('link', { name: copy.statement.open })
  const href = await link.getAttribute('href')
  expect(href).toMatch(/^\/d\/ZA-\d{4}-\d{4,}$/)
  const absolute = new URL(href!, 'https://znakautora.pl').href

  const png = page.waitForEvent('download', { timeout: 12_000 })
  await page.getByRole('button', { name: copy.account.png }).click()
  const pngFile = await png
  const image = PNG.sync.read(await readFile((await pngFile.path())!))
  expect(image.width).toBe(2320)
  expect(jsQR(new Uint8ClampedArray(image.data), image.width, image.height)?.data).toBe(absolute)

  const svg = page.waitForEvent('download', { timeout: 12_000 })
  await page.getByRole('button', { name: copy.account.svg }).click()
  const svgContent = await readFile((await (await svg).path())!, 'utf8')
  const svgText = await page.evaluate(value => Array.from(
    new DOMParser().parseFromString(value, 'image/svg+xml').querySelectorAll('text'),
    element => element.textContent,
  ).join(' '), svgContent)
  expect(svgText).toContain(title)
  expect(svgText.replace(/\s+/g, ' ')).toContain(signature(taskIds))
  const txt = page.waitForEvent('download', { timeout: 12_000 })
  await page.getByRole('button', { name: copy.account.txt }).click()
  const declaration = await readFile((await (await txt).path())!, 'utf8')
  expect(declaration).toContain(signature(taskIds))
  expect(declaration).toContain(previewText)
  expect(declaration).toContain(absolute)

  await link.click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await expect(page.getByText(signature(taskIds), { exact: true })).toBeVisible()
  await expect(page.getByText('ilustracje i okładka', { exact: true })).toBeVisible()
  await expect(page.getByText(previewText, { exact: true })).toBeVisible()
  await expect(page.getByText(copy.entry.trust)).toBeVisible()
  await expect(page).toHaveTitle(`${title} — deklaracja ${href!.split('/').at(-1)} | Znak Autora`)

  await page.goto('/moje-deklaracje')
  const card = page.getByRole('article').filter({ has: page.getByRole('link', { name: title, exact: true }) })
  await card.getByRole('button', { name: copy.account.withdraw }).click()
  await expect(card.getByText(copy.account.withdrawBody)).toBeVisible()
  await card.getByLabel('Powód wycofania').fill('Poprawka w treści pracy.')
  await card.getByRole('button', { name: 'Potwierdź wycofanie' }).click()
  await expect(page.getByRole('status').filter({ hasText: copy.account.withdrawn })).toBeVisible()
  await page.goto(href!)
  await expect(page.getByText(copy.entry.withdrawnHelp)).toBeVisible()
  await expect(page.getByText('Poprawka w treści pracy.')).toBeVisible()

  await page.goto('/rejestr')
  await page.getByLabel(copy.registry.label).fill(title.toLowerCase().replace('żółta łuna', 'zolta luna'))
  await expect(page.getByRole('status')).toHaveText(copy.registry.count.replace('{count}', '1'))
  await expect(page.getByRole('link', { name: title, exact: true })).toBeVisible()
})

test('publikacja wymaga sesji i żądania z właściwego pochodzenia', async ({ request }) => {
  const anonymous = await request.post('/api/deklaracje', { data: {} })
  expect(anonymous.status()).toBe(401)
  const crossOrigin = await request.post('/api/deklaracje', { headers: { origin: 'https://other.example' }, data: {} })
  expect(crossOrigin.status()).toBe(403)
})

test('udostępnia oryginalny PDF Zasad 0.1', async ({ request }) => {
  const pdf = await request.get('/Znak-Autora-zasady-0.1.pdf')
  expect(pdf.ok()).toBe(true)
  expect((await pdf.body()).subarray(0, 4).toString()).toBe('%PDF')
})

test('odbiorca zgłasza wpis, a właściciel wyjaśnia i odwołuje się od decyzji', async ({ browser, page }, info) => {
  test.setTimeout(60_000)
  const title = `Wyjaśnienie dla wpisu ${info.project.name}`
  await page.goto('/moje-deklaracje')
  await login(page, 'drugi@example.test')
  await expect(page.getByRole('button', { name: 'Wyloguj się' })).toBeVisible()
  const publication = await page.request.post('/api/deklaracje', { data: {
    work: { name: 'Autor', title, kind: 'Tekst', version: 'wydanie I', extent: 'all', scope: '', exclude: '' },
    answers: { known: 'yes', use: 'no', creative: '', tasks: [], effect: '' },
    attempt: crypto.randomUUID(),
    confirmed: true,
    statementVersion: STATEMENT_VERSION,
  } })
  expect(publication.ok()).toBe(true)
  const { entry } = await publication.json()

  const publicReader = await browser.newPage()
  try {
    await publicReader.goto(new URL(`/d/${entry.number}`, page.url()).href)
    await publicReader.getByText(copy.report.action, { exact: true }).click()
    await expect(publicReader.getByRole('heading', { name: copy.report.title })).toBeVisible()
    await expect(publicReader.getByText(copy.report.hint)).toBeVisible()
    await publicReader.getByLabel('Opis rozbieżności').fill('Sprawdź zakres oświadczenia.')
    await publicReader.getByLabel('Materiał na poparcie zgłoszenia').fill('Stopka wydania I zawiera dodatkowy opis pracy.')
    await publicReader.getByRole('button', { name: copy.report.send }).click()
    await expect(publicReader.getByRole('status').getByText(copy.report.sent, { exact: true })).toBeVisible()
  } finally {
    await publicReader.close()
  }

  const moderator = await browser.newPage()
  const ownReport = page.getByRole('region', { name: 'Zgłoszenia dotyczące moich deklaracji' })
    .locator('details').filter({ hasText: title })
  try {
    await moderator.goto(new URL('/moderacja', page.url()).href)
    await login(moderator, 'moderator@example.test')
    const report = moderator.locator('details').filter({ hasText: title })
    await report.locator('summary').click()
    await report.getByRole('button', { name: 'Poproś o wyjaśnienie' }).click()
    await report.getByLabel('Poproś o wyjaśnienie').fill('Wyjaśnij różnicę w opisie pracy.')
    await report.getByRole('button', { name: 'Zapisz czynność' }).click()
    await expect(moderator.getByRole('status')).toContainText('Zapisano czynność')

    await page.goto('/moje-deklaracje')
    await ownReport.locator('summary').click()
    await expect(ownReport.getByText('Wyjaśnij różnicę w opisie pracy.')).toBeVisible()
    await ownReport.getByRole('button', { name: 'Wyślij wyjaśnienie' }).click()
    await expect(ownReport.getByText(copy.report.reply)).toBeVisible()
    await ownReport.getByLabel('Wyślij wyjaśnienie').fill('Stopka obejmuje też opis ilustracji.')
    await ownReport.getByRole('button', { name: 'Zapisz czynność' }).click()
    await expect(ownReport.getByText('Stopka obejmuje też opis ilustracji.')).toBeVisible()

    await report.getByRole('button', { name: 'Zawieś wpis' }).click()
    await report.getByLabel('Zawieś wpis').fill('Potrzebne jest porównanie wydania ze stopką.')
    await report.getByRole('button', { name: 'Zapisz czynność' }).click()
    await expect(report.getByText('Potrzebne jest porównanie wydania ze stopką.')).toBeVisible()
    await page.goto(`/d/${entry.number}`)
    await expect(page.getByText(copy.entry.suspendedHelp)).toBeVisible()

    await report.getByRole('button', { name: 'Poproś o korektę' }).click()
    await report.getByLabel('Poproś o korektę').fill('Uzupełnij informacje o wydaniu w metryce pracy.')
    await report.getByRole('button', { name: 'Zapisz czynność' }).click()
    await expect(report.getByText('Uzupełnij informacje o wydaniu w metryce pracy.')).toBeVisible()
  } finally {
    await moderator.close()
  }

  await page.goto('/moje-deklaracje')
  await ownReport.locator('summary').click()
  await ownReport.getByRole('button', { name: copy.report.appeal }).click()
  await expect(ownReport.getByText(copy.report.appealHint)).toBeVisible()
  await ownReport.getByLabel(copy.report.appeal).fill('Proszę sprawdzić, którego wydania dotyczy stopka.')
  await ownReport.getByRole('button', { name: 'Zapisz czynność' }).click()
  await expect(page.getByRole('status').filter({ hasText: copy.report.appealSent })).toBeVisible()
})

test('uzupełnia korektę pod nowym numerem i zachowuje historyczne oświadczenie', async ({ page }, info) => {
  test.setTimeout(60_000)
  const old: Work = {
    name: 'Studio Kredka', title: `Historia książki ${info.project.name}`, kind: 'Książka',
    version: 'wydanie I', extent: 'part', scope: 'tekst główny', exclude: 'ilustracje i okładka',
  }
  await page.goto('/moje-deklaracje')
  await login(page, 'tworca@example.test')
  await expect(page.getByRole('button', { name: 'Wyloguj się' })).toBeVisible()
  const data = { work: old, answers: { known: 'yes', use: 'no', creative: '', tasks: [], effect: '' }, attempt: crypto.randomUUID(), confirmed: true }
  const prior = await page.request.post('/api/deklaracje', { data })
  expect(prior.ok()).toBe(true)
  const { entry } = await prior.json()
  expect(entry.statement).toBe(legacyStatement(old, []))
  const retry = await page.request.post('/api/deklaracje', { data })
  expect((await retry.json()).entry.number).toBe(entry.number)

  await page.reload()
  const card = page.getByRole('article').filter({ has: page.getByRole('link', { name: old.title, exact: true }) })
  await card.getByRole('link', { name: copy.account.correct }).click()
  await expect(page.getByText(copy.account.correctHelp)).toBeVisible()
  await expect(page.getByLabel(copy.work.title)).toHaveValue(old.title)
  const title = `${old.title} po korekcie`
  await page.getByLabel(copy.work.title).fill(title)
  await page.getByRole('button', { name: copy.work.continue }).click()
  await answer(page, copy.process.known, 'Tak')
  await answer(page, copy.process.use, 'Nie')
  await page.getByRole('button', { name: copy.process.preview }).click()
  await expect(page.getByText(copy.statement.nonePart)).toBeVisible()
  await page.getByRole('checkbox', { name: /Potwierdzam zgodność deklaracji/ }).check()
  await page.getByRole('button', { name: copy.statement.publish }).click()
  await expect(page.getByRole('heading', { name: copy.statement.published })).toBeVisible()
  const replacement = await page.getByRole('link', { name: copy.statement.open }).getAttribute('href')
  expect(replacement).not.toBe(`/d/${entry.number}`)

  await page.goto(`/d/${entry.number}`)
  await expect(page.getByText(entry.statement, { exact: true })).toBeVisible()
  await expect(page.getByText('Status wpisu · Zastąpiony', { exact: true })).toBeVisible()
  const newer = page.getByRole('link', { name: copy.entry.replaced })
  await expect(newer).toHaveAttribute('href', replacement!)
  await newer.click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await expect(page.getByText(copy.statement.nonePart)).toBeVisible()
})

test('wersja publiczna pokazuje odrębne metadane bez konfiguracji usług', async ({ page }) => {
  const response = await page.goto('/')
  await expect(page).toHaveTitle(copy.extra.liveTitle)
  await expect(page.getByRole('link', { name: copy.availability.liveCta }).first()).toBeVisible()
  expect(await response!.text()).not.toContain('test-publishable-key')
  expect(await response!.text()).not.toContain('test-server-key')
  await expect(page.getByText(copy.faq.useQ, { exact: true })).toBeVisible()
  await expect(page.getByText(copy.faq.demoQ, { exact: true })).toHaveCount(0)
})
