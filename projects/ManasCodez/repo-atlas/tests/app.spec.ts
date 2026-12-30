import { readdirSync, readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { zipSync, strToU8 } from 'fflate'
const errors: string[] = []
test.beforeEach(async ({ page: p }) => {
  errors.length = 0
  p.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e.message)
  })
  await p.goto('./')
  await p.getByText('Explore an example').waitFor()
  await p.evaluate(() => document.fonts.ready)
})
test.afterEach(() => expect(errors).toEqual([]))
async function map(p: Page) {
  await p.getByText('Explore an example').click()
  await expect(p.locator('.svelte-flow__node')).toHaveCount(8)
  await expect(p.getByText('8 nodes · 8 links')).toBeVisible()
}
async function audit(p: Page) {
  const r = await new AxeBuilder({ page: p })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(
    r.violations.map((v) => [v.id, v.nodes[0].html.slice(0, 130), v.nodes[0].failureSummary]),
  ).toEqual([])
}
test('welcome and theme', async ({ page: p }) => {
  await expect(p).toHaveScreenshot('welcome.png')
  await p.getByTitle('Switch theme').click()
  await expect(p.locator('html')).toHaveClass('light')
  await p.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
  await audit(p)
})
test('example, expansion, search, source and filters', async ({ page: p }) => {
  await map(p)
  await expect(p).toHaveScreenshot('map.png')
  await p.locator('.svelte-flow__node').getByText('Components', { exact: true }).click()
  await expect(p.locator('.card:not(.neighbour)')).toHaveCount(2)
  await expect(p.locator('.svelte-flow__edge')).toHaveCount(4)
  await p.keyboard.press('Control+k')
  await p.getByPlaceholder('File, symbol or text').fill('render')
  await p.getByRole('dialog').getByText('src/ui/list.ts').click()
  await p.locator('.inspector .edge button').first().click()
  await expect(p.locator('.highlight').first()).toContainText('import')
  await p.keyboard.press('Escape')
  await p.getByRole('button', { name: 'Back to overview', exact: true }).click()
  await p.getByTitle('Filter graph').click()
  await p.getByLabel('Language').selectOption('JSON')
  await expect(p.locator('.svelte-flow__node')).toHaveCount(1)
})
test('offline reload and bookmark persistence', async ({ page: p, context }) => {
  await expect.poll(() => p.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await map(p)
  await p.locator('aside').first().getByText('src/main.ts').last().click()
  await p.getByTitle('Bookmark', { exact: true }).click()
  await p.getByTitle('Save workspace').click()
  await p.getByText('Save locally').click()
  await expect(p.getByText('Saved', { exact: true })).toBeVisible()
  await context.setOffline(true)
  await p.reload()
  await p.getByRole('button', { name: /^Pocket Notes/ }).click({ timeout: 4000 })
  await p.getByText('Bookmarks', { exact: true }).click()
  await expect(p.locator('aside').first().getByText('src/main.ts')).toBeVisible()
  await expect(p.getByText('4 nodes · 3 links')).toBeVisible()
  await p.getByRole('button', { name: 'Back to overview', exact: true }).click()
  await expect(p.getByText('8 nodes · 8 links')).toBeVisible()
})
test('zip, export and reimport', async ({ page: p }) => {
  await p.locator('input[accept=".zip"]').setInputFiles({
    name: 'longRepositoryName'.repeat(5) + '.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from(
      zipSync({
        'app/main.js': strToU8("import './util'"),
        'app/util.js': strToU8('export const a=1'),
        'app/.env': strToU8('excluded'),
      }),
    ),
  })
  await p.getByText('Analyse selection').click()
  await expect(p.getByText('2 nodes · 1 links')).toBeVisible()
  const heading = p.locator('.inspector h2')
  await expect(heading).toContainText('longRepositoryName'.repeat(5))
  expect(await heading.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await p.getByTitle('Export', { exact: true }).click()
  const wait = p.waitForEvent('download')
  await p.getByText('JSON', { exact: true }).click()
  const path = await (await wait).path()
  await p.reload()
  await p.locator('input[accept=".json"]').setInputFiles(path)
  await expect(p.getByText('2 nodes · 1 links')).toBeVisible()
})
test('provider errors and cancellation', async ({ page: p }) => {
  await p.route('**/api/tags', (route) => route.fulfill({ status: 503 }))
  await p.getByTitle('Model settings').click()
  await p.getByText('Test & list models').click()
  await expect(p.getByRole('alert')).toBeVisible()
  await p.keyboard.press('Escape')
  await p.route('https://api.github.com/**', () => {})
  await p.getByLabel('GitHub repository URL').fill('https://github.com/foo/sample')
  await p.getByText('Analyse repository').click()
  await p.getByText('Cancel', { exact: true }).click()
  await map(p)
})
test('mobile', async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 })
  await expect(p).toHaveScreenshot('mobile.png')
  await p.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
  await audit(p)
  await map(p)
  await p.getByTitle('Toggle explorer').click()
  await p.locator('aside').getByText('src/state/theme.ts').click()
  await expect(p.getByText('Open source')).toBeVisible()
  await expect(p).toHaveScreenshot('mobile-map.png')
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})
test('workspace accessibility', async ({ page: p }) => {
  await map(p)
  await audit(p)
})
test('tour, contribution, impact and verified diagram downloads', async ({ page: p }) => {
  await map(p)
  await p.getByText('Guided tour', { exact: true }).click()
  await p.locator('.step input').first().check()
  await p.getByText('Contribute', { exact: true }).click()
  await p.getByLabel('Contribution goal').fill('dark theme')
  await p.locator('.step').first().getByText('src/state/theme.ts').click()
  await p.getByText('Explore impact').click()
  await expect(p.locator('aside').first()).toContainText(
    'src/main.ts → src/ui/list.ts → src/state/theme.ts',
  )
  for (const format of ['PNG', 'SVG', 'Markdown', 'Mermaid']) {
    await p.getByTitle('Export', { exact: true }).click()
    const start = p.waitForEvent('download')
    await p.getByText(format, { exact: true }).click()
    expect(await (await start).failure()).toBeNull()
  }
})
test('WebLLM lists installed catalog or reports unavailable hardware', async ({ page: p }) => {
  await p.getByTitle('Model settings').click()
  await p.getByLabel('Provider', { exact: true }).selectOption('WebLLM')
  await p.getByText('Test & list models').click()
  if (await p.evaluate(() => 'gpu' in navigator))
    await expect(p.getByLabel('Available models')).toContainText('Qwen')
  else await expect(p.getByRole('alert')).toContainText('WebGPU')
})
test('validates a mocked response and navigates to the citation', async ({ page: p }) => {
  await p.route('**/api/chat', (r) =>
    r.fulfill({
      json: {
        message: {
          content: JSON.stringify({
            items: [{ path: 'README.md', fact: 'Describes notes', startLine: 1, endLine: 2 }],
          }),
        },
      },
    }),
  )
  await map(p)
  await p.getByText('Explain with AI').click()
  await p.getByTitle('AI settings').click()
  await p.route('**/api/tags', (r) => r.fulfill({ json: { models: [{ name: 'example' }] } }))
  await p.getByText('Test & list models').click()
  await p.getByLabel('Available models').selectOption('example')
  await p.getByText('Use settings for this session').click()
  await p.getByText('Generate locally').click()
  await p.getByText('README.md · L1–2').click({ timeout: 4000 })
  await expect(p.locator('.highlight').first()).toContainText('Pocket Notes')
})
test('policy links open offline', async ({ page: p, context }) => {
  await expect.poll(() => p.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await context.setOffline(true)
  for (const name of ['About', 'Privacy', 'Terms']) {
    await p.getByRole('link', { name, exact: true }).click()
    await expect(p.locator('h1')).toHaveText(name)
    await p.getByText('Return to RepoAtlas').click()
  }
})
test('folder selection, directory exclusions and a malformed workspace', async ({ page: p }) => {
  await p.locator('input[accept=".json"]').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"version":999}'),
  })
  await expect(p.locator('.notice')).toBeVisible()
  await p.locator('input[webkitdirectory]').setInputFiles('tests/fixtures/folder')
  await expect(p.getByText('lib/util.js')).toBeVisible()
  await expect(p.getByText('vendor/bundle.js')).toHaveCount(0)
  await p.getByText('Analyse selection').click()
  await expect(p.getByText('2 nodes · 1 links')).toBeVisible()
})
test('browser model hardware capability', async ({ page: p }) => {
  const gpu = await p.evaluate(async () => {
    const adapter = await navigator.gpu?.requestAdapter()
    return adapter
      ? { available: true, fallback: adapter.info.isFallbackAdapter, device: adapter.info.architecture }
      : { available: false }
  })
  console.log('Chromium WebGPU', gpu)
  expect(typeof gpu.available).toBe('boolean')
})
test('manage saved copies without losing originals', async ({ page: p }) => {
  await map(p)
  await p.getByTitle('Save workspace').click()
  await p.getByText('Save locally').click()
  await expect(p.getByText('Saved', { exact: true })).toBeVisible()
  await p.getByTitle('Workspaces', { exact: true }).click()
  const manage = p.getByTitle('Manage workspace')
  await manage.click()
  await p.getByText('Duplicate', { exact: true }).click()
  await expect(manage).toHaveCount(2)
  await manage.first().click()
  await p.getByLabel('Workspace name').fill('Working copy')
  await p.getByText('Rename', { exact: true }).click()
  await expect(p.getByText('Working copy')).toBeVisible()
  await manage.first().click()
  p.once('dialog', (d) => d.accept())
  await p.getByText('Delete', { exact: true }).click()
  await expect(manage).toHaveCount(1)
  await expect(p.getByRole('button', { name: /^Pocket Notes/ })).toBeVisible()
})
test('drag, undo, redo and inspect a rendered arrow', async ({ page: p }) => {
  await map(p)
  const card = p.locator('.svelte-flow__node').getByText('Entry points', { exact: true })
  const xy = (await card.boundingBox())!
  await p.mouse.move(xy.x + 12, xy.y + 8)
  await p.mouse.down()
  await p.mouse.move(xy.x + 81, xy.y + 24, { steps: 10 })
  await p.mouse.up()
  await expect(p.getByTitle('Undo move')).toBeEnabled()
  await p.getByTitle('Undo move').click()
  await expect.poll(async () => Math.round((await card.boundingBox())!.x)).toBe(Math.round(xy.x))
  await p.getByTitle('Redo move').click()
  await expect.poll(async () => (await card.boundingBox())!.x).toBeGreaterThan(xy.x + 45)
  const xy2 = await p
    .locator('.svelte-flow__edge-path')
    .first()
    .evaluate((el: SVGPathElement) => {
      const at = el.getPointAtLength(el.getTotalLength() / 2).matrixTransform(el.getScreenCTM()!)
      return { x: at.x, y: at.y }
    })
  await p.mouse.click(xy2.x, xy2.y)
  await expect(p.locator('.inspector')).toContainText('Relationship')
  await expect(p.locator('.inspector pre').first()).toContainText('import')
})
test('Next.js overview, drill-down and HTTP evidence', async ({ page: p }) => {
  await p.locator('input[webkitdirectory]').setInputFiles('tests/fixtures/next-app')
  await p.getByText('Analyse selection').click()
  await expect(p.locator('.inspector')).toContainText('Next.js')
  await expect(p.locator('.inspector')).toContainText('API endpoints · 3')
  await expect(p.getByText(/7 nodes ·/)).toBeVisible()
  await p.mouse.move(0, 0)
  await expect(p).toHaveScreenshot('next-overview.png')
  const card = (s: string) => p.locator('.svelte-flow__node').getByText(s, { exact: true })
  await card('Pages').click()
  await expect(card('Dashboard')).toBeVisible()
  await expect(card('Shop')).toBeVisible()
  await expect(p.locator('.card:not(.neighbour)')).toHaveCount(3)
  await expect(p.getByText(/8 nodes · 7 links/)).toBeVisible()
  await p.mouse.move(0, 0)
  await expect(p).toHaveScreenshot('next-pages.png')
  await card('Dashboard').click()
  await expect(card('/api/chat')).toBeVisible()
  await p.locator('.inspector .edge').filter({ hasText: 'http' }).getByRole('button').first().click()
  await expect(p.locator('.highlight').first()).toContainText('fetch')
  await expect(p.locator('.highlight')).toHaveCount(4)
  await p.keyboard.press('Escape')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.getByRole('button', { name: 'Back to overview', exact: true }).click()
  await expect(p.getByText(/7 nodes ·/)).toBeVisible()
  await p.screenshot({ path: 'test-results/next-mobile.png' })
  await card('API routes').click()
  await expect(p.getByText(/5 nodes · 2 links/)).toBeVisible()
  await expect(card('/api/chat')).toBeVisible()
  await expect(p).toHaveScreenshot('next-mobile.png')
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('Back to overview restores the map from Configuration on desktop and mobile', async ({
  page: p,
}) => {
  await map(p)
  const back = p.getByRole('button', { name: 'Back to overview', exact: true })
  for (const width of [1360, 390]) {
    await p.setViewportSize({ width, height: 844 })
    await p.locator('.svelte-flow__node').getByText('Configuration', { exact: true }).click()
    await expect(p.locator('.card strong')).toHaveText('package.json')
    await expect(back).toBeVisible()
    await back.click()
    await expect(p.getByText('8 nodes · 8 links')).toBeVisible()
    await expect(back).toHaveCount(0)
    if (width > 960) await expect(p.locator('.inspector')).toContainText('Architecture')
  }
})

test('HTML and CSS appear in local maps with inert source evidence', async ({ page: p }) => {
  await p.locator('input[accept=".zip"]').setInputFiles({
    name: 'frontend.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from(
      zipSync({
        'site/index.html': strToU8(
          '<link rel="stylesheet" href="css/site.css">\n<script src="js/site.js"></script>\n<script>document.body.replaceChildren()</script>',
        ),
        'site/css/site.css': strToU8('body { display:none }'),
        'site/js/site.js': strToU8('throw Error("imported source executed")'),
      }),
    ),
  })
  await p.getByText('Analyse selection').click()
  await expect(p.getByText('3 nodes · 2 links')).toBeVisible()
  await p.locator('.svelte-flow__node').getByText('Pages', { exact: true }).click()
  await p
    .locator('.card strong')
    .filter({ hasText: /^index[.]html$/ })
    .click()
  await expect(p.locator('.inspector')).toContainText('js/site.js')
  await p
    .locator('.inspector .edge')
    .filter({ hasText: 'css/site.css' })
    .getByRole('button')
    .first()
    .click()
  await expect(p.locator('.highlight')).toContainText('<link rel="stylesheet" href="css/site.css">')
  await p.keyboard.press('Escape')
  await p.getByRole('button', { name: 'Back to overview' }).click()
  await p.locator('.svelte-flow__node').getByText('Stylesheets', { exact: true }).click()
  await expect(p.locator('.svelte-flow__node').getByText('site.css', { exact: true })).toBeVisible()
})

test('one model dropdown retains the session selection and resets for another provider', async ({
  page: p,
}) => {
  await p.route('**/api/tags', (r) =>
    r.fulfill({ json: { models: [{ name: 'first' }, { name: 'second' }] } }),
  )
  await p.getByTitle('Model settings').click()
  const picker = p.getByRole('combobox', { name: /model/i })
  await p.getByText('Test & list models').click()
  await expect(p.getByLabel('Available models')).toBeVisible()
  await expect(picker).toHaveCount(1)
  await expect(p.getByPlaceholder('Model ID')).toHaveCount(0)
  await picker.selectOption('second')
  await p.getByText('Use settings for this session').click()
  await p.getByTitle('Model settings').click()
  await expect(picker).toHaveValue('second')
  await p.getByLabel('Provider', { exact: true }).selectOption('Gemini')
  await expect(picker).toBeDisabled()
  await expect(picker).toHaveValue('')
})

test('inspector actions stay visible across tabs and graph selections', async ({ page: p }) => {
  await map(p)
  const panel = p.locator('.inspector')
  const ai = panel.getByRole('button', { name: 'Explain with AI' })
  const top = (await ai.boundingBox())!.y
  expect(top).toBeLessThan(150)
  await panel.getByRole('button', { name: 'Dependencies', exact: true }).click()
  await panel.getByLabel('Search dependencies').fill('theme')
  await expect(panel.getByText('src/state/theme.ts', { exact: true }).first()).toBeVisible()
  await panel.getByRole('button', { name: 'Modules', exact: true }).click()
  await panel.getByLabel('Search modules').fill('components')
  await panel.getByRole('button', { name: /Components/ }).click()
  await panel.getByLabel('Search module files').fill('list')
  await panel
    .getByRole('button', { name: /list.ts/ })
    .first()
    .click()
  await expect(panel.getByText('Open source')).toBeVisible()
  await panel.evaluate((el) => (el.scrollTop = el.scrollHeight))
  expect((await ai.boundingBox())!.y).toBeCloseTo(top, 0)
  await p.getByTitle('Graph legend').click()
  await expect(p.getByText('A → B means A depends on B.', { exact: false })).toBeVisible()
})

test('large module pagination, minimap, filtering and pinned actions', async ({ page: p }) => {
  const files = Object.fromEntries(
    Array.from({ length: 100 }, (_, n) => [
      'src/components/item-' + n + '.tsx',
      strToU8(n ? 'import "./item-' + (n - 1) + '"' : 'export const seed=1'),
    ]),
  )
  await p.locator('input[accept=".zip"]').setInputFiles({
    name: 'large.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from(zipSync(files)),
  })
  await p.getByText('Analyse selection').click()
  await expect(p.locator('.stats strong')).toHaveText(['100', '99', '1'])
  await p.locator('.card strong').click()
  await expect(p.getByText('100 nodes · 99 links')).toBeVisible({ timeout: 20000 })
  await p.getByTitle('Toggle minimap').click()
  await expect(p.locator('.svelte-flow__minimap')).toBeVisible()
  const panel = p.locator('.inspector')
  await panel.getByText('Next', { exact: true }).first().click()
  await expect(panel.getByText('13–24 / 100').first()).toBeVisible()
  await expect(panel.getByText('Explain with AI')).toBeInViewport()
  await p.getByLabel('Find files or modules').fill('item-99')
  await expect(p.locator('.card.found')).toHaveCount(1)
})
test('hover and keyboard inspection', async ({ page: p }) => {
  await map(p)
  const edge = p.locator('.svelte-flow__edge').first()
  await p.locator('.svelte-flow__node').getByText('Logic', { exact: true }).hover()
  await expect(p.locator('.incoming')).toHaveCount(2)
  await expect(p.locator('.outgoing')).toHaveCount(1)
  const point = await edge.locator('.svelte-flow__edge-path').evaluate((el: SVGPathElement) => {
    const { x, y } = el.getPointAtLength(el.getTotalLength() / 2).matrixTransform(el.getScreenCTM()!)
    return { x, y }
  })
  await p.mouse.move(point.x, point.y)
  await expect(p.locator('.tip')).toContainText('reference')
  await expect(p.locator('.card.near')).toHaveCount(2)
  await edge.focus()
  await p.keyboard.press('Enter')
  await expect(p.locator('.inspector')).toContainText('Relationship')
})

test('responsive workspace, both themes and accessible mobile inspector', async ({ page: p }) => {
  await p.setViewportSize({ width: 1366, height: 768 })
  await expect(p.getByText('Analyse repository', { exact: true })).toBeInViewport()
  await map(p)
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [1024, 768],
    [390, 844],
    [360, 780],
  ]) {
    await p.setViewportSize({ width, height })
    if (width === 1440) await p.getByTitle('Switch theme').click()
    if (width === 1366) await p.getByTitle('Switch theme').click()
    if (width === 390) {
      await expect(p.locator('.inspector')).toHaveCount(0)
      await p.getByTitle('Toggle inspector').click()
    }
    await expect(p.locator('.inspector .ai')).toBeInViewport()
    await expect(p.getByText('8 nodes · 8 links')).toBeVisible()
    await p.mouse.move(0, 0)
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))),
        ),
    )
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await p.screenshot({ animations: 'disabled', path: 'test-results/size-' + width + '.png' })
    if (width === 1440) await audit(p)
  }
})
test('RepoAtlas project source and long paths stay navigable', async ({ page: p }) => {
  const files: Record<string, Uint8Array> = {}
  for (const dir of ['src', 'brand', 'tests', 'scripts']) {
    for (const file of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
      if (
        /^[^.]([^/]+\/)*[^/]+\.(ts|svelte|css|js|html|jsx|mjs|json|md)$/.test(file) &&
        !file.includes('node_modules')
      )
        files[dir + '/' + file] = readFileSync(dir + '/' + file)
    }
  }
  for (const name of ['package.json', 'README.md', 'tsconfig.json', 'vite.config.ts'])
    files[name] = readFileSync(name)
  const long = 'src/lib/' + 'VeryLongComponent'.repeat(8) + '.svelte'
  files[long] = strToU8('<p>Long name</p>')
  await p.locator('input[accept=".zip"]').setInputFiles({
    name: 'ManasCodez-RepoAtlas.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from(zipSync(files)),
  })
  await p.getByText('Analyse selection').click()
  await expect(p.getByText(/nodes · \d+ links/)).toBeVisible()
  await expect(p.locator('.inspector')).toContainText('SvelteKit')
  await p.screenshot({ path: 'test-results/self.png' })
  await p.getByLabel('Find files or modules').fill('VeryLongComponent')
  await p.locator('.explorer .filename').first().click()
  await expect(p.locator('.inspector')).toContainText(long)
  expect(await p.locator('.inspector').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
})

async function assistant(p: Page) {
  await map(p)
  await p.route('**/api/tags', (r) => r.fulfill({ json: { models: [{ name: 'fixture' }] } }))
  await p.getByText('Explain with AI').click()
  await p.getByTitle('AI settings').click()
  await p.getByText('Test & list models').click()
  await p.getByText('Use settings for this session').click()
}
test('assistant traces real edges, restores the inspector and isolates follow-ups', async ({
  page: p,
}) => {
  const requests: string[] = []
  await p.route('**/api/chat', (r) => {
    const text = r.request().postDataJSON().messages[0].content
    requests.push(text)
    const items = ['src/main.ts', 'src/state/notes.ts'].map((path, i) => ({
      title: i ? 'Load notes' : 'Start the app',
      fact: i ? 'Storage supplies the saved notes.' : 'The entry calls load before filtering notes.',
      evidenceIds: [
        text
          .split('\n')
          .find((s: string) => s.startsWith('E') && s.includes(' ' + path + ' '))
          .split(' ')[0],
      ],
    }))
    return r.fulfill({ json: { message: { content: JSON.stringify({ items }) } } })
  })
  await assistant(p)
  const input = p.getByLabel('Ask RepoAtlas')
  await input.fill('How are notes loaded?')
  await expect(p.getByTitle('Send question')).toBeEnabled()
  expect(requests).toHaveLength(0)
  await input.press('Enter')
  await expect(p.getByText('Start the app', { exact: true })).toBeVisible()
  await p.getByText('Highlight on graph').click()
  await expect(p.locator('.svelte-flow__node').getByText('notes.ts', { exact: true })).toBeVisible()
  await p.getByText('Next step').click()
  await expect(p.locator('.controls')).toContainText('1 / 2')
  await p.getByText('Exit flow').click()
  await expect(p.getByText('8 nodes · 8 links')).toBeVisible()
  await input.fill('Where does that happen?')
  await p.getByTitle('Send question').click()
  await expect(p.locator('article')).toHaveCount(2)
  await expect(p.locator('article .question h2')).toHaveText([
    'How are notes loaded?',
    'Where does that happen?',
  ])
  await expect(p.locator('article .author')).toHaveText(['You', 'RepoAtlas AI', 'You', 'RepoAtlas AI'])
  await expect(p.locator('article .question').last()).toBeInViewport()
  await audit(p)
  expect(requests[1]).toContain('How are notes loaded?')
  await p.getByTitle('New conversation').click()
  await expect(p.locator('article')).toHaveCount(0)
  await input.press('Escape')
  await expect(p.getByText('Explain with AI')).toBeFocused()
})
test('assistant stops stale generation and requires explicit cloud review', async ({ page: p }) => {
  await p.route('**/api/chat', () => {})
  await assistant(p)
  await p.getByText('Generate locally').click()
  await p.getByText('Stop', { exact: true }).click()
  await expect(p.getByText('Generate locally')).toBeVisible()
  await p.getByTitle('AI settings').click()
  await p.getByLabel('Provider', { exact: true }).selectOption('Gemini')
  await p.getByLabel('Gemini API key').fill('mock')
  let sends = 0
  await p.route('https://generativelanguage.googleapis.com/**', (r) => {
    if (r.request().method() === 'POST') sends++
    return r.fulfill({
      json: {
        models: [{ name: 'models/gemini-example', supportedGenerationMethods: ['generateContent'] }],
      },
    })
  })
  await p.getByText('Test & list models').click()
  await p.getByText('Use settings for this session').click()
  await p.getByText('Review', { exact: true }).click()
  await expect(p.locator('.assistant footer pre')).toBeVisible()
  expect(sends).toBe(0)
  await p.getByText('Send request to Google').click()
  await expect(p.getByRole('alert')).toContainText('Empty answer')
  expect(sends).toBe(1)
})
test('assistant handles narrow screens, contributions and invalid output', async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 })
  await p.route('**/api/chat', (r) =>
    r.fulfill({
      json: { message: { content: '{"items":[{"fact":"ghost.ts","evidenceIds":["E4000"]}]}' } },
    }),
  )
  await map(p)
  await p.getByTitle('Toggle inspector').click()
  await p.getByText('Explain with AI').click()
  await p.getByText('Find a contribution').click()
  await p.getByLabel('Experience').selectOption('Intermediate')
  await p.getByLabel('Interest').selectOption('Testing')
  await expect(p.locator('.assistant footer pre')).toContainText('Intermediate · Testing')
  await expect(p.getByLabel('Ask RepoAtlas')).toBeInViewport()
  await p.getByTitle('Close assistant').click()
  await p.setViewportSize({ width: 1366, height: 768 })
  await p.reload()
  await assistant(p)
  await p.getByText('Generate locally').click()
  await expect(p.getByRole('alert')).toContainText('No supported answer')
  await audit(p)
})

