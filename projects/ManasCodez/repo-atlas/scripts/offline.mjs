import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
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
const url = process.env.SITE_URL
if (url) {
  const origin = new URL(url).href
  if (!origin.startsWith('https://') || !origin.endsWith('/'))
    throw Error('SITE_URL must be https and end with /')
  const p = 'build/index.html'
  writeFileSync(
    p,
    readFileSync(p, 'utf8').replace(
      '</head>',
      '<link rel="canonical" href="' +
        origin +
        '"><meta property="og:url" content="' +
        origin +
        '"><meta property="og:image" content="' +
        origin +
        '1200.png"></head>',
    ),
  )
}
if (url) {
  const pages = ['', 'privacy.html', 'terms.html', 'about.html']
  for (const path of pages.slice(1)) {
    const file = 'build/' + path
    writeFileSync(
      file,
      readFileSync(file, 'utf8').replace(
        '</head>',
        '<link rel="canonical" href="' +
          url +
          path +
          '"><meta property="og:image" content="' +
          url +
          '1200.png"></head>',
      ),
    )
  }
  writeFileSync(
    'build/sitemap.xml',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      pages.map((p) => '<url><loc>' + url + p + '</loc></url>').join('') +
      '</urlset>',
  )
}
