import { it, expect } from 'vitest'
import { analyze } from '../src/lib/analyze'
import { project } from '../src/lib/graph'
export function parse(files: Record<string, string>) {
  return analyze(Object.entries(files).map(([path, text]) => ({ path, text }))).graph
}
it('names Next pages, separates modules, and resolves a static HTTP request', () => {
  const graph = parse({
    'src/app/(account)/dashboard/page.jsx':
      "export default async function Page(){return fetch(\n '/api/chat?mode=all'\n)}",
    'src/app/shop/page.jsx': 'export default function Shop(){return null}',
    'src/app/api/chat/route.js': 'export function GET(){return Response.json([])}',
    'src/app/api/messages/route.js': 'export function GET(){return Response.json([])}',
    'src/app/layout.jsx': 'export default function Layout({children}){return children}',
  })
  expect(graph.map((f) => f.label)).toEqual([
    'Dashboard',
    'Shop',
    '/api/chat',
    '/api/messages',
    'Root layout',
  ])
  expect(graph[0].edges).toContainEqual(
    expect.objectContaining({ kind: 'http', startLine: 1, endLine: 3, target: graph[2].path }),
  )
  expect(graph[0].edges).toContainEqual(
    expect.objectContaining({ kind: 'convention', target: graph[4].path }),
  )
  expect(project(graph, []).cards.map((c) => c.name)).toEqual(['Pages', 'API routes', 'Layouts'])
  expect(graph[3].incoming).toHaveLength(0)
})

import { overview } from '../src/lib/frameworks'
import { context, validate, browserRequest } from '../src/lib/ai'
import { routes, intersects, rounded } from '../src/lib/routing'
import { readdirSync, readFileSync, statSync } from 'node:fs'
function fixture() {
  const root = 'tests/fixtures/next-app/'
  return parse(
    Object.fromEntries(
      readdirSync(root, { recursive: true, encoding: 'utf8' })
        .filter((p) => statSync(root + p).isFile())
        .map((p) => [p, readFileSync(root + p, 'utf8')]),
    ),
  )
}
it('projects evidence across modules, inside modules, and in a file neighbourhood', () => {
  const graph = fixture(),
    original = JSON.stringify(graph)
  const summary = overview(graph)
  expect(summary.frameworks).toEqual(['App Router', 'Next.js', 'React'])
  expect(summary.entries).toHaveLength(8)
  expect(summary.endpoints.map((f) => f.route).sort()).toEqual([
    '/api/chat',
    '/api/health',
    '/api/items/[id]',
  ])
  const view = project(graph, [])
  expect(view.cards.every((c) => c.category === 'Module')).toBe(true)
  expect(view.links.find((e) => e.source === 'Pages' && e.target === 'Components')?.refs).toHaveLength(2)
  expect(view.links.find((e) => e.source === 'Pages' && e.target === 'Layouts')?.refs).toHaveLength(3)
  const item = graph.find((f) => f.label === 'Shop / [id]')!
  expect(item.edges.map((e) => e.target)).toEqual(['src/lib/price.js', 'src/app/(store)/layout.jsx'])
  expect(
    project(graph, ['Components']).links.some(
      (e) => e.source.endsWith('Button.jsx') && e.target.endsWith('Label.jsx'),
    ),
  ).toBe(true)
  const health = graph.find((f) => f.route === '/api/health')!
  expect(project(graph, ['API routes', health.path]).cards.map((c) => c.id)).toEqual([health.path])
  expect(JSON.stringify(graph)).toBe(original)
})
it('matches request literals without guessing ambiguous handlers, clients or computed URLs', () => {
  const graph = parse({
    'app/api/[id]/route.js': '',
    'app/api/info/route.js': '',
    'app/files/[...rest]/route.ts': '',
    'app/optional/[[...rest]]/route.ts': '',
    'app/(a)/conflict/route.ts': '',
    'app/(b)/conflict/route.ts': '',
    'app/_private/page.tsx': '',
    'middleware.ts': '',
    'src/proxy.ts': '',
    'caller.ts':
      "import http from 'axios';http.get('/api/info');http.post('/api/2?q=1');window.fetch('/files/a/b');globalThis.fetch('/optional');fetch(\u0060/conflict\u0060);fetch('/missing');fetch('/api');fetch('/api/../file');fetch('//host/path');fetch('https://other/api');fetch(\u0060/api/\u0024{id}\u0060);unrelated.get('/api/info')",
    'shadow.ts':
      "function fn({fetch}, ...args){fetch('/api/info')} const noop=(a=2)=>a; try{}catch(error){}",
  })
  const f = graph.find((x) => x.path === 'caller.ts')!
  expect(f.edges.filter((e) => e.kind === 'http').map((e) => e.target || e.status)).toEqual([
    'app/api/info/route.js',
    'app/api/[id]/route.js',
    'app/files/[...rest]/route.ts',
    'app/optional/[[...rest]]/route.ts',
    'unresolved',
    'unresolved',
    'unresolved',
    'unresolved',
  ])
  const call = f.edges.find((e) => e.kind === 'http')!
  expect(f.text.slice(call.startOffset, call.endOffset)).toBe("http.get('/api/info')")
  expect(graph.at(-1)?.edges).toHaveLength(0)
  expect(graph[6].entry).toBeUndefined()
  expect(graph.slice(7, 9).map((f) => f.entry)).toEqual(['Middleware', 'Proxy'])
  expect(new Set(graph.map((f) => f.label)).size).toBe(graph.length)
})
it('recognises scoped projects, component frameworks and conventional entry files', () => {
  const graph = parse({
    'web/package.json': '{"devDependencies":{"vite":"*"},"peerDependencies":{"react":"*"}}',
    'web/vite.config.ts': '',
    'web/src/main.tsx': "import 'react-dom/client';fetch('/api/chat')",
    'backend/package.json': '{"dependencies":{"express":"*"}}',
    'backend/server.js': "const express=require('express')",
    'site/svelte.config.js': "import adapter from '@sveltejs/adapter-static'",
    'site/src/routes/+layout.svelte': '<slot/>',
    'site/src/routes/+page.svelte': '<h1>Hello</h1>',
    'site/src/routes/api/chat/+server.ts': 'export function GET(){}',
    'site/src/a.ts': "import {json} from '@sveltejs/kit';fetch('/api/chat')",
    'other/next.config.mjs': 'export default {}',
    'other/src/middleware.ts': '',
  })
  expect(graph[2].entry).toBe('Vite entry')
  expect(graph[2].frameworks).toEqual(['React', 'Vite'])
  expect(graph[2].edges[1].target).toBeUndefined()
  expect(graph[4].entry).toBe('Express entry')
  expect(graph[7].language).toBe('Svelte')
  expect(graph[7].edges[0].kind).toBe('convention')
  expect(graph[9].edges[1].target).toBe(graph[8].path)
  expect(graph.at(-1)?.entry).toBe('Middleware')
})
it('reports real cycles and leaves repeated filenames individually addressable', () => {
  const graph = parse({
    'a/lib/util.ts': "export * from '../../b/lib/util'",
    'b/lib/util.ts': "import('../../a/lib/util')",
    'c/lib/util.ts': "import './util'",
    'app/homepage.tsx': '',
    'app/team/route.jsx': '',
    'src/routes/+server.svelte': '',
  })
  const info = overview(graph)
  expect(info.cycles.map((g) => g.length).sort()).toEqual([1, 2])
  expect(info.frameworks).toEqual([])
  expect(new Set(graph.map((f) => f.label)).size).toBe(6)
  expect(graph[0].edges[0].kind).toBe('re-export')
  expect(graph[1].edges[0].kind).toBe('dynamic')
})
it('grounds every provider and rejects unknown file mentions in prose', () => {
  const graph = fixture(),
    f = graph.find((f) => f.label === 'Dashboard')!
  const ctx = context(graph, [f], 'File', '')
  expect(ctx.prompt).toContain('Next.js')
  expect(ctx.prompt).toContain('src/app/api/chat/route.js')
  expect(browserRequest(ctx).prompt).toContain('App Router')
  const x = { path: f.path, startLine: 1, endLine: 2, fact: 'Next.js page' }
  const r = validate(
    JSON.stringify({
      items: [
        x,
        { ...x, fact: 'Reads src/ghost.ts' },
        { ...x, interpretation: 'Called by unknown.js' },
        { ...x, fact: f.path },
      ],
    }),
    ctx.registry,
  )
  expect(r.items).toHaveLength(2)
  expect(r.invented).toBe(2)
})
it('routes around intervening cards, including opposing edges and self loops', () => {
  const boxes = { a: { x: 0, y: 0 }, b: { x: 260, y: 0 }, c: { x: 520, y: 0 } }
  const links = routes(
    [
      { source: 'a', target: 'c' },
      { source: 'c', target: 'a' },
      { source: 'b', target: 'b' },
    ],
    boxes,
  )
  for (const { points } of links.slice(0, 2)) {
    for (let i = 1; i < points.length; i++)
      expect(intersects([points[i - 1], points[i]], boxes.b)).toBe(false)
  }
  expect(links[0].start).not.toBe(links[1].end)
  expect(rounded(links[2].points)).toContain('Q')
})

