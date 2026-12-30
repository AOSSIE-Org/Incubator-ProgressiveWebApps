import { expect, it } from 'vitest'
import { analyze } from '../src/lib/analyze'
import { archive, candidates, preview, read, safe } from '../src/lib/import'
import { zipSync, strToU8 } from 'fflate'
it('filters paths before decoding and handles corrupt source', async () => {
  for (const p of [
    '.git/a.ts',
    '../a.ts',
    'node_modules/a.ts',
    'secret.json',
    'a.min.js',
    'a.png',
    'a\\b.ts',
    'a/.env.js',
  ])
    expect(safe(p, 1)).toBe(false)
  const files = archive(
    zipSync({ 'r/src/a.ts': strToU8('ok'), 'r/.env': strToU8('bad'), 'r/b.js': new Uint8Array([255]) }),
  )
  expect(await read(preview(candidates(files)), new AbortController().signal, () => {})).toEqual({
    sources: [{ path: 'src/a.ts', text: 'ok' }],
    errors: ['b.js'],
  })
})
it('tracks exact lines and resolution through cycles, aliases and packages', () => {
  const graph = analyze(
    Object.entries({
      'main.ts':
        "import type {A} from './lib'\nexport {Card} from '@/Card'\nimport('foo');require('react');import('./oops');import(x)",
      'lib/index.ts': "import '../main.js';export interface A{}",
      'tsconfig.json': '{"compilerOptions":{"paths":{"@/*":["ui/*"]}}}',
      'ui/Card.tsx': 'export const Card=()=> <div/>',
      'pkg/package.json': '{"name":"foo","exports":{".":"./x.js"}}',
      'pkg/x.js': '',
      'broken.js': 'let !',
      'README.md': '# Test',
    }).map(([path, text]) => ({ path, text })),
  ).graph
  expect(graph[0].edges.map((e) => e.target || e.status)).toEqual([
    'lib/index.ts',
    'ui/Card.tsx',
    'pkg/x.js',
    'external',
    'unresolved',
    'unresolved',
  ])
  expect(graph[0].edges[1]).toMatchObject({ kind: 're-export', startLine: 2, endLine: 2 })
  expect(graph[0].incoming[0].kind).toBe('import')
  expect(graph[3].symbols[0]).toMatchObject({ kind: 'Component', exported: true })
  expect(graph[6].warning).toBeTruthy()
  expect(graph[7].symbols[0].name).toBe('Test')
})
