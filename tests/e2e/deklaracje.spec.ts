import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'
import { exampleRows } from '../../shared/formularz'
import { findVariant, PERSONALIZED_PROFILE_VERSION } from '../../shared/personalizacja'
import { FORM_SCHEMA_VERSION, PROFILE_VERSION, newProfileIds, profileIds, profiles } from '../../shared/profiles'
import type { ProfileId } from '../../shared/profiles'
import copy from '../../shared/teksty-pl.json' with { type: 'json' }
import { legacyStatement, signature, STATEMENT_VERSION, taskIds, technicalTasks } from '../../shared/zasady'
import type { Work } from '../../shared/zasady'
import { archivedFilm } from '../support/archived-film'
import { answer, button, chooseProfile, fillWork, kindSelect, noAI, openWorkDetails, radio, rejectCreative, rowState, scopeRow, wizard } from '../support/wizard'

const bookConcept = 'Czy AI podsuwała rozwiązania twórcze, np. plan rozdziałów lub bohaterów?'

async function bookScope(page: Page, mixed = false) {
  await radio(page, wizard.extent, wizard.part).check()
  await rowState(page, 'tekst główny', 'included')
  await rowState(page, 'ilustracje', 'excluded')
  await rowState(page, 'okładka', 'excluded')
  if (mixed) {
    await rowState(page, 'fotografie', 'included')
    await scopeRow(page, 'fotografie').getByLabel('Doprecyzowanie części (opcjonalne)').fill('s. 8–12')
    await radio(page, wizard.grouping, wizard.each).check()
  }
  await button(page, 'Pozostałe elementy nie występują').click()
}

async function work(page: Page, title: string, mixed = false) {
  await page.goto('/utworz')
  await expect(page.getByRole('button', { name: copy.extra.fill })).toHaveCount(0)
  await chooseProfile(page, 'book')
  await fillWork(page, 'book', title, 'wydanie I', 'Łucja Wydma')
  if (mixed) {
    await openWorkDetails(page)
    await page.getByLabel('ISBN wydania', { exact: true }).fill('978-0-306-40615-7')
    await page.getByText('Co pokażesz we wpisie?', { exact: true }).click()
    await page.getByRole('checkbox', { name: 'Pokaż we wpisie · ISBN wydania' }).check()
    await page.getByLabel('Wydawnictwo', { exact: true }).fill('Prywatna umowa robocza')
  }
  await button(page, wizard.nextData).click()
  await bookScope(page, mixed)
  if (!mixed) await button(page, wizard.nextScope).click()
}

async function login(page: Page, email: string) {
  await page.getByLabel(copy.account.email).fill(email)
  await page.getByRole('button', { name: copy.account.send }).click()
  await page.getByLabel(copy.account.code).fill('123456')
  await page.getByRole('button', { name: copy.account.verify, exact: true }).click()
}

test('pytania zależą od zakresu i blokują wkład twórczy AI', async ({ page }) => {
  await work(page, 'Latarnia w mgle')
  await answer(page, wizard.known, 'Nie wiem')
  await expect(page.getByText(wizard.wait)).toBeVisible()
  await expect(page.getByRole('button', { name: copy.process.preview })).toBeDisabled()
  await answer(page, wizard.known, 'Tak')
  await answer(page, wizard.use, 'Tak')
  await answer(page, bookConcept, 'Tak')
  await expect(page.getByText(copy.outcome.blockCreative)).toBeVisible()
  await expect(page.getByRole('button', { name: copy.process.preview })).toBeDisabled()
  await button(page, 'Sprawdź zakres').click()
  await button(page, 'Dodaj własną część').click()
  await rowState(page, 'Własna część 1', 'excluded')
  await page.getByLabel('Nazwa własnej części').fill('tekst główny')
  await button(page, wizard.nextScope).click()
  await expect(page.getByRole('alert').getByRole('link', { name: /Ta nazwa jest już na liście/ })).toBeVisible()
})