import { relation } from '../brand/colors'
it('uses a distinct pattern for mixed references and marks unresolved targets', () => {
  const refs = [
    { kind: 'http', status: 'internal' },
    { kind: 'import', status: 'internal' },
  ]
  expect(relation(refs)).toMatchObject({ key: 'mixed', description: 'http, import' })
  expect(relation(refs).dash).not.toBe(relation(refs.slice(0, 1)).dash)
  expect(relation([{ kind: 'import', status: 'unresolved' }]).key).toBe('unresolved')
})
it('moves a count away from a crossing at the midpoint', () => {
  const paths = routes(
    [
      { source: 'a', target: 'b' },
      { source: 'c', target: 'd' },
    ],
    { a: { x: 0, y: 200 }, b: { x: 600, y: 200 }, c: { x: 300, y: 0 }, d: { x: 300, y: 400 } },
  )
  expect(Math.abs(paths[0].labelX - paths[1].labelX)).toBeGreaterThan(18)
  expect(Math.abs(paths[0].labelY - paths[1].labelY)).toBeGreaterThan(12)
})

it('anchors API workflow context to the selected App Router request and handler', () => {
  const graph = fixture()
  const page = graph.find((f) => f.label === 'Dashboard')!
  const call = page.edges.find((e) => e.kind === 'http' && e.target?.endsWith('api/chat/route.js'))!
  expect(call).toBeDefined()
  const r = context(
    graph,
    [page, graph.find((f) => f.path === call.target)!],
    'Relationship',
    'Trace the chat request',
    { links: [call] },
  )
  expect(r.excerpts[0].path).toBe(page.path)
  expect(r.registry.has(call.target!)).toBe(true)
  expect(r.prompt).toContain('/api/chat?filter=new')
  expect(r.prompt).toContain('http → ' + call.target)
})
