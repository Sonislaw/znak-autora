import { expect, test } from '@playwright/test'
import type { Page, TestInfo } from '@playwright/test'
import {
  media, selectedSubsetPart, variantExample, variantHeading, variantKey, variantWorkFields, variants,
} from '../../shared/personalizacja'
import type { Variant } from '../../shared/personalizacja'
import { newProfileIds, profiles } from '../../shared/profiles'
import type { ProfileId } from '../../shared/profiles'
import { signature, technicalTasks } from '../../shared/zasady'
import copy from '../../shared/teksty-pl.json' with { type: 'json' }
import {
  answer, button, chooseProfile, creativeChecks, fillWork, kindSelect, openWorkDetails, quickAnswer, radio,
  rejectCreative, rowState, scopeRow, task, wizard,
} from '../support/wizard'

const known = /^Czy wiesz, jak powstał/
const use = /^Czy (?:na którymkolwiek etapie|przy tworzeniu lub obróbce)/
const proceed = (page: Page) => button(page, wizard.nextScope)
const preview = (page: Page) => button(page, copy.process.preview)
const approval = (page: Page) => page.getByRole('checkbox', { name: 'Potwierdzam publiczne oznaczenie zakresu', exact: true })
const badge = (page: Page) => page.getByRole('img', { name: /Podgląd bez kodu QR/ })

function variantOf(kind: ProfileId, value: string) {
  return variants.find(variant => variant.kind === kind && variant.value === value)!
}

function selector(page: Page, variant: Variant) {
  return page.getByLabel(profiles[variant.kind].fields.find(field => field.id === variant.selector)!.label, { exact: true })
}

async function openVariant(page: Page, variant: Variant, example: 'variant' | 'profile' = 'variant') {
  await page.goto('/utworz')
  await chooseProfile(page, variant.kind)
  if (example === 'profile') await button(page, wizard.fill).click()
  await openWorkDetails(page)
  await selector(page, variant).selectOption(variant.value)
  await expect(page.getByRole('heading', { name: variantHeading(variant) })).toBeVisible()
  if (example === 'variant') await button(page, 'Wstaw przykład dla tego wariantu').click()
}

async function answerNoAI(page: Page) {
  const quick = quickAnswer(page, 'no')
  if (await quick.isVisible()) {
    await quick.check()
    return
  }
  await answer(page, known, 'Tak')
  await answer(page, use, 'Nie')
}

async function answerAi(page: Page) {
  const quick = quickAnswer(page, 'yes')
  if (await quick.isVisible()) {
    await quick.check()
    return
  }
  await answer(page, known, 'Tak')
  await answer(page, use, 'Tak')
}

async function unchangedNoAI(page: Page) {
  const quick = quickAnswer(page, 'no')
  await expect(await quick.isVisible() ? quick : radio(page, use, 'Nie')).toBeChecked()
}

async function unansweredProcess(page: Page) {
  const quick = quickAnswer(page, 'yes')
  await expect(await quick.isVisible() ? quick : radio(page, known, 'Tak')).not.toBeChecked()
  await expect(preview(page)).toBeDisabled()
}

async function approve(page: Page) {
  if (await approval(page).count()) await approval(page).check()
}

async function capture(page: Page, info: TestInfo, file: string) {
  if (process.env.ZNAK_AUTORA_CAPTURE === '1' && info.project.name === 'chromium') {
    await page.screenshot({ path: `screenshots/personalizacja-53/po/${file}.png`, fullPage: true })
  }
}

async function svgWords(page: Page) {
  return badge(page).evaluate((image: HTMLImageElement) => {
    const svg = new DOMParser().parseFromString(decodeURIComponent(image.src.split(',')[1]!), 'image/svg+xml')
    return [...svg.querySelectorAll('text')].map(line => line.textContent).join(' ')
  })
}

