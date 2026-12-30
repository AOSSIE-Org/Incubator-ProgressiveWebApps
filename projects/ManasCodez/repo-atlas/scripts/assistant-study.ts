import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { analyze } from '../src/lib/analyze'
import { context, validate } from '../src/lib/ai'
import { providers, defaults } from '../src/lib/providers'
import { sample } from '../src/lib/example'
const base =
  'https://raw.githubusercontent.com/Testing-the-best/Shudh-India/2c95a6e80173c999809053ea231513125b5b8d0d/'
const settings = { ...defaults, model: 'qwen3:8b', thinking: 'off' as const }
async function study(name: string, files: typeof sample, question: string) {
  const { graph } = analyze(files)
  const req = context(graph, [graph[0]], 'File', question)
  const t = Date.now()
  const reply = await providers.Ollama.generate(
    { settings, key: '', signal: AbortSignal.timeout(180000), progress: () => {} },
    req.prompt,
  )
  console.log(
    JSON.stringify({
      name,
      model: settings.model,
      question,
      ms: Date.now() - t,
      input: reply.input,
      output: reply.output,
      files: req.excerpts.map((x) => [x.id, x.path, x.startLine, x.startLine + x.rows.length - 1]),
      ...validate(reply.text, req.registry),
    }),
  )
}
if (!process.env.ONLY_TRACK)
  await study(
    'RepoAtlas',
    ['src/lib/graph.ts', 'src/lib/analyze.ts', 'src/lib/frontend.ts'].map((path) => ({
      path,
      text: process.env.STUDY_REF
        ? execFileSync('git', ['show', process.env.STUDY_REF + ':./' + path], { encoding: 'utf8' })
        : readFileSync(path, 'utf8'),
    })),
    'How does the graph decide which neighbouring files to display when I open a module?',
  )
if (!process.env.ONLY_TRACK)
  await study('Pocket Notes', sample, 'How does searching notes work, from loading through rendering?')
await study(
  'Shudh-India',
  await Promise.all(
    ['pages/track.html', 'js/track.js', 'css/track.css', 'css/menu.css'].map(async (path) => {
      const r = await fetch(base + path)
      if (!r.ok) throw Error(String(r.status))
      return { path, text: await r.text() }
    }),
  ),
  'What happens when I try to track an order, and how can I verify it?',
)
