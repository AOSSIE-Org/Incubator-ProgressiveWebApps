import { test, expect } from '@playwright/test'
test('WebLLM online and offline inference with a fresh workspace', async ({ page, context }) => {
  test.setTimeout(420000)
  page.on('requestfailed', (r) =>
    console.log('Network', new URL(r.url()).hostname, r.failure()?.errorText),
  )
  page.on('response', (r) => {
    if (r.status() >= 400) console.log('Status', new URL(r.url()).hostname, r.status())
  })
  await page.goto('./')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  for (const offline of [false, true]) {
    if (offline) {
      await context.setOffline(true)
      await page.reload()
    }
    await page.getByText('Explore an example').click()
    await page.locator('aside').first().getByText('src/state/theme.ts').click()
    await page.getByText('Explain with AI').click()
    await page.getByTitle('AI settings').click()
    await page.getByLabel('Provider', { exact: true }).selectOption('WebLLM')
    await page.getByText('Test & list models').click()
    await page
      .getByLabel('Available models')
      .selectOption(process.env.WEB_MODEL || 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC')
    await page.getByLabel('Timeout (seconds)').fill('300')
    await page.getByText('Use settings for this session').click()
    await page.getByText('Generate locally').click()
    await expect(
      page.getByText('AI interpretation', { exact: false }).or(page.getByRole('alert')),
    ).toBeVisible({ timeout: 310000 })
    console.log({ offline, status: await page.getByRole('status').textContent() })
    await expect(page.getByRole('alert')).toHaveCount(0)
  }
})
