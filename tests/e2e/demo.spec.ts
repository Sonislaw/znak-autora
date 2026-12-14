import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import copy from '../../shared/teksty-pl.json' with { type: 'json' }
import { signature, technicalTasks } from '../../shared/zasady'
import {
  answer as pressAnswer, button as wizardButton, chooseProfile, exampleBook, fillWork, kindSelect, noAI, quickAnswer,
  radio as answerRadio, rejectCreative, rowState, task as taskCheckbox, wizard,
} from '../support/wizard'

const bookConcept = 'Czy AI podsuwała rozwiązania twórcze, np. plan rozdziałów lub bohaterów?'

test('pierwszy ekran jasno opisuje demo, a galeria prowadzi do właściwych deklaracji', async ({ page }) => {
  const response = await page.goto('/')
  expect(response?.headers()['x-robots-tag']).toBe('noindex, nofollow')
  await expect(page).toHaveTitle(copy.extra.homeTitle)
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', copy.extra.homeDescription)
  await expect(page.locator('meta[property="og:title"]')).not.toHaveAttribute('content', copy.extra.homeTitle)
  await expect(page.getByText(copy.availability.demoNotice)).toBeInViewport()
  await expect(page.getByRole('link', { name: copy.home.readerCta })).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
  const carousel = page.getByRole('figure', { name: 'Przykłady znaku' })
  const next = carousel.getByRole('button', { name: 'Następny przykład' })
  const link = carousel.getByRole('link', { name: copy.home.exampleLink })
  const examples = [
    { number: 'ZA-2026-0001', title: 'Latarnia na wydmie', version: 'wydanie I', scope: 'tekst główny', caption: copy.home.book },
    { number: 'ZA-2026-0002', title: 'Portrety z pracowni', version: 'kadr 07', scope: copy.statement.whole, caption: copy.home.photo },
    { number: 'ZA-2026-0004', title: 'Las o poranku', version: 'wydanie I', scope: copy.statement.whole, caption: copy.home.illustration },
  ]
  for (const [index, example] of examples.entries()) {
    if (index > 0) {
      await next.focus()
      await next.press('Enter')
    }
    await expect(carousel.getByRole('img', { name: new RegExp(`${example.title}.*${example.version}.*${example.scope}`) }))
      .toBeVisible({ timeout: 15_000 })
    await expect(carousel.getByText(example.caption)).toBeVisible()
    const path = `/d/${example.number}`
    await expect(link).toHaveAttribute('href', path)
    const entry = await page.request.get(path)
    expect(await entry.text()).toContain(`${example.title} — przykładowa deklaracja | Znak Autora`)
  }
  await link.click()
  await expect(page.getByRole('heading', { name: 'Las o poranku' })).toBeVisible()
  await expect(page.getByText(copy.entry.trust)).toBeVisible()
  await expect(page.getByText(copy.entry.demo)).toBeVisible()
  await expect(page.getByText(copy.report.action, { exact: true })).toHaveCount(0)
  await page.goto('/')
  const printExample = page.locator('figure').filter({ hasText: copy.extra.inBook })
  await expect(printExample.getByRole('link', { name: 'ZA-2026-0001' })).toHaveAttribute('href', '/d/ZA-2026-0001')
  await page.getByText(copy.faq.demoQ, { exact: true }).press('Enter')
  await expect(page.getByText(copy.faq.demoA)).toBeVisible()
  await page.getByText(copy.faq.proofQ, { exact: true }).press('Enter')
  await expect(page.getByText(copy.faq.proofA)).toBeVisible()
  await expect(page.getByText(copy.faq.useQ, { exact: true })).toHaveCount(0)
  await page.goto('/zasady')
  await expect(page.getByRole('link', { name: copy.availability.demoCta }).last()).toHaveAttribute('href', '/utworz')
  await expect(page.getByRole('link', { name: copy.rules.pdf })).toHaveAttribute('href', '/Znak-Autora-zasady-0.1.pdf')
})

