import { expect, test } from '@playwright/test'
import copy from '../../shared/teksty-pl.json' with { type: 'json' }
import { button, chooseProfile, fillWork, noAI, wizard } from '../support/wizard'

test('awaria pozostawia dostępny podgląd i pokazuje lokalne komunikaty usług', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText(copy.availability.issueOffline)).toBeVisible()
  await expect(page.getByText(copy.availability.demoNotice)).toHaveCount(0)
  await expect(page.getByRole('link', { name: copy.home.exampleLink })).toHaveCount(0)
  await page.goto('/moje-deklaracje')
  await expect(page.getByText(copy.account.offline)).toBeVisible()
  await expect(page.getByLabel(copy.account.email)).toHaveCount(0)

  await page.goto('/utworz')
  await expect(page.getByText(copy.availability.issueOffline)).toBeVisible()
  await expect(page.getByRole('button', { name: copy.extra.fill })).toHaveCount(0)
  await chooseProfile(page, 'photo')
  await fillWork(page, 'photo', 'Spacer o świcie', 'kadr I', 'Studio Kredka')
  await button(page, wizard.nextWhole).click()
  await noAI(page)
  await page.getByRole('button', { name: copy.process.preview }).click()
  await expect(page.getByRole('heading', { name: wizard.preview })).toBeVisible()
  await expect(page.getByRole('img', { name: /Podgląd bez kodu QR/ })).toBeVisible()
  await expect(page.getByRole('button', { name: copy.statement.publish })).toHaveCount(0)
  await expect(page.getByRole('checkbox')).toHaveCount(0)
})

test('rejestr odróżnia chwilowy błąd od pustej listy po ponowieniu', async ({ page }) => {
  await page.goto('/rejestr')
  await expect(page.locator('#tresc').getByRole('alert')).toHaveText(copy.availability.registryOffline)
  await expect(page.getByText(copy.registry.empty)).toHaveCount(0)
  await expect(page.getByText(copy.registry.demo)).toHaveCount(0)
  await page.route(/\/api\/rejestr\?/, route => route.fulfill({ json: { entries: [], total: 0, pageSize: 12, demo: false } }))
  await page.getByRole('button', { name: copy.availability.retry }).click()
  await expect(page.getByText(copy.registry.empty)).toBeVisible()
  const response = await page.goto('/d/ZA-2026-0001')
  expect(response?.status()).toBe(503)
  await expect(page.getByText(copy.entry.unavailable)).toBeVisible()
  await expect(page.getByRole('link', { name: copy.entry.back })).toHaveAttribute('href', '/rejestr')
})
