import sharp from 'sharp'
import { copyFileSync } from 'node:fs'
copyFileSync('brand/logo.svg', 'static/logo.svg')
for (const n of [16, 32, 180, 192, 512]) {
  const width = n,
    height = n
  await sharp({ create: { width, height, channels: 3, background: '#0c1118' } })
    .composite([
      {
        input: await sharp('brand/logo.svg')
          .resize(Math.round(height * 0.7))
          .png()
          .toBuffer(),
      },
    ])
    .png()
    .toFile('static/' + n + '.png')
}

import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
const local =
  homedir() +
  '/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (existsSync(local) ? local : undefined),
})
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await page.goto(new URL('../brand/preview.html', import.meta.url).href)
  await page.addStyleTag({
    content: `@font-face{font-family:Inter;src:url("../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2");font-weight:100 900}`,
  })
  await page.evaluate(async () => {
    await document.fonts.load('750 64px Inter')
    await document.images[0].decode()
  })
  await page.screenshot({ path: 'static/1200.png' })
} finally {
  await browser.close()
}
