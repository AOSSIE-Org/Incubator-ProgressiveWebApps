import { expect, it, vi } from 'vitest'
import { analyze } from '../src/lib/analyze'
import { context, browserRequest, validate } from '../src/lib/ai'
import { discover } from '../src/lib/github'
import { impact, project, search } from '../src/lib/graph'
import { preview, archive } from '../src/lib/import'
import { score } from '../src/lib/layout'
import { zipSync } from 'fflate'
const parse = (sources: Record<string, string>) =>
  analyze(Object.entries(sources).map(([path, text]) => ({ path, text }))).graph
it('uses nested exact aliases and respects invalid and missing paths', () => {
  const graph = parse({
    'src/a.ts':
      "import 'util';import 'alias/util';import 'alias/lost';import '../outside';import '../../escape';import '~/other';export * from 'lib';export default function(){}",
    'tsconfig.json': JSON.stringify({
      compilerOptions: { paths: { util: ['x'], bad: 1, 'alias/*': ['miss/*', 'src/*'] } },
    }),
    'src/tsconfig.json': JSON.stringify({ compilerOptions: { paths: { util: ['util'] } } }),
    'src/util.ts': 'const [x]=[1];export {x as "hyphen-name"}',
    'x.ts': '',
  })
  expect(graph[0].edges.map((e) => e.target || e.status)).toEqual([
    'src/util.ts',
    'src/util.ts',
    'unresolved',
    'unresolved',
    'unresolved',
    'unresolved',
    'external',
  ])
  expect(graph[0].symbols.map((s) => s.name)).toEqual(['*', 'default'])
  expect(graph[3].symbols[0].name).toBe('hyphen-name')
})
it('resolves exported workspace paths and rejects undeclared package subpaths', () => {
  const graph = parse({
    'main.js':
      "import '@lib/foo';import '@lib/foo/utils';import '@lib/foo/private';import 'old';import 'old/extra';import 'fallback';import 'mod';import 'plain';import 'invalid'",
    'lib/package.json':
      '{"name":"@lib/foo","exports":{".":{"import":"./es.js"},"./utils":{"default":"./utils.js"}}}',
    'lib/es.js': '',
    'lib/utils.js': '',
    'lib/private.js': '',
    'old/package.json': '{"name":"old","main":"entry.js"}',
    'old/entry.js': '',
    'old/extra.js': '',
    'fallback/package.json': '{"name":"fallback"}',
    'fallback/index.js': '',
    'mod/package.json': '{"name":"mod","module":"es.js"}',
    'mod/es.js': '',
    'plain/package.json': '{"name":"plain","exports":"./entry.ts"}',
    'plain/entry.ts': '',
    'bad/package.json': '{"name":"invalid","main":4}',
  })
  expect(graph[0].edges.map((e) => e.target || e.status)).toEqual([
    'lib/es.js',
    'lib/utils.js',
    'unresolved',
    'old/entry.js',
    'old/extra.js',
    'fallback/index.js',
    'mod/es.js',
    'plain/entry.ts',
    'unresolved',
  ])
})
it('bounds large excerpts and fails without source', () => {
  const graph = parse(
    Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => ['f' + i + '.md', ('a'.repeat(180) + '\n').repeat(30)]),
    ),
  )
  const r = context(graph, graph, 'Architecture', '')
  expect(new TextEncoder().encode(r.prompt).length).toBeLessThanOrEqual((8192 - 1280) * 2)
  const smaller = context(graph, graph, 'Architecture', '', { budget: 4096 })
  expect(new TextEncoder().encode(smaller.prompt).length).toBeLessThanOrEqual((4096 - 1280) * 2)
  expect(smaller.excerpts.length).toBeLessThan(r.excerpts.length)
  expect(browserRequest(r).prompt.length).toBeLessThan(5900)
  expect(validate('{}', r.registry).items).toHaveLength(0)
  expect(() => context([], [], 'File', '')).toThrow('No usable')
})
it('aggregates repeated references without losing their locations', () => {
  const graph = parse({ 'a.ts': "import 'p';\nimport 'p';import(expr); // token", 'b.ts': '// token' })
  const view = project(graph, [], true, true)
  expect(view.links[0].refs.map((e) => e.startLine)).toEqual([1, 2])
  expect(view.cards.some((c) => c.name === 'Expression')).toBe(true)
  expect(impact(graph, 'missing', 2).size).toBe(0)
  expect(search(graph, 'token').map((s) => s.file.path)).toEqual(['a.ts', 'b.ts'])
  expect(
    score(
      [
        { x: 1, y: 1 },
        { x: 5, y: 2 },
      ],
      [],
      400,
      600,
      ['a', 'b'],
    ),
  ).toBe(Infinity)
})
it('refuses oversize archives before parsing and preserves unrelated roots', () => {
  const bytes = new Uint8Array(250000)
  const data = zipSync(Object.fromEntries(Array.from({ length: 49 }, (_, i) => [i + '.js', bytes])), {
    level: 1,
  })
  expect(() => archive(data)).toThrow('12 MB')
  const items = ['a/file.ts', 'b/file.ts'].map((path) => ({
    path,
    size: 0,
    read: async () => new Uint8Array(),
  }))
  expect(preview(items)).toEqual(items)
})
it.each([
  [404, 'not found'],
  [409, 'Empty repository'],
  [500, 'GitHub returned'],
] as const)('reports GitHub status %i', async (status, reason) => {
  const mock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status }))
  try {
    await expect(
      discover('https://github.com/org/pkg', '', new AbortController().signal),
    ).rejects.toThrow(reason)
  } finally {
    mock.mockRestore()
  }
})
