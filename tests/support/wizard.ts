import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { profiles } from '../../shared/profiles'
import type { ProfileId } from '../../shared/profiles'
import { variantWorkFields } from '../../shared/personalizacja'
import type { Variant } from '../../shared/personalizacja'
import copy from '../../shared/teksty-pl.json' with { type: 'json' }

export const wizard = copy.wizard
export const button = (page: Page, name: string) => page.getByRole('main').getByRole('button', { name, exact: true })
export const radio = (page: Page, question: string | RegExp, value: string) =>
  page.getByRole('group', { name: question, exact: typeof question === 'string' }).getByRole('radio', { name: value, exact: true })
export const answer = (page: Page, question: string | RegExp, value: 'Tak' | 'Nie' | 'Nie wiem') =>
  radio(page, question, value).check()
export const task = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true })
export const creativeChecks = (page: Page) => page.getByRole('group', { name: 'Pytania o wkład twórczy AI', exact: true })
  .getByRole('group')
export const kindSelect = (page: Page) => page.getByLabel(wizard.kindLabel, { exact: true })
export const quickAnswer = (page: Page, value: keyof typeof copy.process.quickOptions) =>
  radio(page, copy.process.quickQuestion, copy.process.quickOptions[value])

export async function chooseProfile(page: Page, kind: ProfileId) {
  await kindSelect(page).selectOption(kind)
}

export async function openWorkDetails(page: Page) {
  await expect(kindSelect(page)).toBeEnabled({ timeout: 15_000 })
  const details = page.locator('#work-details')
  if (await details.getAttribute('open') === null) await details.locator('summary').first().click()
}

export async function exampleBook(page: Page, to: 'data' | 'scope' | 'process' = 'process') {
  await page.goto('/utworz')
  await button(page, copy.extra.fill).click()
  if (to === 'data') return
  await button(page, wizard.nextData).click()
  if (to === 'scope') return
  await button(page, wizard.nextScope).click()
}

export async function fillWork(page: Page, kind: ProfileId, title: string, version: string, name: string, variant?: Variant) {
  const fields = variant ? variantWorkFields(variant) : profiles[kind]
  await page.getByLabel(wizard.name).fill(name)
  await page.getByLabel(fields.title, { exact: true }).fill(title)
  await page.getByLabel(fields.version, { exact: true }).fill(version)
}

export const scopeRow = (page: Page, label: string) => page.getByRole('group', { name: label, exact: true })
export const rowState = (page: Page, part: string, state: 'included' | 'excluded' | 'absent') =>
  scopeRow(page, part).getByRole('radio', { name: wizard[state], exact: true }).check()

export async function rejectCreative(page: Page) {
  const checks = creativeChecks(page)
  await expect(checks.first()).toBeVisible()
  const pending = checks.filter({ has: page.getByRole('radio', { name: 'Nie', exact: true, checked: false }) })
  while (await pending.count()) {
    await answer(page, await pending.first().locator('legend').innerText(), 'Nie')
  }
  await answer(page, wizard.rest, 'Nie')
}

export async function noAI(page: Page) {
  const quick = quickAnswer(page, 'no')
  if (await quick.isVisible()) {
    await quick.check()
    return
  }
  await answer(page, wizard.known, 'Tak')
  await answer(page, wizard.use, 'Nie')
}
