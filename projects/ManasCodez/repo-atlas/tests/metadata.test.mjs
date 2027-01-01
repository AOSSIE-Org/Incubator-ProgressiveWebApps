import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseDocument, DomUtils } from 'htmlparser2'
import sharp from 'sharp'
import { siteUrl, pageMetadata } from '../scripts/metadata.mjs'

const pages = '/Aossie-Incubator-ProgressiveWebApps'
const expected = 'https://manascodez.github.io' + pages + '/'
test('Pages fallback, custom domains and invalid deployment settings', () => {
  assert.equal(siteUrl(pages)?.href, expected)
  assert.equal(siteUrl(''), null)
  assert.equal(siteUrl('', 'https://repoatlas.org/')?.pathname, '/')
  for (const bad of [
    '',
    'invalid',
    'https://localhost/app/',
    'http://site.org/app/',
    'https://site.org/app',
    'https://site.org/app/app/',
    'https://site.org/app/?x',
    'https://user@site.org/app/',
  ])
    assert.throws(() => siteUrl('/app', bad))
})

test('preview dimensions and manifest icons', async () => {
  for (const [size, height] of [
    [1200, 630],
    [180, 180],
    [192, 192],
    [512, 512],
  ]) {
    const data = await sharp('build/' + size + '.png').metadata()
    assert.deepEqual([data.format, data.width, data.height], ['png', size, height])
  }
})

const titles = new Set()
const descriptions = new Set()
for (const path of ['', 'about.html', 'terms.html', 'privacy.html']) {
  test('static head for /' + path, () => {
    const file = readFileSync('build/' + (path || 'index.html'), 'utf8')
    const site = siteUrl(process.env.BASE_PATH, process.env.SITE_URL)
    const html = site ? file : pageMetadata(file, path, new URL(expected))
    const doc = parseDocument(html)
    /** @param {string} name */
    function one(name, attrs = {}) {
      const nodes = DomUtils.findAll(
        (el) => el.name === name && Object.entries(attrs).every(([k, v]) => el.attribs[k] === v),
        doc.children,
      )
      assert.equal(nodes.length, 1, name + JSON.stringify(attrs))
      return nodes[0]
    }
    /** @param {string} key */
    function meta(key) {
      const attr = key.startsWith('og:') ? 'property' : 'name'
      const value = one('meta', { [attr]: key }).attribs.content
      assert.ok(value?.trim())
      return value
    }
    const base = site?.href ?? expected
    const title = DomUtils.textContent(one('title'))
    const description = meta('description')
    assert.match(title, /RepoAtlas/)
    assert.ok(!titles.has(title) && !descriptions.has(description))
    titles.add(title)
    descriptions.add(description)
    one('html', { lang: 'en' })
    if (path) one('h1')
    meta('theme-color')
    for (const rel of ['icon', 'manifest', 'apple-touch-icon'])
      assert.ok(one('link', { rel }).attribs.href)
    assert.equal(one('link', { rel: 'canonical' }).attribs.href, base + path)
    assert.equal(meta('og:url'), base + path)
    assert.equal(meta('og:type'), 'website')
    assert.equal(meta('og:site_name'), 'RepoAtlas')
    assert.equal(meta('og:image:width'), '1200')
    assert.equal(meta('og:image:height'), '630')
    assert.equal(meta('twitter:card'), 'summary_large_image')
    for (const prefix of ['twitter:', 'og:']) {
      assert.equal(meta(prefix + 'title'), title)
      assert.equal(meta(prefix + 'description'), description)
      assert.equal(meta(prefix + 'image'), base + '1200.png')
      assert.match(meta(prefix + 'image:alt'), /RepoAtlas/)
    }
    if (!path) {
      const app = JSON.parse(DomUtils.textContent(one('script', { type: 'application/ld+json' })))
      assert.equal(app.url, base)
      assert.equal(app['@type'], 'WebApplication')
    }
  })
}