test('generation timeout allows retry and a fresh import has no conversation', async ({ page: p }) => {
  await p.route('**/api/chat', () => {})
  await assistant(p)
  await p.getByTitle('AI settings').click()
  await p.getByLabel('Timeout (seconds)').fill('5')
  await p.getByText('Use settings for this session').click()
  await p.getByText('Generate locally').click()
  await expect(p.getByRole('alert')).toContainText('timed out', { timeout: 8500 })
  await p.route('**/api/chat', (r) =>
    r.fulfill({
      json: {
        message: {
          content: JSON.stringify({ items: [{ fact: 'A saved thread marker', evidenceIds: ['E1'] }] }),
        },
      },
    }),
  )
  await p.getByRole('alert').getByText('Retry').click()
  await expect(p.locator('article')).toContainText('saved thread marker')
  await p.getByTitle('Close assistant').click()
  await p.getByTitle('Workspaces').click()
  await p.getByText('Leave without saving').click()
  await map(p)
  await p.getByText('Explain with AI').click()
  await expect(p.locator('article')).toHaveCount(0)
  await expect(p.locator('.assistant footer pre')).not.toContainText('saved thread marker')
})
test('Gemini blocks are announced and the page cap stops a second POST', async ({ page: p }) => {
  await assistant(p)
  await p.getByTitle('AI settings').click()
  await p.getByLabel('Provider', { exact: true }).selectOption('Gemini')
  await p.getByLabel('Gemini API key').fill('mock')
  await p.getByLabel('Gemini request cap').fill('1')
  let sends = 0
  await p.route('https://generativelanguage.googleapis.com/**', (r) => {
    if (r.request().method() === 'POST') {
      sends++
      return r.fulfill({ json: { promptFeedback: { blockReason: 'SAFETY' } } })
    }
    return r.fulfill({
      json: {
        models: [{ name: 'models/gemini-example', supportedGenerationMethods: ['generateContent'] }],
      },
    })
  })
  await p.getByText('Test & list models').click()
  await expect(p.getByText('Use settings for this session')).toBeEnabled()
  await audit(p)
  await p.getByText('Use settings for this session').click()
  for (const msg of ['blocked', 'request cap reached']) {
    await p.getByText('Review', { exact: true }).click()
    await p.getByText('Send request to Google').click()
    await expect(p.getByRole('alert')).toContainText(msg)
    await expect(p.getByRole('button', { name: 'Retry' })).toHaveCount(0)
  }
  expect(sends).toBe(1)
  await expect(p.locator('article')).toHaveCount(0)
  await audit(p)
})
test('withholds sensitive local answers', async ({ page: p }) => {
  await assistant(p)
  await p.route('**/api/chat', (r) =>
    r.fulfill({
      json: {
        message: {
          content: JSON.stringify({ items: [{ fact: 'password = fixturevalue', evidenceIds: ['E1'] }] }),
        },
      },
    }),
  )
  await p.getByText('Generate locally').click()
  await expect(p.getByRole('alert')).toContainText('withheld')
  await expect(p.locator('.assistant')).not.toContainText('fixturevalue')
  await expect(p.locator('article')).toHaveCount(0)
})
test('Ollama setup uses the page origin and only appears for Ollama', async ({ page: p }) => {
  await p.setViewportSize({ width: 360, height: 780 })
  await p.getByTitle('Model settings').click()
  const provider = p.getByLabel('Provider', { exact: true })
  const setup = p.getByText('Set up Ollama', { exact: true })
  for (const choice of ['Gemini', 'WebLLM']) {
    await provider.selectOption(choice)
    await expect(setup).toHaveCount(0)
  }
  await provider.selectOption('Ollama')
  await setup.click({ timeout: 2500 })
  const origin = new URL(p.url()).origin
  const system = p.getByLabel('Operating system')
  for (const [os, command] of [
    ['macOS', 'launchctl setenv OLLAMA_ORIGINS "' + origin + '"'],
    ['Windows', origin],
    ['Linux', '[Service]\nEnvironment="OLLAMA_ORIGINS=' + origin + '"'],
  ]) {
    await system.selectOption(os)
    await expect(p.locator('dialog output code')).toHaveText(command)
  }
  await p.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          document.body.dataset.copied = text
        },
      },
    }),
  )
  await p.getByRole('button', { name: 'Copy setup text' }).click()
  expect(await p.evaluate(() => document.body.dataset.copied)).toContain(origin)
  expect(await p.locator('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true)
  await audit(p)
})

