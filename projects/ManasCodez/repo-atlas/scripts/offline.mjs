import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { siteUrl, pageMetadata } from './metadata.mjs'
const site = siteUrl(process.env.BASE_PATH, process.env.SITE_URL)
if (site) {
  const pages = ['', 'privacy.html', 'terms.html', 'about.html']
  for (const path of pages) {
    const file = 'build/' + (path || 'index.html')
    writeFileSync(file, pageMetadata(readFileSync(file, 'utf8'), path, site))
  }
  writeFileSync(
    'build/sitemap.xml',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      pages.map((p) => '<url><loc>' + site.href + p + '</loc></url>').join('') +
      '</urlset>',
  )
}

const paths = readdirSync('build', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'sw.js' && !f.name.endsWith('.map'))
  .map((f) => f.parentPath.slice(5) + '/' + f.name)
  .map((p) => '.' + p)
writeFileSync(
  'build/sw.js',
  'const files=' +
    JSON.stringify(paths) +
    ',version=' +
    Date.now() +
    ';\n' +
    readFileSync('scripts/worker.template', 'utf8'),
)