for (const variant of variants.filter(item => newProfileIds.includes(item.kind))) {
  test(`Wariant ${variant.kind}/${variant.value} · przykład, dwa zakresy i wyniki`, async ({ page }) => {
    await openVariant(page, variant)
    const example = variantExample(variant)
    const labels = variantWorkFields(variant)
    await expect(page.getByLabel(labels.title, { exact: true })).toHaveValue(example.title)
    await expect(page.getByLabel(labels.version, { exact: true })).toHaveValue(example.version)
    await expect(page.getByText(variant.fieldLabel, { exact: false }).first()).toBeVisible()
    await button(page, wizard.nextData).click()
    for (const part of variant.primaryParts) {
      const state = example.included.includes(part.id) ? wizard.included
        : example.excluded.includes(part.id) ? wizard.excluded : wizard.absent
      await expect(radio(page, part.label, state)).toBeChecked()
    }
    await approve(page)
    await proceed(page).click()
    await unansweredProcess(page)
    await answer(page, known, 'Nie wiem')
    await expect(preview(page)).toBeDisabled()
    await expect(page.getByRole('status').filter({ hasText: wizard.wait })).toBeVisible()
    await answerAi(page)
    const first = await creativeChecks(page).first().locator('legend').innerText()
    await answer(page, first, 'Tak')
    await expect(preview(page)).toBeDisabled()
    await expect(page.getByRole('status').filter({ hasText: wizard.block })).toBeVisible()
    await rejectCreative(page)
    const expected = media[variant.primaryParts[0]!.medium].first[0]!
    const action = technicalTasks.find(item => item.id === expected)!
    await expect(page.getByRole('group', { name: copy.process.tasks, exact: true }).getByRole('checkbox').first()).toHaveAccessibleName(action.label)
    await task(page, action.label).check()
    await answer(page, wizard.effect, 'Tak')
    await preview(page).click()
    await expect(badge(page)).toHaveAccessibleName(new RegExp(signature([expected])))
    await expect(page.getByRole('list', { name: 'Części poza deklaracją' }))
      .toContainText(variant.primaryParts.find(part => example.excluded.includes(part.id))!.label)

    await button(page, 'Zmień zakres').click()
    const whole = variant.anchor === 'fragment' ? 'Cały wskazany fragment'
      : variantKey(variant) === 'photo.series' && selectedSubsetPart(variant) ? 'Wszystkie wskazane kadry' : wizard.all
    await radio(page, wizard.extent, whole).check()
    await proceed(page).click()
    await unansweredProcess(page)
    await answerNoAI(page)
    await preview(page).click()
    await expect(badge(page)).toHaveAccessibleName(/Bez użycia AI/)
    if (variant.anchor === 'fragment') await expect(badge(page)).not.toHaveAccessibleName(/Cała praca/)

    await button(page, 'Zmień dane').click()
    await selector(page, variant).selectOption('')
    await selector(page, variant).selectOption(variant.value)
    await button(page, wizard.nextData).click()
    await proceed(page).click()
    await unchangedNoAI(page)
    await preview(page).click()
    await expect(badge(page)).toHaveAccessibleName(/Bez użycia AI/)
  })
}

async function transferredFrames(page: Page) {
  const series = variantOf('photo', 'series')
  await openVariant(page, series, 'profile')
  await page.getByLabel('Numery lub nazwy ujęć', { exact: true }).fill('kadry 03–07')
  await button(page, 'Dodaj do zakresu').click()
  await rowState(page, 'pozostałe kadry', 'excluded')
  await page.getByRole('combobox', { name: 'Część do doprecyzowania', exact: true }).selectOption('image')
  await button(page, 'Dodaj do zakresu').click()
  await button(page, 'Dodaj do zakresu').click()
  const qualifier = scopeRow(page, 'wybrane kadry').getByLabel('Doprecyzowanie części (opcjonalne)')
  await expect(qualifier).toHaveValue('kadry 03–07')
  return { series, qualifier }
}

