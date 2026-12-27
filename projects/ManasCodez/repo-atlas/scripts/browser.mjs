import { spawnSync } from 'node:child_process'
// Playwright supplies FORCE_COLOR to child processes. Respect a caller asking for plain output.
const env = { ...process.env }
if ('NO_COLOR' in env) {
  delete env.NO_COLOR
  env.FORCE_COLOR = '0'
}
const result = spawnSync('playwright', ['test', ...process.argv.slice(2)], { stdio: 'inherit', env })
process.exitCode = result.status ?? 1
