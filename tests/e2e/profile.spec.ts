import { expect, test } from '@playwright/test'
import type { Page, TestInfo } from '@playwright/test'
import { newProfileIds, profiles } from '../../shared/profiles'
import type { ProfileId } from '../../shared/profiles'
import copy from '../../shared/teksty-pl.json' with { type: 'json' }
import { signature, technicalTasks } from '../../shared/zasady'
import {
  answer, button, chooseProfile, creativeChecks, exampleBook, fillWork, kindSelect, noAI, openWorkDetails,
  quickAnswer, radio, rejectCreative, rowState, scopeRow, task, wizard,
} from '../support/wizard'

const preview = (page: Page) => button(page, copy.process.preview)
const status = (page: Page) => page.getByRole('main').getByRole('status')
const navigation = (page: Page) => page.getByRole('list', { name: 'Kroki formularza' })

async function example(page: Page, id: ProfileId) {
  await page.goto('/utworz')
  await chooseProfile(page, id)
  await button(page, wizard.fill).click()
  await openWorkDetails(page)
}

async function screenshot(page: Page, info: TestInfo, file: string) {
  await expect(page.getByRole('heading', { name: wizard.preview })).toBeVisible()
  await expect(page.getByRole('img', { name: /Podgląd bez kodu QR/ })).toBeVisible()
  await expect(page.locator('img[alt*="Podgląd bez kodu QR"]')).toHaveJSProperty('complete', true)
  if (process.env.ZNAK_AUTORA_CAPTURE === '1') {
    const device = info.project.name === 'mobile' ? 'telefon' : 'komputer'
    await page.screenshot({ path: `screenshots/formularz-13-rodzajow/${file}-${device}.png`, fullPage: true })
  }
}

