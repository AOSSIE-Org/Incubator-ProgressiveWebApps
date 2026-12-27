import { test, expect } from '@playwright/test'
test('GitHub API from the deployed frontend', async ({ page }) => {
  page.on('requestfailed', (r) => console.log(new URL(r.url()).host, r.failure()?.errorText))
  await page.goto('./')
  await page.getByLabel('GitHub repository URL').fill('https://github.com/jonschlinkert/is-number')
  await page.getByText('Analyse repository').click()
  await page.getByText('Analyse selection').click({ timeout: 15000 })
  await expect(page.getByText('Architecture', { exact: true })).toBeVisible({ timeout: 12000 })
})
test('Ollama loopback inference in browser on sample', async ({ page }) => {
  test.setTimeout(100000)
  await page.goto('./')
  await page.getByText('Explore an example').click()
  await page.getByText('Explain with AI').click()
  await page.getByText('Test & list models').click()
  await page.getByLabel('Available models').selectOption(process.env.OLLAMA_MODEL || 'qwen3.5:4b')
  await page.getByLabel('Thinking', { exact: true }).selectOption('off')
  await page.getByText('Generate locally').click()
  await expect(
    page.getByText('AI interpretation', { exact: false }).or(page.getByRole('alert')),
  ).toBeVisible({ timeout: 90000 })
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('Shudh-India maps seven pages, seven stylesheets and seven scripts', async ({ page }) => {
  test.setTimeout(90000)
  await page.goto('./')
  await page.getByLabel('GitHub repository URL').fill('https://github.com/Testing-the-best/Shudh-India')
  await page.getByLabel('Branch', { exact: true }).fill('2c95a6e80173c999809053ea231513125b5b8d0d')
  await page.getByText('Analyse repository').click()
  await page.getByText('Analyse selection').click()
  await expect(page.getByText('3 nodes · 2 links')).toBeVisible({ timeout: 45000 })
  await page.mouse.move(0, 0)
  await page.screenshot({ path: 'test-results/frontend.png' })
  const inspector = page.locator('.inspector')
  await expect(inspector).toContainText('21 files · 33 resolved links')
  for (const title of ['Pages', 'Scripts', 'Stylesheets']) {
    await expect(
      inspector.getByRole('button', { name: new RegExp('^' + title + '\\s*7$') }),
    ).toBeVisible()
  }
  await page.locator('.svelte-flow__node').getByText('Pages', { exact: true }).click()
  await page.locator('.svelte-flow__node').getByText('track.html', { exact: true }).click()
  for (const path of ['css/track.css', 'css/menu.css', 'js/track.js'])
    await expect(inspector).toContainText(path)
})
