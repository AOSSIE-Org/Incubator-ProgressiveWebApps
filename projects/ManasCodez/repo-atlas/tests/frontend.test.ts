import { it, expect } from 'vitest'
import { analyze } from '../src/lib/analyze'
import { overview } from '../src/lib/frameworks'
import { project } from '../src/lib/graph'
import { preview, candidates, read } from '../src/lib/import'
import { strToU8 } from 'fflate'

it('imports static frontend files and maps resources, page links and nested CSS', async () => {
  const items = preview(
    candidates({
      'site/index.html': strToU8('<a href="pages/menu.htm#top">Menu</a>'),
      'site/pages/menu.htm': strToU8(
        '<!-- <script src="fake.js"></script> -->\n<LINK rel="stylesheet"\n href="../css/menu.css?v=1">\n<script defer src="/js/menu.js"></script><a href="../index.html">Home</a>',
      ),
      'site/css/menu.css': strToU8(
        '/* @import "missing.css"; */\n@import url("common.css");\n@import "../theme.css" screen;',
      ),
      'site/css/common.css': strToU8(''),
      'site/theme.css': strToU8(''),
      'site/js/menu.js': strToU8(''),
    }),
  )
  expect(items).toHaveLength(6)
  const { sources } = await read(items, new AbortController().signal, () => {})
  const { graph } = analyze(sources)
  const page = graph.find((f) => f.path === 'pages/menu.htm')!
  expect(page.edges.map((e) => [e.kind, e.target, e.startLine, e.endLine])).toEqual([
    ['stylesheet', 'css/menu.css', 2, 3],
    ['script', 'js/menu.js', 4, 4],
    ['navigation', 'index.html', 4, 4],
  ])
  expect(overview(graph).entries).toHaveLength(2)
  expect(overview(graph).cycles).toHaveLength(0)
  expect(graph.find((f) => f.path === 'css/menu.css')!.edges.map((e) => e.target)).toEqual([
    'css/common.css',
    'theme.css',
  ])
  expect(
    project(graph, [])
      .cards.map((c) => c.name)
      .sort(),
  ).toEqual(['Pages', 'Scripts', 'Stylesheets'])
})
it('respects document bases and keeps remote, missing and computed references separate', () => {
  const { graph } = analyze([
    {
      path: 'index.html',
      text: '<base href="assets/"><script src="a%20b.js"></script><script src="//cdn.test/a.js"></script><link rel=stylesheet href="missing.css"><a href="#x">x</a><a href="mailto:me@example.org">email</a><script>const x=1</script>',
    },
    { path: 'assets/a b.js', text: "import '../theme.css'" },
    { path: 'theme.css', text: '@import "https://cdn.test/base.css";' },
    {
      path: 'remote.html',
      text: '<base href="https://other.test/"><script src="assets/a%20b.js"></script>',
    },
  ])
  expect(graph[0].edges.map((e) => e.target || e.status)).toEqual([
    'assets/a b.js',
    'external',
    'unresolved',
  ])
  expect(graph[1].edges[0].target).toBe('theme.css')
  expect(graph[2].edges[0].status).toBe('external')
  expect(graph[3].edges[0].status).toBe('external')
})
it('distinguishes declared CSS packages from missing local stylesheets', () => {
  const { graph } = analyze([
    { path: 'package.json', text: '{"devDependencies":{"tailwindcss":"*"}}' },
    { path: 'src/app.css', text: '@import "tailwindcss"; @import "unknown.css";' },
  ])
  expect(graph[1].edges.map((e) => e.status)).toEqual(['external', 'unresolved'])
})
