import sharp from 'sharp'
import { copyFileSync } from 'node:fs'
copyFileSync('brand/logo.svg', 'static/logo.svg')
for (const n of [16, 32, 180, 192, 512, 1200]) {
  const width = n,
    height = n === 1200 ? 630 : n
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