for (const id of newProfileIds) {
  const profile = profiles[id]
  test(`${profile.kind} · krótki formularz całej pracy`, async ({ page }) => {
    await page.goto('/utworz')
    await expect(kindSelect(page).locator('option')).toHaveCount(newProfileIds.length + 1)
    await chooseProfile(page, id)
    await expect(page.getByRole('combobox')).toHaveCount(1)
    await expect(page.getByRole('textbox')).toHaveCount(3)
    await fillWork(page, id, profile.example.title, profile.example.version, profile.example.name)
    await button(page, wizard.nextWhole).click()
    await expect(page.getByRole('heading', { name: wizard.process })).toBeFocused()
    await expect(navigation(page).locator('[aria-current="step"]')).toHaveText(wizard.steps[1]!)
    await expect(quickAnswer(page, 'no')).not.toBeChecked()
    await expect(preview(page)).toBeDisabled()
    await quickAnswer(page, 'no').check()
    await expect(creativeChecks(page)).toHaveCount(0)
    await preview(page).click()
    await expect(page.getByRole('img', { name: /Bez użycia AI/ })).toBeVisible()
    await expect(page.locator('blockquote')).toHaveText(copy.statement.none)
  })

  test(`${profile.kind} · dane, zakres, kwalifikacja, podgląd i zmiana rodzaju`, async ({ page, request }) => {
    await page.goto('/utworz')
    await expect(kindSelect(page)).toHaveValue('')
    await chooseProfile(page, id)
    await expect(page.getByRole('heading', { name: wizard.data })).toBeVisible()
    await button(page, wizard.fill).click()
    await openWorkDetails(page)
    await expect(page.getByLabel(profile.title)).toHaveValue(profile.example.title)
    await expect(page.getByLabel(profile.version)).toHaveValue(profile.example.version)

    for (const field of profile.fields) {
      if (!field.when || field.type === 'select') continue
      const { when } = field
      const parent = profile.fields.find(item => item.id === when.field)
      const dependent = page.getByLabel(field.label, { exact: true })
      const select = page.getByLabel(parent!.label, { exact: true })
      await expect(dependent).toHaveCount(0)
      await select.selectOption(when.value)
      await dependent.fill(field.hint)
      if (field.id === 'module') {
        await expect(page.getByRole('checkbox', { name: `Pokaż we wpisie · ${field.label}` })).toHaveCount(0)
      } else {
        await expect(page.getByRole('checkbox', { name: `Pokaż we wpisie · ${field.label}`, includeHidden: true })).not.toBeChecked()
      }
      await select.selectOption('')
      await expect(dependent).toHaveCount(0)
    }

    await button(page, wizard.nextData).click()
    await expect(radio(page, wizard.extent, wizard.part)).toBeChecked()
    for (const part of profile.parts) {
      const expected = profile.example.included.includes(part.id) ? wizard.included
        : profile.example.excluded.includes(part.id) ? wizard.excluded : wizard.absent
      await expect(radio(page, part.label, expected)).toBeChecked()
    }
    if (profile.example.included.length > 1) {
      await expect(radio(page, wizard.grouping, wizard.same)).not.toBeChecked()
      await radio(page, wizard.grouping, wizard.same).check()
    }
    await button(page, wizard.nextScope).click()
    await answer(page, wizard.known, 'Nie wiem')
    await expect(status(page).filter({ hasText: wizard.wait })).toBeVisible()
    await expect(preview(page)).toBeDisabled()
    await answer(page, wizard.known, 'Tak')
    await answer(page, wizard.use, 'Tak')
    const check = creativeChecks(page).first().locator('legend')
    await answer(page, await check.innerText(), 'Tak')
    await expect(status(page).filter({ hasText: wizard.block })).toBeVisible()
    await expect(preview(page)).toBeDisabled()
    await rejectCreative(page)
    const first = profile.tasks[0]
    const allowed = technicalTasks.find(task => task.id === first)!
    await expect(page.getByRole('group', { name: copy.process.tasks }).getByRole('checkbox').first()).toHaveAccessibleName(allowed.label)
    await task(page, allowed.label).check()
    await answer(page, wizard.effect, 'Nie')
    await expect(preview(page)).toBeDisabled()
    await answer(page, wizard.effect, 'Tak')
    await preview(page).click()
    await expect(page.getByRole('img', { name: new RegExp(signature([allowed.id])) })).toBeVisible()
    for (const [label, expected] of [['Części objęte deklaracją', profile.example.included], ['Części poza deklaracją', profile.example.excluded]] as const) {
      const parts = page.getByRole('list', { name: label })
      await expect(parts.getByRole('listitem')).toHaveText(profile.parts.filter(part => expected.includes(part.id)).map(part => part.label))
    }

    const alternative = id === 'book' ? 'photo' : 'book'
    await navigation(page).getByRole('button', { name: wizard.steps[0], exact: true }).click()
    await button(page, wizard.fill).click()
    await button(page, 'Anuluj').click()
    await expect(button(page, wizard.fill)).toBeFocused()
    await chooseProfile(page, alternative)
    await chooseProfile(page, id)
    await navigation(page).getByRole('button', { name: wizard.steps[1], exact: true }).click()
    await expect(radio(page, wizard.effect, 'Tak')).toBeChecked()
    await task(page, allowed.label).uncheck()
    await expect(preview(page)).toBeDisabled()
    await task(page, allowed.label).check()
    await expect(radio(page, wizard.effect, 'Tak')).not.toBeChecked()

    await button(page, wizard.back).click()
    await radio(page, wizard.extent, wizard.all).check()
    await button(page, wizard.nextScope).click()
    await expect(quickAnswer(page, 'no')).not.toBeChecked()
    await noAI(page)
    await expect(page.getByRole('group', { name: /^Czy AI / })).toHaveCount(0)
    await preview(page).click()
    await expect(page.getByRole('img', { name: /Bez użycia AI.*Cała praca/ })).toBeVisible()
    await expect(page.getByRole('list', { name: 'Części poza deklaracją' })).toHaveCount(0)
    await navigation(page).getByRole('button', { name: wizard.steps[0], exact: true }).click()
    await chooseProfile(page, alternative)
    await expect(page.getByLabel(wizard.name)).toHaveValue(profile.example.name)
    await expect(page.getByLabel(profiles[alternative].title)).toHaveValue('')
    await expect(page.getByLabel(profiles[alternative].version)).toHaveValue('')
    const response = await request.get('/api/rejestr', { params: { kind: profile.kind } })
    expect(response.ok()).toBe(true)
    expect((await response.json()).entries.every((entry: { kind: string }) => entry.kind === profile.kind)).toBe(true)
  })
}

test('krótka odpowiedź odróżnia niepewność i sprawdza twórczy wkład po użyciu AI', async ({ page }) => {
  await page.goto('/utworz')
  await chooseProfile(page, 'text')
  await fillWork(page, 'text', 'List znad morza', 'wydanie 1', 'Anna Wydma')
  await button(page, wizard.nextWhole).click()
  await quickAnswer(page, 'unknown').check()
  await expect(status(page).filter({ hasText: wizard.wait })).toBeVisible()
  await expect(preview(page)).toBeDisabled()
  await quickAnswer(page, 'yes').check()
  await answer(page, await creativeChecks(page).first().locator('legend').innerText(), 'Tak')
  await expect(status(page).filter({ hasText: wizard.block })).toBeVisible()
  await expect(preview(page)).toBeDisabled()
  await quickAnswer(page, 'no').check()
  await expect(creativeChecks(page)).toHaveCount(0)
  await preview(page).click()

  await button(page, 'Zmień dane').click()
  await button(page, wizard.nextWhole).click()
  await expect(quickAnswer(page, 'no')).toBeChecked()
  await button(page, wizard.back).click()
  await page.getByLabel(profiles.text.version).fill('wydanie 2')
  await button(page, wizard.nextWhole).click()
  await expect(quickAnswer(page, 'no')).not.toBeChecked()
  await expect(preview(page)).toBeDisabled()
})

