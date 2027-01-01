import { it, expect } from 'vitest'
import { analyze } from '../src/lib/analyze'
import { context, validate } from '../src/lib/ai'
it('finds implementation below line 50 and validates evidence', () => {
  const { graph } = analyze([
    {
      path: 'app.ts',
      text:
        '// setup\n'.repeat(200) +
        'function saveCart(){ localStorage.setItem("cart", JSON.stringify(items)) }',
    },
  ])
  const r = context(graph, graph, 'File', 'How do we saveCart?')
  expect(r.prompt).toContain('localStorage.setItem')
  expect(
    validate(
      JSON.stringify({ items: [{ evidenceIds: ['E1'], fact: 'Cart items are persisted.' }] }),
      r.registry,
    ).items[0].endLine,
  ).toBe(201)
})

import { intent, scrub } from '../src/lib/retrieval'
import { project } from '../src/lib/graph'
import { sample } from '../src/lib/example'
import { defaults, providers } from '../src/lib/providers'
import { vi } from 'vitest'
import { readFileSync } from 'node:fs'

it('directs questions to a specific prompt', () => {
  for (const [question, task] of Object.entries({
    'Find a contribution': 'Contribution',
    'Who uses this?': 'Impact',
    'Trace order': 'Workflow',
    'Read first': 'Tour',
    'What is stored?': 'Question',
  }))
    expect(intent('Architecture', question)).toBe(task)
  expect(intent('Relationship', '')).toBe('Relationship')
})
it('retrieves targeted code across over 100 files and preserves the selected edge', () => {
  const { graph } = analyze([
    ...Array.from({ length: 105 }, (_, i) => ({
      path: 'src/page' + i + '.ts',
      text: 'export const value=' + i,
    })),
    { path: 'src/page.ts', text: '// padding\n'.repeat(100) + "import './cart'" },
    { path: 'src/cart.ts', text: 'export function checkout(){ return 3 }' },
  ])
  const page = graph.find((x) => x.path === 'src/page.ts')!
  const r = context(graph, [page], 'Relationship', '', {
    links: page.edges,
    budget: 3072,
    history: 'checkout',
  })
  expect(r.prompt).toContain('101 import')
  expect(r.prompt).toContain('function checkout')
  expect(new TextEncoder().encode(r.prompt).length).toBeLessThanOrEqual((3072 - 1280) * 2)
  expect(new Set(r.excerpts.map((e) => e.path + e.startLine)).size).toBe(r.excerpts.length)
})
it('focuses a cross-block implementation and avoids confusing impact with projection', () => {
  const { graph } = analyze([{ path: 'graph.ts', text: readFileSync('src/lib/graph.ts', 'utf8') }])
  const r = context(
    graph,
    graph,
    'File',
    'How does the graph decide which neighbouring files to display when I open a module?',
  )
  expect(r.prompt).toContain('neighbours.has')
  expect(r.prompt).toContain('.slice(0, 12)')
  expect(r.prompt).not.toContain('function impact(')
})
it('drops sensitive lines and rejects fabricated citations, symbols and node IDs independently', () => {
  expect(
    scrub(
      '-----BEGIN PRIVATE KEY-----\nfixture\n-----END PRIVATE KEY-----\napi_key="fixture"\nAuthorization: Bearer fixture',
    ),
  ).not.toContain('fixture')
  const { graph } = analyze(sample)
  const r = context(graph, graph, 'Architecture', '')
  const item = { evidenceIds: ['E1'], fact: 'The selected code loads notes.' }
  const items = [
    item,
    { ...item, evidenceIds: ['E404'] },
    { ...item, nodeId: 'fake' },
    { ...item, fact: 'Runs inventedThing()' },
    { ...item, title: 'missing.ts' },
    { ...item, fact: '<link href="x">' },
  ]
  const result = validate(JSON.stringify({ items }), r.registry)
  expect(result.items).toHaveLength(1)
  expect(result.rejected).toBe(5)
})
it('follows incoming paths and keeps traces a projection of the canonical graph', () => {
  const { graph } = analyze(sample)
  const before = JSON.stringify(graph)
  const theme = graph.find((f) => f.path.endsWith('theme.ts'))!
  const r = context(graph, [theme], 'File', 'What could break?')
  expect(r.impactPaths.get('src/main.ts')).toEqual(['src/main.ts', 'src/ui/list.ts', theme.path])
  const view = project(graph, [], false, false, new Set([theme.path, 'README.md']))
  expect(view.cards.some((c) => c.id === 'README.md')).toBe(true)
  expect(
    view.links.every((l) => l.refs.every((e) => e.path === l.source && e.target === l.target)),
  ).toBe(true)
  expect(JSON.stringify(graph)).toBe(before)
})
it('retrieves matched selectors and neighbouring script for a static page', () => {
  const { graph } = analyze([
    {
      path: 'index.html',
      text: '<link rel="stylesheet" href="ui.css"><button class="cart">Buy</button><script src="app.js"></script>',
    },
    { path: 'ui.css', text: '.cart {color: teal}' },
    { path: 'app.js', text: 'document.querySelector(".cart").addEventListener("click", buy)' },
  ])
  const r = context(graph, [graph[0]], 'Relationship', '', { links: graph[0].edges })
  expect(r.prompt).toContain('matched CSS')
  expect(r.prompt).toContain('color: teal')
  expect(r.prompt).toContain('addEventListener')
})
it('streams provisional text only from complete fields and rejects interrupted output', async () => {
  const content = JSON.stringify({ items: [{ fact: 'A plain answer', evidenceIds: ['E1'] }] })
  const chunks = [
    { message: { content: content.slice(0, 6) } },
    { message: { content: content.slice(6) } },
    { done: true, eval_count: 6 },
  ].map((x) => JSON.stringify(x))
  const mock = vi.spyOn(globalThis, 'fetch')
  const stream = vi.fn()
  const opts = {
    settings: { ...defaults, model: 'fixture' },
    stream,
    key: '',
    progress: () => {},
    signal: new AbortController().signal,
  }
  try {
    for (const [index, body] of [
      chunks.join('\n'),
      chunks[0],
      JSON.stringify({ error: 'oops' }),
    ].entries()) {
      mock.mockResolvedValueOnce(
        new Response(body, { headers: { 'content-type': 'application/x-ndjson' } }),
      )
      const run = providers.Ollama.generate(opts, 'test')
      if (index === 0) {
        expect((await run).text).toBe(content)
        expect(stream).toHaveBeenCalledWith('A plain answer')
      } else await expect(run).rejects.toThrow()
    }
  } finally {
    mock.mockRestore()
  }
})