test('Fotografia · aktualizacja numerów i zmiana serii na jedno zdjęcie', async ({ page }, info) => {
  const { series, qualifier } = await transferredFrames(page)
  await proceed(page).click()
  await answerNoAI(page)
  await preview(page).click()
  await expect(badge(page)).toHaveAccessibleName(/kadry 03–07/)
  await button(page, 'Zmień dane').click()
  await page.getByLabel('Numery lub nazwy ujęć', { exact: true }).fill('kadry 08–10')
  await button(page, wizard.nextData).click()
  await expect(page.getByText(/Zamienić „kadry 03–07” na „kadry 08–10”/)).toBeVisible()
  await proceed(page).click()
  await expect(page.getByRole('alert').getByRole('link', { name: /Sprawdź pozycje/ })).toBeVisible()
  await button(page, 'Zastąp aktualną wartością').click()
  await expect(qualifier).toHaveValue('kadry 08–10')
  await proceed(page).click()
  await answerNoAI(page)
  await preview(page).click()
  await expect(badge(page)).toHaveAccessibleName(/kadry 08–10/)
  await expect(badge(page)).not.toHaveAccessibleName(/03–07/)
  await button(page, 'Zmień dane').click()
  await selector(page, series).selectOption('single')
  await selector(page, series).selectOption('series')
  await button(page, wizard.nextData).click()
  await proceed(page).click()
  await unchangedNoAI(page)
  await preview(page).click()
  await button(page, 'Zmień dane').click()
  await selector(page, series).selectOption('single')
  await expect(page.getByLabel('Numery lub nazwy ujęć', { exact: true })).toHaveCount(0)
  await button(page, wizard.nextData).click()
  await expect(page.getByText(/Usunęliśmy numery serii z zakresu/)).toBeVisible()
  await button(page, 'Usuń z rozpiski').click()
  await expect(scopeRow(page, 'zdjęcie').getByLabel('Doprecyzowanie części (opcjonalne)')).toHaveValue('')
  await proceed(page).click()
  await expect(page.getByText(/08–10/)).toHaveCount(0)
  await answerNoAI(page)
  await preview(page).click()
  await expect(badge(page)).not.toHaveAccessibleName(/03–07|08–10/)
  expect(await svgWords(page)).not.toMatch(/03–07|08–10/)
  await capture(page, info, 'fotografia-zmiana')
})

test('Fotografia · zachowuje ręcznie zmienione doprecyzowanie do świadomego rozstrzygnięcia', async ({ page }) => {
  const { series, qualifier } = await transferredFrames(page)
  const manual = 'kadry 03–07 · odbitki papierowe'
  await qualifier.fill(manual)
  await proceed(page).click()
  await answerNoAI(page)
  await preview(page).click()
  await button(page, 'Zmień dane').click()
  await selector(page, series).selectOption('single')
  await button(page, wizard.nextData).click()
  await expect(page.getByText(/był edytowany ręcznie/)).toBeVisible()
  await button(page, 'Usuń z rozpiski').click()
  await proceed(page).click()
  await expect(page.getByRole('alert').getByRole('link', { name: /Sprawdź pozycje/ })).toBeVisible()
  const kept = scopeRow(page, 'zdjęcie').getByLabel('Doprecyzowanie części (opcjonalne)')
  await expect(kept).toHaveValue(manual)
  await button(page, 'Zachowaj jako własny opis').click()
  await proceed(page).click()
  await answerNoAI(page)
  await preview(page).click()
  await expect(badge(page)).toHaveAccessibleName(/odbitki papierowe/)
})

