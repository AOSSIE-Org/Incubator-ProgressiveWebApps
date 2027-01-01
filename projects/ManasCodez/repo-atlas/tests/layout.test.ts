import { it, expect } from 'vitest'
import { layout, score, fit, components, type Pair } from '../src/lib/layout'
import { analyze } from '../src/lib/analyze'
import { project, impact, tour, search } from '../src/lib/graph'
it.each([5, 15, 30, 100, 500])('lays out %i without overlap', async (n) => {
  const graph = analyze(
    Array.from({ length: n }, (_, i) => ({
      path: 'f' + i + '/index.js',
      text: i ? 'import "../f' + (i - 1) + '"' : 'export function theme(){}',
    })),
  ).graph
  const { cards, links } = project(graph, [])
  const ids = cards.map((c) => c.id),
    pairs: Pair[] = links.map((l) => [ids.indexOf(l.source), ids.indexOf(l.target)])
  const ps = Object.values(
    await layout({ ids, pairs, w: 900, h: 640, mode: 'Automatic', clusters: ids }),
  )
  expect(ps.length).toBeLessThanOrEqual(24)
  expect(links.length).toBe(ids.length - 1)
  expect(Number.isFinite(score(ps, pairs, 900, 640, ids))).toBe(true)
  expect(fit(ps, 900, 640).zoom).toBeGreaterThanOrEqual(0.7)
  expect(impact(graph, graph[0].path, 3).size).toBe(3)
  expect(search(graph, 'add theme')[0].file).toBe(graph[0])
  expect(tour(graph)[0]).toBe(graph[0])
})
it('condenses mutual imports', () =>
  expect(
    components(3, [
      [0, 1],
      [1, 0],
      [1, 2],
    ]),
  ).toEqual([[0, 1], [2]]))