test('książka z osobnymi procesami · tekst, odszumione fotografie i wyłączona okładka', async ({ page }, info) => {
  await exampleBook(page, 'scope')
  await rowState(page, 'ilustracje', 'absent')
  await rowState(page, 'fotografie', 'included')
  await scopeRow(page, 'fotografie').getByLabel('Doprecyzowanie części (opcjonalne)').fill('s. 8–12')
  await radio(page, wizard.grouping, wizard.each).check()
  await button(page, wizard.nextScope).click()
  await noAI(page)
  await button(page, 'Następna część').click()
  await answer(page, wizard.known, 'Tak')
  await answer(page, wizard.use, 'Tak')
  await expect(page.getByRole('group', { name: /lektor|okładk|rozdział/i })).toHaveCount(0)
  await rejectCreative(page)
  await task(page, 'Redukcja szumu').check()
  await answer(page, wizard.effect, 'Tak')
  await preview(page).click()
  await expect(page.getByRole('heading', { name: 'Jak powstały poszczególne części' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Części poza deklaracją' }).getByRole('listitem')).toHaveText(['okładka'])
  await screenshot(page, info, 'ksiazka')
})

test('Fotografia · użycie pola pomocniczego do doprecyzowania wybranych kadrów', async ({ page }, info) => {
  await example(page, 'photo')
  await page.getByLabel('Co przedstawiasz?', { exact: true }).selectOption('series')
  await page.getByLabel('Numery lub nazwy ujęć', { exact: true }).fill('kadry 03–07')
  await button(page, 'Dodaj do zakresu').click()
  await rowState(page, 'pozostałe kadry', 'absent')
  await page.getByLabel('Część do doprecyzowania').selectOption({ label: 'wybrane kadry' })
  await button(page, 'Dodaj do zakresu').click()
  const qualifier = scopeRow(page, 'wybrane kadry').getByLabel('Doprecyzowanie części (opcjonalne)')
  await expect(qualifier).toBeFocused()
  await expect(qualifier).toHaveValue('kadry 03–07')
  await button(page, wizard.nextScope).click()
  await noAI(page)
  await preview(page).click()
  await expect(page.getByRole('list', { name: 'Części objęte deklaracją' })).toContainText('wybrane kadry (kadry 03–07)')
  await screenshot(page, info, 'fotografia')
})

test('320 px i powiększenie, klawiatura, świadome oznaczenie i cofnięcie nieobecnych części', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/utworz')
  const fits = () => expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await fits()
  const kind = kindSelect(page)
  await expect(kind).toBeEnabled()
  await kind.focus()
  await chooseProfile(page, 'book')
  await kind.press('Tab')
  await expect(page.getByLabel('Tytuł książki')).toBeFocused()
  await page.getByLabel(wizard.name).fill('Anna Wydma')
  await page.getByLabel('Tytuł książki').fill('Druk w wąskim oknie')
  await page.getByLabel('Wydanie lub data').fill('wydanie I')
  await button(page, wizard.nextData).click()
  await radio(page, wizard.extent, wizard.part).check()
  await rowState(page, 'tekst główny', 'included')
  await rowState(page, 'okładka', 'excluded')
  await button(page, 'Pozostałe elementy nie występują').click()
  await expect(status(page)).toContainText('6 pozycji')
  await expect(radio(page, 'przekład', wizard.absent)).toBeChecked()
  await button(page, 'Cofnij oznaczenie').click()
  await expect(radio(page, 'przekład', wizard.absent)).not.toBeChecked()
  await expect(radio(page, 'okładka', wizard.excluded)).toBeChecked()
  await fits()
  // At 200% zoom, a 640-pixel window has a 320 CSS-pixel layout.
  const metrics = await page.context().newCDPSession(page)
  await metrics.send('Emulation.setDeviceMetricsOverride', {
    width: 320, height: 450, screenWidth: 640, screenHeight: 900, deviceScaleFactor: 2, mobile: false,
  })
  await expect.poll(() => page.evaluate(() => [document.documentElement.clientWidth, devicePixelRatio])).toEqual([320, 2])
  await fits()
  await button(page, 'Pozostałe elementy nie występują').click()
  await button(page, wizard.nextScope).click()
  await expect(page.getByRole('heading', { name: wizard.process })).toBeFocused()
  await noAI(page)
  await preview(page).click()
  await fits()
  await page.reload()
  await expect(page.getByRole('heading', { name: wizard.data })).toBeVisible()
  await expect(kind).toHaveValue('')
})