test('Książka · fotografie i tekst zaczynają listę od właściwych czynności', async ({ page }, info) => {
  await openVariant(page, variantOf('book', 'print'))
  await button(page, wizard.nextData).click()
  await rowState(page, 'tekst główny', 'excluded')
  await rowState(page, 'fotografie', 'included')
  await scopeRow(page, 'fotografie').getByLabel('Doprecyzowanie części (opcjonalne)').fill('s. 8–12')
  await proceed(page).click()
  await answerAi(page)
  await expect(creativeChecks(page)).toHaveCount(2)
  await expect(page.getByRole('group', { name: /rozdział|lektor|okładk/i })).toHaveCount(0)
  await rejectCreative(page)
  const choices = page.getByRole('group', { name: copy.process.tasks, exact: true }).getByRole('checkbox')
  await expect(choices.nth(0)).toHaveAccessibleName('Redukcja szumu')
  await expect(choices.nth(1)).toHaveAccessibleName('Zaznaczenie obszaru do ręcznej edycji')
  await capture(page, info, 'ksiazka-fotografie')
  await task(page, 'Redukcja szumu').check()
  await answer(page, wizard.effect, 'Tak')
  await preview(page).click()
  expect(await svgWords(page)).toContain('Fotografie · s. 8–12')
  await button(page, 'Zmień zakres').click()
  await rowState(page, 'fotografie', 'excluded')
  await rowState(page, 'tekst główny', 'included')
  await proceed(page).click()
  await answerAi(page)
  await rejectCreative(page)
  await expect(choices.nth(0)).toHaveAccessibleName('Poprawa literówek')
  await expect(choices.nth(1)).toHaveAccessibleName('Korekta interpunkcji')
})

test('Druk · nagranie pojawia się dopiero po dołączeniu i znika po usunięciu', async ({ page }) => {
  await openVariant(page, variantOf('book', 'print'))
  await button(page, wizard.nextData).click()
  await radio(page, wizard.extent, wizard.all).check()
  await proceed(page).click()
  await answerAi(page)
  const audio = page.getByRole('group', { name: /głos, fragment wykonania/ })
  await expect(audio).toHaveCount(0)
  await button(page, wizard.back).click()
  await page.getByText('Dodatkowe media objęte deklaracją', { exact: true }).click()
  await task(page, 'Dźwięk').check()
  await proceed(page).click()
  await answerAi(page)
  await expect(audio).toBeVisible()
  await expect(audio.getByRole('radio', { name: 'Tak', exact: true })).not.toBeChecked()
  await answer(page, /głos, fragment wykonania/, 'Tak')
  await expect(preview(page)).toBeDisabled()
  await button(page, wizard.back).click()
  await page.getByText('Dodatkowe media objęte deklaracją', { exact: true }).click()
  await task(page, 'Dźwięk').uncheck()
  await proceed(page).click()
  await answerAi(page)
  await expect(audio).toHaveCount(0)
  await rejectCreative(page)
  await task(page, 'Poprawa literówek').check()
  await answer(page, wizard.effect, 'Tak')
  await expect(preview(page)).toBeEnabled()
})

test('Wywiad · dobiera pytania do podpisywanej części rozmowy', async ({ page }, info) => {
  await openVariant(page, variantOf('text', 'interview'))
  await button(page, wizard.nextData).click()
  await expect(radio(page, 'pytania prowadzącego', wizard.included)).toBeChecked()
  await expect(scopeRow(page, 'wypowiedzi rozmówcy')).toBeVisible()
  await expect(scopeRow(page, 'ilustracje')).toHaveCount(0)
  await capture(page, info, 'wywiad')
  await proceed(page).click()
  await answerAi(page)
  await expect(page.getByRole('group', { name: /AI wymyśliła pytania lub kolejność tematów/ })).toBeVisible()
  await button(page, wizard.back).click()
  await rowState(page, 'pytania prowadzącego', 'excluded')
  await rowState(page, 'wypowiedzi rozmówcy', 'included')
  await proceed(page).click()
  await answerAi(page)
  await expect(page.getByRole('group', { name: /AI dopisała, skróciła, przetłumaczyła/ })).toBeVisible()
  await expect(page.getByRole('group', { name: /wymyśliła pytania lub kolejność tematów/ })).toHaveCount(0)
})

