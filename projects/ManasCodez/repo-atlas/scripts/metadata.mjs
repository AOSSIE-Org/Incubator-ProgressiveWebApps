import { parseDocument, DomUtils } from 'htmlparser2'

const pagesPath = '/Aossie-Incubator-ProgressiveWebApps'
const imageAlt =
  'RepoAtlas — Understand any codebase. Find your first contribution. Pocket Notes dependency graph.'

/** @param {string} [base] @param {string} [configured] */
export function siteUrl(base = '', configured) {
  if (configured === undefined && base === pagesPath)
    configured = 'https://manascodez.github.io' + pagesPath + '/'
  if (configured === undefined) return null
  const url = new URL(configured)
  if (
    url.protocol !== 'https:' ||
    url.pathname !== base + '/' ||
    url.username ||
    url.password ||
    url.href !== url.origin + url.pathname ||
    /(^|\.)localhost$|^127\.|^\[::1\]$/.test(url.hostname) ||
    !/^([/][a-zA-Z0-9._~-]+)*$/.test(base)
  )
    throw Error('SITE_URL must be a public HTTPS URL matching BASE_PATH with a trailing slash')
  return url
}

/** @param {string} html @param {string} path @param {URL} site */
export function pageMetadata(html, path, site) {
  const head = DomUtils.findOne((el) => el.name === 'head', parseDocument(html).children)
  if (!head) throw Error('Missing head in ' + path)
  const titleNode = DomUtils.findOne((el) => el.name === 'title', head.children)
  const description = DomUtils.findOne(
    (el) => el.name === 'meta' && el.attribs.name === 'description',
    head.children,
  )?.attribs.content
  if (!titleNode || !description) throw Error('Missing title or description in ' + path)
  const title = DomUtils.textContent(titleNode)
  const url = new URL(path, site).href
  const image = new URL('1200.png', site).href
  const og = {
    title,
    description,
    type: 'website',
    url,
    site_name: 'RepoAtlas',
    image,
    'image:width': '1200',
    'image:height': '630',
    'image:alt': imageAlt,
  }
  const twitter = { card: 'summary_large_image', title, description, image, 'image:alt': imageAlt }
  const tags = ['<link rel="canonical" href="' + url + '">']
  for (const [prefix, fields] of Object.entries({ og, twitter })) {
    for (const [key, value] of Object.entries(fields)) {
      const content = value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
      tags.push(
        `<meta ${prefix === 'og' ? 'property' : 'name'}="${prefix}:${key}" content="${content}">`,
      )
    }
  }
  if (!path) {
    const app = {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'RepoAtlas',
      applicationCategory: 'DeveloperApplication',
      description,
      url,
      image,
    }
    tags.push(
      '<script type="application/ld+json">' +
        JSON.stringify(app).replaceAll('<', '\\u003c') +
        '</script>',
    )
  }
  return html.replace('</head>', () => tags.join('\n') + '\n</head>')
}