test('wydaje znak przez API i po wycofaniu zachowuje adres z wydrukowanego QR', async ({ page }, info) => {
  test.setTimeout(60_000)
  const title = `Żółta Łuna nad jeziorem ${info.project.name}`
  await work(page, title, true)
  const longTag = 'ŻółćŁ'.repeat(14)
  const qualifier = 'Przedruk, granica okładki z Łodzi · wydanie kolekcjonerskie'
  await scopeRow(page, 'okładka').getByLabel('Doprecyzowanie części (opcjonalne)').fill(qualifier)
  await scopeRow(page, 'ilustracje').getByLabel('Doprecyzowanie części (opcjonalne)').fill(longTag)
  await button(page, wizard.nextScope).click()
  await noAI(page)
  await button(page, 'Następna część').click()
  await answer(page, wizard.known, 'Tak')
  await answer(page, wizard.use, 'Tak')
  await rejectCreative(page)
  for (const task of technicalTasks) await page.getByRole('checkbox', { name: task.label, exact: true }).check()
  await answer(page, wizard.effect, 'Tak')
  await page.getByRole('button', { name: copy.process.preview }).click()
  await expect(page.getByRole('heading', { name: wizard.preview })).toBeVisible()
  await expect(page.getByRole('img', { name: new RegExp(copy.availability.publicQr) })).toBeVisible()
  const previewText = (await page.locator('blockquote').textContent())!.trim()
  await login(page, 'tworca@example.test')
  await page.getByRole('checkbox', { name: /Potwierdzam zgodność deklaracji/ }).check()
  await button(page, 'Zmień dane').click()
  await page.getByLabel('Tytuł książki').fill(`${title} `)
  await button(page, wizard.nextData).click()
  await button(page, wizard.nextScope).click()
  await page.getByRole('button', { name: copy.process.preview }).click()
  const confirmation = page.getByRole('checkbox', { name: /Potwierdzam zgodność deklaracji/ })
  await expect(confirmation).not.toBeChecked()
  await confirmation.check()
  const publication = page.waitForRequest(request => request.method() === 'POST' && request.url().endsWith('/api/deklaracje'))
  await page.getByRole('button', { name: copy.statement.publish, exact: true }).click()
  const submitted = (await publication).postDataJSON()
  await expect(page.getByRole('heading', { name: copy.statement.published })).toBeVisible()
  const link = page.getByRole('link', { name: copy.statement.open })
  const href = await link.getAttribute('href')
  expect(href).toMatch(/^\/d\/ZA-\d{4}-\d{4,}$/)
  const absolute = new URL(href!, 'https://znakautora.pl').href
  const replay = await page.request.post('/api/deklaracje', { data: submitted })
  expect(replay.ok()).toBe(true)
  expect((await replay.json()).entry.number).toBe(href!.split('/').at(-1))

  const png = page.waitForEvent('download', { timeout: 12_000 })
  await page.getByRole('button', { name: copy.account.png }).click()
  const pngFile = await png
  const image = PNG.sync.read(await readFile((await pngFile.path())!))
  expect(image.width).toBe(2320)
  expect(jsQR(new Uint8ClampedArray(image.data), image.width, image.height)?.data).toBe(absolute)

  const svg = page.waitForEvent('download', { timeout: 12_000 })
  await page.getByRole('button', { name: copy.account.svg }).click()
  const svgContent = await readFile((await (await svg).path())!, 'utf8')
  const { svgText, clearOfQr } = await page.evaluate((value) => {
    const svg = new DOMParser().parseFromString(value, 'image/svg+xml').documentElement
    const measurement = document.createElement('div')
    measurement.style.cssText = 'position:fixed;left:-2000px;visibility:hidden'
    measurement.append(svg)
    document.body.append(measurement)
    const text = [...svg.querySelectorAll('text')]
    const qr = svg.querySelector<SVGGElement>('g[shape-rendering]')!.getBoundingClientRect()
    const clearOfQr = text.every((element) => {
      const box = element.getBoundingClientRect()
      return box.right <= qr.left || box.bottom <= qr.top || box.top >= qr.bottom || box.left >= qr.right
    })
    measurement.remove()
    return { svgText: text.map(element => element.textContent).join(' '), clearOfQr }
  }, svgContent)
  expect(clearOfQr).toBe(true)
  expect(svgText).toContain(title)
  expect(svgText.replace(/\s+/g, ' ')).toContain(signature(taskIds))
  expect(svgText).toContain(qualifier)
  expect(svgText.replace(/\s/g, '')).toContain(longTag)
  expect(svgText).toContain('Jak powstały poszczególne części')
  const txt = page.waitForEvent('download', { timeout: 12_000 })
  await page.getByRole('button', { name: copy.account.txt }).click()
  const declaration = await readFile((await (await txt).path())!, 'utf8')
  expect(declaration).toContain(signature(taskIds))
  expect(declaration).toContain(previewText)
  expect(declaration).toContain(absolute)
  expect(declaration).toContain('tekst główny — Bez użycia AI')
  expect(declaration).toContain('fotografie (s. 8–12) — AI tylko do')
  expect(declaration).toContain(longTag)
  expect(declaration).toContain('978-0-306-40615-7')
  expect(declaration).not.toContain('Prywatna umowa robocza')

  await link.click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await expect(page.getByText(signature(taskIds), { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('list', { name: 'Części poza deklaracją' })).toContainText(qualifier)
  await expect(page.getByText('fotografie (s. 8–12)', { exact: true }).first()).toBeVisible()
  const publicCopy = await page.request.get(`/api/deklaracje/${href!.split('/').at(-1)}`)
  const publicBody = await publicCopy.json()
  expect(publicBody.entry.snapshot.processes).toHaveLength(2)
  expect(publicBody.entry.snapshot.details).toEqual([{ id: 'isbn', label: 'ISBN wydania', value: '978-0-306-40615-7' }])
  for (const hidden of ['narracja audio', 'Prywatna umowa robocza', 'owner_id', 'answers', 'fingerprint']) {
    expect(JSON.stringify(publicBody)).not.toContain(hidden)
  }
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
  const number = href!.split('/').at(-1)!
  const printedNumber = number.replace(/-/g, '\u2011')
  const numberResponse = page.waitForResponse(response => new URL(response.url()).searchParams.get('q') === printedNumber)
  await page.getByLabel(copy.registry.label).fill(printedNumber)
  expect((await (await numberResponse).json()).entries.map((result: { number: string }) => result.number)).toEqual([number])
})

test('publikacja wymaga sesji i żądania z właściwego pochodzenia', async ({ request }) => {
  const anonymous = await request.post('/api/deklaracje', { data: {} })
  expect(anonymous.status()).toBe(401)
  const crossOrigin = await request.post('/api/deklaracje', { headers: { origin: 'https://other.example' }, data: {} })
  expect(crossOrigin.status()).toBe(403)
})

test('korekta archiwalnego filmu zachowuje granice fragmentu w rejestrze i eksportach', async ({ page }, info) => {
  const fragment = '00:02:15–00:03:20'
  const publicSubject = `Fragment filmu · ${fragment}`
  const title = `Ostatni szkutnicy ${info.project.name}`
  const archived = archivedFilm(info.project.name)
  await page.goto('/moje-deklaracje')
  await login(page, 'tworca@example.test')
  await expect(page.getByRole('button', { name: 'Wyloguj się' })).toBeVisible()
  const records = await page.request.get('/api/rejestr', { params: { q: archived.work.title, kind: 'Film' } })
  expect(records.ok()).toBe(true)
  const { entries } = await records.json()
  expect(entries).toHaveLength(1)
  const previous = entries[0]
  const retry = await page.request.post('/api/deklaracje', { data: archived })
  expect(retry.ok(), await retry.text()).toBe(true)
  expect((await retry.json()).entry.number).toBe(previous.number)

  await page.goto(`/utworz?korekta=${previous.number}`)
  await expect(kindSelect(page)).toHaveValue('film')
  await expect(kindSelect(page).locator('option[value="film"]')).toHaveText('Film · korekta wpisu')
  await openWorkDetails(page)
  await page.getByLabel('Forma publikacji', { exact: true }).selectOption('clip')
  await fillWork(page, 'film', title, 'montaż 2', 'Łucja Wydma', findVariant('film', 'clip')!)
  const range = page.getByLabel('Przedział czasowy', { exact: true })
  await range.fill('00:03:20–00:02:15')
  await button(page, wizard.nextData).click()
  await expect(page.getByRole('alert').getByRole('link', { name: 'Początek fragmentu musi być przed końcem.' })).toBeVisible()
  await range.fill(fragment)
  await button(page, wizard.nextData).click()
  await radio(page, wizard.extent, 'Cały wskazany fragment').check()
  await button(page, wizard.nextScope).click()
  await expect(page.getByRole('alert').getByRole('link', { name: /Potwierdź opis/ })).toBeVisible()
  await page.getByRole('checkbox', { name: 'Potwierdzam publiczne oznaczenie zakresu' }).check()
  await button(page, wizard.nextScope).click()
  await noAI(page)
  await button(page, copy.process.preview).click()
  await expect(page.getByRole('img', { name: /Fragment filmu · 00:02:15–00:03:20/ })).toBeVisible()
  await page.getByRole('checkbox', { name: /Potwierdzam zgodność deklaracji/ }).check()
  const publication = page.waitForRequest(request => request.method() === 'POST' && request.url().endsWith('/api/deklaracje'))
  await button(page, copy.statement.publish).click()
  const payload = (await publication).postDataJSON()
  expect(payload.replaces).toBe(previous.number)
  await expect(page.getByRole('heading', { name: copy.statement.published })).toBeVisible()
  const path = (await page.getByRole('link', { name: copy.statement.open }).getAttribute('href'))!
  const number = path.split('/').at(-1)
  const getFile = async (label: string) => {
    const saved = page.waitForEvent('download')
    await button(page, label).click()
    return readFile((await (await saved).path())!)
  }
  const svg = (await getFile(copy.account.svg)).toString()
  const sygnet = await readFile(new URL('../../public/znak-autora.svg', import.meta.url), 'utf8')
  expect(svg).toContain(sygnet.trim())
  expect(svg).toContain(publicSubject)
  expect(svg).not.toContain('Cała praca')
  const text = (await getFile(copy.account.txt)).toString()
  expect(text).toContain(publicSubject)
  const png = PNG.sync.read(await getFile(copy.account.png))
  const qr = jsQR(new Uint8ClampedArray(png.data), png.width, png.height)
  expect(qr?.data).toBe(`https://znakautora.pl${path}`)
  expect(payload.form.profileVersion).toBe(PERSONALIZED_PROFILE_VERSION)
  const original = await page.request.get(`/api/deklaracje/${previous.number}`)
  expect((await original.json()).entry).toMatchObject({ kind: 'Film', status: 'superseded', replacement: number })
  const denied = await page.request.post('/api/deklaracje', { data: {
    form: payload.form, answers: payload.answers, confirmed: true, attempt: crypto.randomUUID(),
  } })
  expect(denied.status()).toBe(422)
  for (const [invalid, errorPath] of [
    [{ ...payload.form.subject, boundary: { mode: 'time', value: fragment, confirmed: false } }, ['form', 'subject', 'boundary']],
    [{ ...payload.form.subject, boundary: { mode: 'time', value: '00:12:15–00:03:20', confirmed: true } }, ['form', 'subject', 'boundary']],
  ] as const) {
    const failure = await page.request.post('/api/deklaracje', { data: {
      ...payload, form: { ...payload.form, subject: invalid }, attempt: crypto.randomUUID(),
    } })
    expect(failure.status()).toBe(400)
    expect((await failure.json()).data.issues.map((item: { path: string[] }) => item.path)).toContainEqual(errorPath)
  }
  const registry = await page.request.get('/api/rejestr', { params: { q: publicSubject, kind: 'Film' } })
  expect((await registry.json()).entries).toContainEqual(expect.objectContaining({ number, snapshot: expect.objectContaining({
    subject: expect.objectContaining({ label: publicSubject }),
  }) }))
  await page.goto(path)
  await expect(page.getByText(publicSubject, { exact: true })).toBeVisible()
  await expect(page.getByText('Cała praca', { exact: true })).toHaveCount(0)
})

test('publiczny zapis modułu zawiera alias bez prywatnej ścieżki i rewizji', async ({ page }, info) => {
  await page.goto('/moje-deklaracje')
  await login(page, 'drugi@example.test')
  await expect(page.getByRole('button', { name: 'Wyloguj się' })).toBeVisible()
  const title = `Osobny moduł kalendarza ${info.project.name}`
  const form = {
    kind: 'code', name: 'Studio Kredka', title, version: 'v1.4.0',
    schemaVersion: FORM_SCHEMA_VERSION, profileVersion: PERSONALIZED_PROFILE_VERSION, rulesVersion: '0.1',
    extent: 'all', grouping: 'same', rows: [], showDetails: [],
    details: { unit: 'module', module: 'workspace/internal/calendar', revision: 'prywatny-hash-rewizji' },
    subject: {
      narrower: false, extraMedia: [],
      boundary: { mode: 'label', value: 'Moduł kalendarza', confirmed: true },
    },
  }
  const request = await page.request.post('/api/deklaracje', { data: {
    form, answers: { all: { known: 'yes', use: 'no' } }, attempt: crypto.randomUUID(), confirmed: true,
  } })
  expect(request.ok(), await request.text()).toBe(true)
  const { entry } = await request.json()
  const response = await page.request.get(`/api/deklaracje/${entry.number}`)
  expect(response.ok()).toBe(true)
  const raw = await response.text()
  expect(raw).not.toMatch(/workspace|internal\/calendar|prywatny-hash/)
  expect(JSON.parse(raw).entry.snapshot.subject.label).toBe('Moduł kalendarza · v1.4.0')
})

test('serwer odtwarza grupy i odrzuca wysłanie gotowego wyniku, ukrytych pól lub złej wersji', async ({ page }) => {
  await page.goto('/moje-deklaracje')
  await login(page, 'drugi@example.test')
  await expect(page.getByRole('button', { name: 'Wyloguj się' })).toBeVisible()
  const form = {
    kind: 'book', name: 'Próba walidacji', title: 'Książka ze zdjęciami', version: 'wydanie I', extent: 'part',
    schemaVersion: FORM_SCHEMA_VERSION, profileVersion: PROFILE_VERSION, rulesVersion: '0.1',
    rows: exampleRows(profiles.book), grouping: 'same', details: {}, showDetails: [],
  }
  const draft = { form, confirmed: true, attempt: crypto.randomUUID(), answers: { body: { known: 'yes', use: 'no' } } }
  for (const [invalid, paths] of [
    [{ ...draft, result: 'pass' }, ['']],
    [{ ...draft, form: { ...form, profileVersion: '2.0' } }, ['form.profileVersion']],
    [{ ...draft, form: { ...form, details: { format: 'print', audioEdition: 'odsłuch' } } }, ['form.details.audioEdition']],
    [{ ...draft, answers: { cover: { known: 'yes', use: 'no' } } }, ['answers.cover', 'answers.body']],
    [{ ...draft, answers: { body: { known: 'yes', use: 'no', effect: 'yes' } } }, ['answers.body.effect']],
  ] as const) {
    const response = await page.request.post('/api/deklaracje', { data: invalid })
    expect(response.status()).toBe(400)
    const errors = (await response.json()).data.issues.map((issue: { path: string[] }) => issue.path.join('.'))
    expect(errors).toEqual(expect.arrayContaining(paths))
  }
  const blocked = await page.request.post('/api/deklaracje', { data: {
    ...draft, answers: { body: { known: 'yes', use: 'yes', checks: { concept: 'yes' } } },
  } })
  expect(blocked.status()).toBe(422)
  expect((await blocked.json()).data.group).toBe('body')
})

test('nowe deklaracje można wystawić w sześciu rodzajach', async ({ page }, info) => {
  await page.goto('/moje-deklaracje')
  await login(page, 'drugi@example.test')
  await expect(page.getByRole('button', { name: 'Wyloguj się' })).toBeVisible()
  function draftFor(kind: ProfileId) {
    const { name, version, details } = profiles[kind].example
    const title = `Próba rejestru ${kind} ${info.project.name}`
    return {
      form: {
        kind, name, title, version, details, showDetails: [], rows: [], extent: 'all', grouping: 'same',
        schemaVersion: FORM_SCHEMA_VERSION, profileVersion: PROFILE_VERSION, rulesVersion: '0.1',
      },
      answers: { all: { known: 'yes', use: 'no' } }, confirmed: true, attempt: crypto.randomUUID(),
    }
  }
  let allowedNumber: string | undefined
  for (const kind of newProfileIds) {
    const draft = draftFor(kind)
    const response = await page.request.post('/api/deklaracje', { data: draft })
    expect(response.ok(), await response.text()).toBe(true)
    const { entry } = await response.json()
    allowedNumber ??= entry.number
    const registry = await page.request.get('/api/rejestr', { params: { kind: profiles[kind].kind, q: draft.form.title } })
    expect(registry.ok()).toBe(true)
    expect((await registry.json()).entries.map((result: { number: string, kind: string }) =>
      [result.number, result.kind])).toEqual([[entry.number, profiles[kind].kind]])
  }
  for (const kind of profileIds.filter(id => !newProfileIds.includes(id))) {
    const draft = draftFor(kind)
    const { name, title, version } = draft.form
    const legacy = {
      work: { name, title, version, kind: profiles[kind].kind, extent: 'all' },
      answers: { known: 'yes', use: 'no', creative: '', tasks: [], effect: '' },
      confirmed: true, attempt: crypto.randomUUID(),
    }
    for (const data of [draft, legacy]) {
      const response = await page.request.post('/api/deklaracje', { data })
      expect(response.status(), await response.text()).toBe(422)
    }
  }
  expect(allowedNumber).toBeTruthy()
  const deniedCorrection = await page.request.post('/api/deklaracje', { data: { ...draftFor('film'), replaces: allowedNumber } })
  expect(deniedCorrection.status()).toBe(422)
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

  for (const replaces of [undefined, entry.number]) {
    const conflict = await page.request.post('/api/deklaracje', { data: {
      ...data, replaces, attempt: crypto.randomUUID(), statementVersion: STATEMENT_VERSION,
      work: { ...old, exclude: 'ilustracje\nTEKST GŁÓWNY' },
    } })
    expect(conflict.status()).toBe(400)
    expect((await conflict.json()).data.issues).toContainEqual({
      path: ['work', 'exclude'], message: copy.validation.overlap.replace('{part}', 'tekst główny'),
    })
  }

  await page.reload()
  const card = page.getByRole('article').filter({ has: page.getByRole('link', { name: old.title, exact: true }) })
  await card.getByRole('link', { name: copy.account.correct }).click()
  await expect(page.getByText(copy.account.correctHelp)).toBeVisible()
  await expect(page.getByLabel('Tytuł książki')).toHaveValue(old.title)
  const title = `${old.title} po korekcie`
  await page.getByLabel('Tytuł książki').fill(title)
  await button(page, wizard.nextData).click()
  await expect(page.getByText('Zakres wcześniejszego wpisu')).toBeVisible()
  await expect(page.getByText(/ilustracje i okładka/)).toBeVisible()
  await expect(radio(page, wizard.extent, wizard.part)).not.toBeChecked()
  await bookScope(page)
  await button(page, wizard.nextScope).click()
  await noAI(page)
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