test('Moduł i biblioteka · alias identyfikuje wersję, a prywatna ścieżka pozostaje w szkicu', async ({ page }) => {
  const module = variantOf('code', 'module')
  await openVariant(page, module)
  await page.getByLabel('Ścieżka w publicznym projekcie', { exact: true }).fill('internal/calendar')
  await button(page, wizard.nextData).click()
  await radio(page, wizard.extent, wizard.all).check()
  await page.getByRole('radio', { name: 'Podaj publiczny alias', exact: true }).check()
  await page.getByRole('textbox', { name: 'Publiczne oznaczenie zakresu', exact: true }).fill('Kalendarz')
  await approve(page)
  await proceed(page).click()
  await answerNoAI(page)
  await preview(page).click()
  await expect(badge(page)).toHaveAccessibleName(/Moduł programu · Kalendarz/)
  expect(await svgWords(page)).not.toContain('internal/calendar')
  await button(page, 'Zmień dane').click()
  await selector(page, module).selectOption('library')
  await button(page, wizard.nextData).click()
  await proceed(page).click()
  await unansweredProcess(page)
  await answerNoAI(page)
  await preview(page).click()
  await expect(badge(page)).not.toHaveAccessibleName(/internal\/calendar|Moduł programu/)
})

test('Seria zdjęć · zmiana ujęć w przeniesionej granicy przedmiotu', async ({ page }) => {
  await openVariant(page, variantOf('photo', 'series'))
  const frames = page.getByLabel('Numery lub nazwy ujęć', { exact: true })
  await frames.fill('kadry 04–06')
  await button(page, 'Dodaj do zakresu').click()
  await button(page, 'Użyj w oznaczeniu przedmiotu').click()
  await approve(page)
  await radio(page, wizard.extent, 'Wszystkie wskazane kadry').check()
  await proceed(page).click()
  await answerNoAI(page)
  await preview(page).click()
  expect(await svgWords(page)).toContain('kadry 04–06')
  await button(page, 'Zmień dane').click()
  await frames.fill('kadry 09–11')
  await button(page, wizard.nextData).click()
  await expect(page.getByText(/Zamienić „kadry 04–06” na „kadry 09–11”/)).toBeVisible()
  await button(page, 'Zastąp aktualną wartością').click()
  await expect(approval(page)).not.toBeChecked()
  await approve(page)
  await proceed(page).click()
  await answerNoAI(page)
  await preview(page).click()
  expect(await svgWords(page)).toContain('kadry 09–11')
  expect(await svgWords(page)).not.toContain('kadry 04–06')
})

test('320 i 390 px · obsługa klawiaturą i pełne długie oznaczenie', async ({ page }) => {
  const fits = () => expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/utworz')
  const kind = kindSelect(page)
  await expect(kind).toBeEnabled()
  await chooseProfile(page, 'code')
  await openWorkDetails(page)
  const variant = variantOf('code', 'module')
  await selector(page, variant).selectOption('module')
  await fillWork(page, 'code', 'Żółć i światło nad Wisłą', 'v1.4.0', 'Łucja Wydma', variant)
  const longName = 'ŁódźŻółtaĆmaNadŹródłem'.repeat(3)
  await fits()
  await button(page, wizard.nextData).press('Enter')
  await expect(page.getByRole('heading', { name: wizard.scope })).toBeFocused()
  await radio(page, wizard.extent, wizard.all).check()
  await page.getByRole('radio', { name: 'Podaj publiczny alias', exact: true }).check()
  await page.getByLabel('Publiczne oznaczenie zakresu', { exact: true }).fill(longName)
  await approve(page)
  await proceed(page).press('Enter')
  await answerNoAI(page)
  await preview(page).press('Enter')
  await expect(badge(page)).toHaveAccessibleName(new RegExp(longName))
  await fits()
  await page.setViewportSize({ width: 390, height: 800 })
  await fits()
  const metrics = await page.context().newCDPSession(page)
  await metrics.send('Emulation.setDeviceMetricsOverride', {
    width: 320, height: 450, screenWidth: 640, screenHeight: 900, deviceScaleFactor: 2, mobile: false,
  })
  await expect.poll(() => page.evaluate(() => [document.documentElement.clientWidth, devicePixelRatio])).toEqual([320, 2])
  await fits()
})
