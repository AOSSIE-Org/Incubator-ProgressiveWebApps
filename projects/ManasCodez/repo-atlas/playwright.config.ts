import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
const local =
  homedir() +
  '/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
const baseURL = 'http://localhost:4317' + (process.env.BASE_PATH || '') + '/'
export default defineConfig({
  testDir: 'tests',
  testMatch:
    process.env.WEBLLM === '1'
      ? 'webllm.spec.ts'
      : process.env.LIVE === '1'
        ? 'live.spec.ts'
        : 'app.spec.ts',
  snapshotPathTemplate: '{testDir}/../docs/{arg}{ext}',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.014 } },
  workers: 1,
  timeout: 30000,
  reporter: 'list',
  use: {
    baseURL,
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || (existsSync(local) ? local : undefined),
    },
    viewport: { width: 1360, height: 850 },
  },
  webServer: { command: 'npm run preview -- --port 4317 --strictPort', url: baseURL },
})