test('right sidebar resizes across inspector and AI without covering the map', async ({ page: p }) => {
  await map(p)
  const grip = p.getByRole('slider', { name: 'Resize right sidebar' })
  await expect(grip).toBeVisible({ timeout: 1800 })
  const rect = (await grip.boundingBox())!
  const x = rect.x + rect.width / 2,
    y = rect.y + rect.height / 2
  await p.mouse.move(x, y)
  await p.mouse.down()
  await p.mouse.move(x - 180, y, { steps: 6 })
  await p.mouse.up()
  await expect(p.locator('.inspector')).toHaveCSS('width', '508px')
  await p.getByText('Explain with AI').click()
  const ai = p.locator('.assistant')
  await expect(ai).toHaveCSS('width', '508px')
  await grip.press('ArrowLeft')
  await expect(ai).toHaveCSS('width', '524px')
  await grip.press('End')
  expect((await p.locator('main').first().boundingBox())!.width).toBeGreaterThanOrEqual(360)
  await grip.press('Home')
  await expect(ai).toHaveCSS('width', '320px')
  await grip.dblclick()
  await expect(ai).toHaveCSS('width', '380px')
  await p.setViewportSize({ width: 390, height: 844 })
  await expect(grip).toBeHidden()
  await expect(ai).toHaveCSS('width', '390px')
})
