import { mkdirSync, writeFileSync } from 'node:fs'
import { arch, platform, totalmem } from 'node:os'
import { providers, defaults, ModelSettings } from '../src/lib/providers'
import { context, validate } from '../src/lib/ai'
import { analyze } from '../src/lib/analyze'
import { sample } from '../src/lib/example'
import { search } from '../src/lib/graph'
const [provider = 'Ollama', model = 'qwen3.5:4b', fixture = 'theme'] = process.argv.slice(2)
const cases = {
  theme: ['dark theme', 'src/state/theme.ts'],
  search: ['query notes', 'src/logic/search.ts'],
}
if (!Object.hasOwn(cases, fixture) || !['Ollama', 'Gemini'].includes(provider))
  throw Error('Use Ollama or Gemini with theme or search')
const [task, expected] = cases[fixture as keyof typeof cases]
const settings = ModelSettings.parse({
  ...defaults,
  provider,
  model,
  thinking: provider === 'Ollama' ? 'off' : 'default',
})
const { graph } = analyze(sample)
const files = search(graph, task).map((r) => r.file)
const { prompt, registry } = context(graph, files, 'Contribution', task)
const t = performance.now()
const metadata = {
  settings,
  fixture,
  hardware: [platform(), arch(), Math.round(totalmem() / 2 ** 30) + ' GiB'],
  retrievedTop3: files.slice(0, 3).some((f) => f.path === expected),
  retries: 0,
  humanCorrectness: 'Pending review',
}
async function run() {
  try {
    const reply = await providers[settings.provider].generate(
      {
        settings,
        key: process.env.GEMINI_API_KEY || '',
        signal: AbortSignal.timeout(180000),
        progress: console.log,
      },
      prompt,
    )
    const result = validate(reply.text, registry)
    return {
      ...reply,
      ...result,
      completed: !!result.items.length,
      expectedCited: result.items.some((i) => i.path === expected),
    }
  } catch (e) {
    process.exitCode = 1
    return { completed: false, error: e instanceof SyntaxError ? 'Invalid JSON' : String(e) }
  }
}
const result = { ...metadata, ...(await run()), latencyMs: Math.round(performance.now() - t) }
mkdirSync('evaluation.local', { recursive: true })
const path = 'evaluation.local/' + Date.now()
writeFileSync(path + '.json', JSON.stringify(result, null, 2))
writeFileSync(
  path + '.md',
  '# Evaluation\n\n' +
    Object.entries(result)
      .map(([k, v]) => '- **' + k + '** ' + JSON.stringify(v))
      .join('\n'),
)
console.log(result)
