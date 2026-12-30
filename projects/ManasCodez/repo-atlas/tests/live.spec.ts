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
  await page.getByTitle('AI settings').click()
  await page.getByText('Test & list models').click()
  await page.getByLabel('Available models').selectOption(process.env.OLLAMA_MODEL || 'qwen3.5:4b')
  await page.getByLabel('Thinking', { exact: true }).selectOption('off')
  await page.getByText('Use settings for this session').click()
  await page.getByText('Generate locally').click()
  await expect(
    page.getByText('AI interpretation', { exact: false }).or(page.getByRole('alert')),
  ).toBeVisible({ timeout: 90000 })
  await expect(page.getByRole('alert')).toHaveCount(0)
  console.log(await page.locator('article').innerText())
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [1024, 768],
    [390, 844],
    [360, 780],
  ]) {
    await page.setViewportSize({ width, height })
    for (const theme of ['dark', 'light']) {
      await page.locator('html').evaluate((el, t) => el.classList.toggle('light', t === 'light'), theme)
      await page.waitForTimeout(350)
      await page.screenshot({
        path: 'test-results/ai-' + theme + '-' + width + '.png',
        animations: 'disabled',
      })
    }
  }
  await page.locator('html').evaluate((el) => el.classList.remove('light'))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByText('Highlight on graph').click()
  await page.waitForTimeout(600)
  await page.screenshot({ path: 'test-results/ai-flow.png' })
  await page.getByText('Next step').click()
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'test-results/ai-step.png' })
})

test('Shudh-India maps seven pages, seven stylesheets and seven scripts', async ({ page }) => {
  test.setTimeout(90000)
  await page.goto('./')
  await page.getByLabel('GitHub repository URL').fill('https://github.com/Testing-the-best/Shudh-India')
  await page.getByText('Branch options').click()
  await page.getByLabel('Branch', { exact: true }).fill('2c95a6e80173c999809053ea231513125b5b8d0d')
  await page.getByText('Analyse repository').click()
  await page.getByText('Analyse selection').click()
  await expect(page.getByText('3 nodes · 2 links')).toBeVisible({ timeout: 45000 })
  await page.mouse.move(0, 0)
  await page.screenshot({ path: 'test-results/frontend.png' })
  const inspector = page.locator('.inspector')
  await expect(inspector.locator('.stats strong')).toHaveText(['21', '33', '3'])
  await inspector.getByRole('button', { name: 'Modules', exact: true }).click()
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

test('real Next.js Commerce at the pinned revision', async ({ page }) => {
  test.setTimeout(90000)
  await page.goto('./')
  await page.getByLabel('GitHub repository URL').fill('https://github.com/vercel/commerce')
  await page.getByText('Branch options').click()
  await page.getByLabel('Branch', { exact: true }).fill('f7521d57d29f0eb3d23c1399cf9bb299d61fcd21')
  await page.getByText('Analyse repository').click()
  await page.getByText('Analyse selection').click()
  await expect(page.locator('.stats strong').first()).toHaveText('71', { timeout: 60000 })
  await expect(page.locator('.inspector')).toContainText('Next.js')
  await expect(page.getByText(/nodes · \d+ links/)).toBeVisible()
  await page.mouse.move(0, 0)
  await page.screenshot({ path: 'test-results/commerce.png' })
  await page.getByText('API endpoints · 1').click()
  await expect(page.locator('.inspector')).toContainText('/api/revalidate')
})