test('podgląd części książki jest końcem formularza demo i zachowuje szkic', async ({ page }) => {
  await page.goto('/utworz')
  await expect(page.getByRole('heading', { name: copy.work.titleDemo })).toBeVisible()
  await expect(page.getByText(copy.work.introDemo)).toBeVisible()
  await wizardButton(page, copy.extra.fill).click()
  await expect(page.getByText('Wstawiono dane i zakres przykładu.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: copy.extra.fill })).toHaveCount(0)
  await page.getByLabel(wizard.name).fill('Studio Kredka')
  await wizardButton(page, wizard.nextData).click()
  await wizardButton(page, wizard.nextScope).click()
  await expect(page.getByRole('radio', { name: 'Tak', exact: true })).not.toBeChecked()
  await noAI(page)
  await page.getByRole('button', { name: copy.process.preview }).click()
  await expect(page.getByText(copy.availability.demoEnd)).toBeVisible()
  await expect(page.getByRole('img', { name: /Studio Kredka.*tekst główny.*ilustracje i okładka.*Podgląd bez kodu QR/ })).toBeVisible()
  await expect(page.getByText(copy.statement.exclude, { exact: true })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Części poza deklaracją' }).getByRole('listitem')).toHaveText(['ilustracje', 'okładka'])
  await expect(page.locator('blockquote')).toHaveText(copy.statement.nonePart)
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  await expect(page.getByRole('button', { name: copy.statement.publish })).toHaveCount(0)
  await expect(page.getByRole('button', { name: copy.account.png })).toHaveCount(0)
  await page.getByRole('link', { name: copy.statement.seeExample }).click()
  await expect(page.getByRole('heading', { name: copy.registry.title })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: wizard.preview })).toBeVisible()
  await page.getByRole('button', { name: copy.statement.change }).click()
  await expect(answerRadio(page, wizard.use, 'Nie')).toBeChecked()
  await page.goto('/moje-deklaracje')
  await expect(page.getByText(copy.account.demo)).toBeVisible()
  await expect(page.getByLabel(copy.account.email)).toHaveCount(0)
})

test('wymagane pola mają niezależne błędy, a podgląd całej pracy pomija wyłączenia', async ({ page }) => {
  await page.goto('/utworz')
  await expect(kindSelect(page)).toHaveValue('')
  await expect(kindSelect(page).locator('option')).toHaveText([
    'Wybierz rodzaj pracy', 'Kod', 'Tekst', 'Książka', 'Ilustracja', 'Fotografia', 'Grafika',
  ])
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await chooseProfile(page, 'photo')
  await wizardButton(page, wizard.nextWhole).press('Enter')
  await expect(page.getByLabel(wizard.name)).toBeFocused()
  for (const message of [copy.validation.name, copy.validation.title, copy.validation.version]) {
    await expect(page.getByRole('alert').getByRole('link', { name: message })).toBeVisible()
  }
  await fillWork(page, 'photo', 'Plac o poranku', 'kadr 01', 'Studio Kredka')
  await wizardButton(page, wizard.nextData).click()
  await answerRadio(page, wizard.extent, wizard.unknown).check()
  await expect(page.getByText(/Zdjęcie obejmuje całą obróbkę/)).toBeVisible()
  await expect(wizardButton(page, wizard.nextScope)).toBeDisabled()
  await answerRadio(page, wizard.extent, wizard.all).check()
  await wizardButton(page, wizard.nextScope).click()
  await expect(page.getByRole('button', { name: copy.process.preview })).toBeDisabled()
  await quickAnswer(page, 'no').check()
  await page.getByRole('button', { name: copy.process.preview }).click()
  await expect(page.locator('blockquote')).toHaveText(copy.statement.none)
  await expect(page.getByText(copy.statement.whole, { exact: true })).toBeVisible()
  await expect(page.getByText(copy.statement.exclude, { exact: true })).toHaveCount(0)
})

test('odróżnia niepewność, brak odpowiedzi i brak kwalifikacji oraz czyści zależne odpowiedzi', async ({ page }) => {
  await exampleBook(page)
  await pressAnswer(page, wizard.known, 'Tak')
  await pressAnswer(page, wizard.use, 'Tak')
  await pressAnswer(page, bookConcept, 'Tak')
  await expect(page.getByText(copy.outcome.blockCreative)).toBeVisible()
  await rejectCreative(page)
  const preview = page.getByRole('button', { name: copy.process.preview })
  await expect(page.getByText(copy.outcome.missing)).toBeVisible()
  await expect(preview).toBeDisabled()
  const other = page.getByRole('checkbox', { name: copy.process.other })
  const unknown = page.getByRole('checkbox', { name: copy.process.unknown })
  await other.check()
  await expect(page.getByText(copy.outcome.blockOther)).toBeVisible()
  await unknown.check()
  await expect(page.getByText(copy.outcome.unknown)).toBeVisible()
  await expect(page.getByText(copy.outcome.blockOther)).toHaveCount(0)
  await other.uncheck()
  await unknown.uncheck()
  const selected = technicalTasks.slice(0, 3)
  for (const task of selected.slice(0, 2)) await page.getByRole('checkbox', { name: task.label, exact: true }).check()
  await pressAnswer(page, wizard.effect, 'Nie')
  await expect(page.getByRole('status').getByText(copy.process.effectText, { exact: true })).toBeVisible()
  await expect(page.getByText(copy.process.effectText, { exact: true })).toHaveCount(1)
  await expect(preview).toBeDisabled()

  for (const count of [2, 3]) {
    if (count === 3) await page.getByRole('checkbox', { name: selected[2].label, exact: true }).check()
    await expect(preview).toBeDisabled()
    await pressAnswer(page, wizard.effect, 'Tak')
    await preview.click()
    const label = signature(selected.slice(0, count).map(task => task.id))
    const badge = page.getByRole('img', { name: new RegExp(label) })
    const rendered = await badge.evaluate((element: HTMLImageElement) => {
      const svg = decodeURIComponent(element.src.split(',')[1]!)
      const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
      return [...doc.querySelectorAll('text')].map(line => line.textContent).join(' ')
    })
    expect(rendered).toContain(label)
    await page.getByRole('button', { name: copy.statement.change }).click()
  }
  await pressAnswer(page, wizard.use, 'Nie')
  await pressAnswer(page, wizard.use, 'Tak')
  await expect(answerRadio(page, bookConcept, 'Nie')).not.toBeChecked()
  await rejectCreative(page)
  await expect(page.getByRole('checkbox', { name: selected[0].label })).not.toBeChecked()
  await expect(preview).toBeDisabled()
})

test('rejestr demo pokazuje po jednym przykładzie dla każdego dostępnego rodzaju pracy', async ({ page }) => {
  await page.goto('/rejestr')
  await expect(page.getByText(copy.registry.demo)).toBeVisible()
  await expect(page).toHaveTitle(copy.extra.registryTitle)
  const examples = {
    Kod: 'Kalendarz fal', Tekst: 'Wędrówki po Kaszubach', Książka: 'Latarnia na wydmie',
    Ilustracja: 'Las o poranku', Fotografia: 'Portrety z pracowni', Grafika: 'Plakat festiwalu fal',
  }
  const kind = page.getByLabel(copy.registry.kind)
  await expect(kind.locator('option')).toHaveText(['Wszystkie rodzaje', ...Object.keys(examples)])
  await expect(page.getByRole('status')).toHaveText(copy.registry.count.replace('{count}', '6'))
  for (const [label, title] of Object.entries(examples)) {
    await kind.selectOption(label)
    await expect(page.getByRole('status')).toHaveText(copy.registry.count.replace('{count}', '1'))
    await expect(page.getByRole('link', { name: title, exact: true })).toBeVisible()
  }
})

test('rejestr demo wyszukuje po numerze i bez znaków diakrytycznych oraz czyści filtry', async ({ page }) => {
  await page.goto('/rejestr')
  const search = page.getByLabel(copy.registry.label)
  await search.fill('wedrowki po kaszubach')
  await expect(page.getByRole('status')).toHaveText(copy.registry.count.replace('{count}', '1'))
  await expect(page.getByRole('link', { name: 'Wędrówki po Kaszubach', exact: true })).toBeVisible()
  for (const params of [{ kind: 'Podcast' }, { q: 'glosy miasta' }]) {
    const archived = await page.request.get('/api/rejestr', { params })
    expect(await archived.json()).toMatchObject({ entries: [], total: 0 })
  }
  await search.fill('ZA-2026-0001')
  await expect(page.getByRole('link', { name: 'Latarnia na wydmie', exact: true })).toBeVisible()
  const compact = page.waitForResponse(response => new URL(response.url()).searchParams.get('q') === 'za20260001')
  await search.fill('za20260001')
  const result = await (await compact).json()
  expect(result.entries.map((entry: { number: string }) => entry.number)).toEqual(['ZA-2026-0001'])
  await expect(page.getByRole('link', { name: 'Latarnia na wydmie', exact: true })).toBeVisible()
  await page.getByLabel(copy.registry.kind).selectOption('Fotografia')
  await expect(page.getByRole('heading', { name: copy.registry.noMatchFiltered })).toBeVisible()
  await page.getByRole('button', { name: copy.registry.clear }).click()
  await expect(page.getByRole('status')).toHaveText(copy.registry.count.replace('{count}', '6'))
  await expect(page.getByLabel(copy.registry.kind)).toHaveValue('')
  await expect(search).toHaveValue('')
  const missing = await page.goto('/d/ZA-2026-9999')
  expect(missing?.status()).toBe(404)
  await expect(page.getByText(copy.entry.missing)).toBeVisible()
})

test('odrzuca sprzeczny zakres, wskazuje pole i pozwala zachować poprawiony szkic', async ({ page }) => {
  await exampleBook(page, 'scope')
  await wizardButton(page, 'Dodaj własną część').click()
  await rowState(page, 'Własna część 1', 'excluded')
  const field = page.getByLabel('Nazwa własnej części')
  await field.fill('TEKST główny')
  const submit = wizardButton(page, wizard.nextScope)
  await submit.press('Enter')
  await expect(field).toBeFocused()
  await expect(page.getByRole('alert').getByRole('link', { name: /Ta nazwa jest już na liście/ })).toBeVisible()
  await expect(field).toHaveValue('TEKST główny')
  await field.fill('Wkładka z mapą')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await submit.click()
  await expect(page.getByRole('heading', { name: wizard.process })).toBeVisible()
  await noAI(page)
  await page.getByRole('button', { name: copy.process.preview }).click()
  await expect(page.getByRole('list', { name: 'Części poza deklaracją' })).toContainText('Wkładka z mapą')
  await expect(page.locator('blockquote')).toHaveText(copy.statement.nonePart)
})

test('wraca do tych samych wyników przez historię i link oraz czyści zapamiętane kryteria', async ({ page }) => {
  await page.goto('/rejestr')
  const search = page.getByLabel(copy.registry.label)
  const kind = page.getByLabel(copy.registry.kind)
  const ai = page.getByRole('combobox', { name: copy.registry.ai, exact: true })
  const result = page.getByRole('link', { name: 'Portrety z pracowni', exact: true })

  await search.fill('portrety z pracowni')
  await kind.selectOption('Fotografia')
  await expect(page.getByRole('status')).toHaveText(copy.registry.count.replace('{count}', '1'))
  await expect(result).toHaveAttribute('href', '/d/ZA-2026-0002')
  await result.click()
  await expect(page.getByRole('heading', { name: 'Portrety z pracowni' })).toBeVisible()
  await page.goBack()
  await expect(search).toHaveValue('portrety z pracowni')
  await expect(kind).toHaveValue('Fotografia')
  await expect(page.getByRole('status')).toHaveText(copy.registry.count.replace('{count}', '1'))

  await ai.selectOption('help')
  await expect(result).toBeVisible()
  await result.click()
  await expect(page).toHaveURL(/\/d\/ZA-2026-0002$/)
  await page.goBack()
  await expect(ai).toHaveValue('help')
  await expect(result).toBeFocused()
  await result.press('Enter')
  await page.getByRole('link', { name: 'Wróć do wyników' }).click()
  await expect(search).toHaveValue('portrety z pracowni')
  await expect(kind).toHaveValue('Fotografia')
  await expect(ai).toHaveValue('help')
  await expect(page.getByRole('status')).toHaveText(copy.registry.count.replace('{count}', '1'))

  await kind.selectOption('Książka')
  await expect(page.getByRole('heading', { name: copy.registry.noMatchFiltered })).toBeVisible()
  await page.getByRole('button', { name: copy.registry.clear }).click()
  await result.click()
  await page.getByRole('link', { name: 'Wróć do wyników' }).click()
  await expect(search).toHaveValue('')
  await expect(kind).toHaveValue('')
  await expect(ai).toHaveValue('')
  await expect(page.getByRole('status')).toHaveText(copy.registry.count.replace('{count}', '6'))
  await page.goto('/d/ZA-2026-0003')
  await expect(page.getByRole('heading', { name: 'Głosy miasta' })).toBeVisible()
  await expect(page.getByRole('link', { name: copy.entry.back })).toBeVisible()
})

test('wyszukuje pełny numer wklejony z typograficznym łącznikiem', async ({ page }) => {
  await page.goto('/rejestr')
  const search = page.getByLabel(copy.registry.label)
  for (const number of ['ZA-2026-0001', 'ZA20260001', 'ZA 2026 0001', 'ZA\u20112026\u20110001']) {
    await search.fill('wedrowki po kaszubach')
    await expect(page.getByRole('link', { name: 'Wędrówki po Kaszubach', exact: true })).toBeVisible()
    const request = page.waitForResponse(response => new URL(response.url()).searchParams.get('q') === number)
    await search.fill(number)
    const result = await (await request).json()
    expect(result.entries.map((entry: { number: string }) => entry.number)).toEqual(['ZA-2026-0001'])
    await expect(search).toHaveValue(number)
    await expect(page.getByRole('link', { name: 'Latarnia na wydmie', exact: true })).toHaveAttribute('href', '/d/ZA-2026-0001')
  }
})

test('powrót z wpisu odtwarza przewinięcie i fokus na dłuższej liście', async ({ page }) => {
  await page.goto('/rejestr')
  await expect(page.getByRole('searchbox')).toBeEnabled()
  const result = page.getByRole('link', { name: 'Plakat festiwalu fal', exact: true })
  await result.scrollIntoViewIfNeeded()
  const position = await page.evaluate(() => window.scrollY)
  expect(position).toBeGreaterThan(0)
  await result.press('Enter')
  await expect(page.getByRole('heading', { name: 'Plakat festiwalu fal' })).toBeVisible()
  const back = page.getByRole('link', { name: copy.entry.backToResults })
  await expect(back).toBeVisible()
  await back.click()
  await expect(result).toBeFocused()
  await expect(result).toBeInViewport()
  await expect.poll(() => page.evaluate(top => Math.abs(window.scrollY - top), position)).toBeLessThan(4)
})

test('spóźniona odpowiedź nie zastępuje listy dla aktualnego zapytania', async ({ page }) => {
  await page.goto('/rejestr')
  const pending = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  const delivered = Promise.withResolvers<void>()
  await page.route(url => url.pathname === '/api/rejestr' && url.searchParams.get('q') === 'latarnia', async (route) => {
    const response = await route.fetch()
    pending.resolve()
    await release.promise
    await route.fulfill({ response }).catch(() => undefined)
    delivered.resolve()
  })

  const search = page.getByLabel(copy.registry.label)
  await search.fill('latarnia')
  await pending.promise
  await search.fill('wedrowki po kaszubach')
  const result = page.getByRole('link', { name: 'Wędrówki po Kaszubach', exact: true })
  try {
    await expect(result).toBeVisible()
  } finally {
    release.resolve()
  }
  await delivered.promise
  await expect(result).toBeVisible()
  await expect(page.getByRole('link', { name: 'Latarnia na wydmie', exact: true })).toHaveCount(0)
})

test('blokuje okładkę z danych przykładu i ostrzega o możliwej sprzeczności ze spójnikiem', async ({ page }) => {
  await exampleBook(page, 'scope')
  await wizardButton(page, 'Dodaj własną część').click()
  await rowState(page, 'Własna część 1', 'excluded')
  const name = page.getByLabel('Nazwa własnej części')
  await name.fill('okładka')
  await wizardButton(page, wizard.nextScope).click()
  await expect(name).toBeFocused()
  await name.fill('ilustracje i okładka')
  await expect(page.getByText(/to jedna część/)).toBeVisible()
  await name.fill('Światło i cień')
  await expect(page.getByText(/to jedna część/)).toHaveCount(0)
  await wizardButton(page, wizard.nextScope).click()
  await expect(page.getByRole('heading', { name: wizard.process })).toBeVisible()
  await wizardButton(page, wizard.back).click()
  await expect(name).toHaveValue('Światło i cień')
  await page.goto('/d/ZA-2026-0001')
  await expect(page.getByText('ilustracje i okładka', { exact: true })).toBeVisible()
})

test('dobiera wskazówki sprawdzenia wyniku do źródeł i plików oraz wymaga ponownej odpowiedzi', async ({ page }) => {
  await exampleBook(page)
  await pressAnswer(page, wizard.known, 'Tak')
  await pressAnswer(page, wizard.use, 'Tak')
  await rejectCreative(page)

  const sources = page.getByRole('checkbox', { name: 'Wyszukanie źródeł', exact: true })
  const files = page.getByRole('checkbox', { name: /Porządkowanie plików/ })
  const effect = page.getByRole('group', { name: wizard.effect })
  const review = page.getByRole('status').filter({ hasText: wizard.wait })
  const preview = page.getByRole('button', { name: copy.process.preview })
  await sources.check()
  await expect(effect).toHaveAccessibleDescription(copy.process.effectSearch)
  await expect(effect.getByText(/przedstawiona scena/)).toHaveCount(0)
  await pressAnswer(page, wizard.effect, 'Nie')
  await expect(review.getByText(copy.process.effectSearch, { exact: true })).toBeVisible()
  await expect(page.getByText(copy.process.effectSearch, { exact: true })).toHaveCount(1)
  await expect(review.getByText(copy.outcome.effect, { exact: true })).toHaveCount(0)
  await expect(preview).toBeDisabled()

  await files.check()
  await expect(effect.getByLabel('Nie', { exact: true })).not.toBeChecked()
  await pressAnswer(page, wizard.effect, 'Nie wiem')
  for (const hint of [copy.process.effectSearch, copy.process.effectFiles]) {
    await expect(review.getByText(hint, { exact: true })).toBeVisible()
    await expect(page.getByText(hint, { exact: true })).toHaveCount(1)
  }
  await sources.uncheck()
  await expect(effect.getByLabel('Nie wiem', { exact: true })).not.toBeChecked()
  await pressAnswer(page, wizard.effect, 'Nie wiem')
  await expect(review.getByText(copy.process.effectFiles, { exact: true })).toBeVisible()
  await expect(page.getByText(copy.process.effectSearch, { exact: true })).toHaveCount(0)
  await expect(preview).toBeDisabled()

  await sources.check()
  await pressAnswer(page, wizard.effect, 'Tak')
  await preview.click()
  await expect(page.getByRole('img', { name: new RegExp(signature(['search', 'organize'])) })).toBeVisible()
})

test('ponawia wyszukiwanie numeru bez filtrów i zachowuje je po powrocie', async ({ page }) => {
  await page.goto('/rejestr')
  const search = page.getByRole('searchbox')
  const kind = page.getByRole('combobox', { name: copy.registry.kind, exact: true })
  const ai = page.getByRole('combobox', { name: copy.registry.ai, exact: true })
  const widen = page.getByRole('button', { name: copy.registry.searchWithoutFilters })
  await kind.selectOption('Fotografia')
  await ai.selectOption('help')
  const typed = 'ZA\u20112026\u20110001'
  await search.fill(typed)
  await expect(page.getByRole('heading', { name: copy.registry.noMatchFiltered })).toBeVisible()
  await expect(page.getByText(copy.registry.noMatchFilteredHelp, { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: copy.registry.clear })).toBeVisible()
  await widen.click()
  await expect(search).toHaveValue(typed)
  await expect(kind).toHaveValue('')
  await expect(ai).toHaveValue('')
  await expect(page.getByRole('status')).toHaveText(copy.registry.count.replace('{count}', '1'))
  await page.getByRole('link', { name: 'Latarnia na wydmie', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Latarnia na wydmie', exact: true })).toBeVisible()
  await page.getByRole('link', { name: copy.entry.backToResults }).click()
  await expect(search).toHaveValue(typed)
  await expect(kind).toHaveValue('')
  await expect(ai).toHaveValue('')
  await search.fill('ZA-2026-9999')
  await expect(page.getByRole('heading', { name: copy.registry.noMatch, exact: true })).toBeVisible()
  await expect(widen).toHaveCount(0)
})

const editingAnswers = [
  [wizard.known, 'Tak'],
  [wizard.use, 'Tak'],
  [bookConcept, 'Nie'],
  [wizard.rest, 'Nie'],
  [wizard.effect, 'Tak'],
] as const
const editingTasks = ['Poprawa literówek', 'Korekta interpunkcji'] as const
const editingSignature = signature(['typos', 'punctuation'])

async function previewExampleBook(page: Page) {
  await exampleBook(page)
  await pressAnswer(page, wizard.known, 'Tak')
  await pressAnswer(page, wizard.use, 'Tak')
  await rejectCreative(page)
  for (const task of editingTasks) await taskCheckbox(page, task).check()
  await pressAnswer(page, wizard.effect, 'Tak')
  await wizardButton(page, copy.process.preview).click()
  await expect(page.getByRole('img', { name: new RegExp(editingSignature) })).toBeVisible()
}

async function returnToWork(page: Page) {
  await wizardButton(page, 'Zmień dane').click()
}

test('cofnięcie edycji zachowuje odpowiedzi profilu, czynności i podpis znaku', async ({ page }) => {
  await previewExampleBook(page)
  const next = wizardButton(page, wizard.nextScope)
  const preview = wizardButton(page, copy.process.preview)
  const title = page.getByLabel('Tytuł książki')
  const badge = page.getByRole('img', { name: new RegExp(editingSignature) })

  for (const edit of ['bez edycji', 'cofnięcie litery', 'końcowa spacja', 'poprawa wyłączeń']) {
    await test.step(edit, async () => {
      await returnToWork(page)
      if (edit === 'cofnięcie litery') {
        const original = await title.inputValue()
        await title.press('End')
        await title.press('x')
        await expect(title).toHaveValue(`${original}x`)
        await title.press('Backspace')
        await expect(title).toHaveValue(original)
      } else if (edit === 'końcowa spacja') {
        const withSpace = `${await title.inputValue()} `
        await title.fill(withSpace)
        await expect(title).toHaveValue(withSpace)
      }
      await wizardButton(page, wizard.nextData).click()
      if (edit === 'poprawa wyłączeń') {
        await rowState(page, 'okładka', 'absent')
        await rowState(page, 'ilustracje', 'absent')
        await next.click()
        await expect(page.getByRole('alert').getByRole('link', { name: /Wskaż przynajmniej jedną część poza deklaracją/ })).toBeVisible()
        await rowState(page, 'okładka', 'excluded')
        await rowState(page, 'ilustracje', 'excluded')
      }
      await next.click()
      for (const [question, value] of editingAnswers) await expect(answerRadio(page, question, value)).toBeChecked()
      for (const task of editingTasks) await expect(taskCheckbox(page, task)).toBeChecked()
      await expect(preview).toBeEnabled()
      await preview.click()
      await expect(badge).toBeVisible()
    })
  }
})

test('zmiana wydania albo podpisywanej części wymaga nowych odpowiedzi', async ({ page }) => {
  for (const changed of ['wydanie', 'zakres']) {
    await test.step(changed, async () => {
      await previewExampleBook(page)
      if (changed === 'wydanie') {
        await returnToWork(page)
        await page.getByLabel('Wydanie lub data').fill('wydanie II')
        await wizardButton(page, wizard.nextData).click()
      } else {
        await wizardButton(page, 'Zmień zakres').click()
        await rowState(page, 'tekst główny', 'excluded')
        await rowState(page, 'okładka', 'included')
      }
      await wizardButton(page, wizard.nextScope).click()
      await expect(page.getByText(copy.process.workChanged, { exact: true })).toBeVisible()
      await expect(answerRadio(page, wizard.known, 'Tak')).not.toBeChecked()
      await expect(page.getByRole('checkbox')).toHaveCount(0)
      await expect(wizardButton(page, copy.process.preview)).toBeDisabled()
    })
  }
})

test('odznaczenie czynności i rozpoczęcie od nowa unieważniają poprzednią ocenę', async ({ page }) => {
  await previewExampleBook(page)
  await wizardButton(page, copy.statement.change).click()
  await taskCheckbox(page, editingTasks[1]).uncheck()
  const preview = wizardButton(page, copy.process.preview)
  await expect(answerRadio(page, wizard.effect, 'Tak')).not.toBeChecked()
  await expect(preview).toBeDisabled()
  await pressAnswer(page, wizard.effect, 'Tak')
  await preview.click()
  await expect(page.getByRole('img', { name: new RegExp(signature(['typos'])) })).toBeVisible()
  await expect(page.getByRole('img', { name: new RegExp(editingSignature) })).toHaveCount(0)

  await wizardButton(page, copy.statement.again).click()
  await expect(kindSelect(page)).toHaveValue('')
  await wizardButton(page, copy.extra.fill).click()
  await wizardButton(page, wizard.nextData).click()
  await wizardButton(page, wizard.nextScope).click()
  await expect(answerRadio(page, wizard.known, 'Tak')).not.toBeChecked()
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  await expect(preview).toBeDisabled()
})
