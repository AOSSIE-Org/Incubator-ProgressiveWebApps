import type { Graph, Edge, FileNode } from './analyze'
export function impact(graph: Graph, path: string, depth: number) {
  const byPath = new Map(graph.map((f) => [f.path, f]))
  const paths = new Map([[path, [path]]])
  for (const [p, chain] of paths) {
    if (chain.length > depth) continue
    for (const e of byPath.get(p)?.incoming || [])
      if (e.kind !== 'navigation' && !paths.has(e.path)) paths.set(e.path, [e.path, ...chain])
  }
  paths.delete(path)
  return paths
}
export function search(graph: Graph, q: string) {
  const words = q
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w && !['add', 'new', 'the', 'a', 'to', 'improve', 'change', 'another'].includes(w))
  const scores = new Map<string, number>()
  for (const f of graph) {
    const label = [f.path, f.label, f.group, f.category, ...f.symbols.map((s) => s.name)]
        .join(' ')
        .toLowerCase(),
      code = f.text.toLowerCase()
    const score = words.reduce((sum, w) => sum + (label.includes(w) ? 8 : code.includes(w) ? 3 : 0), 0)
    if (score) scores.set(f.path, score)
  }
  const direct = new Map(scores)
  for (const f of graph)
    if (direct.has(f.path)) {
      for (const p of [...f.edges.map((e) => e.target), ...f.incoming.map((e) => e.path)])
        if (p && !scores.has(p)) scores.set(p, 1)
    }
  return graph
    .filter((f) => scores.has(f.path))
    .map((f) => ({
      file: f,
      score: scores.get(f.path)!,
      line: Math.max(
        1,
        1 + f.text.split('\n').findIndex((l) => words.some((w) => l.toLowerCase().includes(w))),
      ),
    }))
    .sort((a, b) => b.score - a.score || a.file.path.localeCompare(b.file.path))
}
export function tour(graph: Graph) {
  const entry = graph.find((f) => f.category === 'Entry')
  const steps = [
    graph.find((f) => /readme.md$/i.test(f.path)),
    entry,
    graph.find((f) => f.path === entry?.edges.find((e) => e.target)?.target),
    ...['UI', 'Logic', 'State', 'Utility', 'Config', 'Tests'].map((c) =>
      graph.find((f) => f.category === c),
    ),
    graph.find((f) => /contributing.md$/i.test(f.path)),
  ]
  return Array.from(new Set([...steps, ...new Map(graph.map((f) => [f.group, f])).values()]))
    .filter((f): f is FileNode => !!f)
    .slice(0, 15)
}
export type Card = { id: string; name: string; category: string; files: Graph; neighbour?: boolean }
export type Link = { source: string; target: string; refs: Edge[] }
export function project(
  graph: Graph,
  expanded: string[],
  external = false,
  unresolved = false,
  trace?: Set<string>,
) {
  const cards = new Map<string, Card>(),
    ids = new Map<string, string>(),
    links = new Map<string, Link>()
  // The overview contains modules only, even for a one-file module.
  // Drilling down projects file IDs without editing the underlying edge list.
  const [group, selected] = expanded
  const focus = graph.find((f) => f.path === selected)
  const adjacent =
    focus &&
    new Set([focus.path, ...focus.edges.map((e) => e.target), ...focus.incoming.map((e) => e.path)])
  const neighbours = new Set<string>()
  if (group && !focus) {
    for (const f of graph)
      if (f.group === group) {
        for (const edge of [...f.edges, ...f.incoming]) {
          const path = edge.path === f.path ? edge.target : edge.path
          if (path) neighbours.add(path)
        }
      }
  }
  const context = new Set(
    graph
      .filter((f) => f.group !== group && neighbours.has(f.path))
      .slice(0, 12)
      .map((f) => f.path),
  )
  const visible = trace
    ? graph
        .filter(
          (f) =>
            trace.has(f.path) ||
            f.edges.some((e) => e.target && trace.has(e.target)) ||
            f.incoming.some((e) => trace.has(e.path)),
        )
        .sort((a, b) => Number(trace.has(b.path)) - Number(trace.has(a.path)))
        .slice(0, trace.size + 6)
    : graph.filter((f) =>
        adjacent ? adjacent.has(f.path) : !group || f.group === group || context.has(f.path),
      )
  for (const f of visible) {
    const id = trace || group ? f.path : f.group
    if (!cards.has(id))
      cards.set(id, {
        id,
        name: trace || group ? f.label : f.group,
        category: trace || group ? f.category : 'Module',
        files: [],
        neighbour: trace ? !trace.has(f.path) : context.has(f.path),
      })
    cards.get(id)!.files.push(f)
    ids.set(f.path, id)
  }
  for (const f of visible)
    for (const e of f.edges) {
      if (context.has(f.path) && (!e.target || context.has(e.target))) continue
      const source = ids.get(f.path)!
      let target = e.target ? ids.get(e.target) : undefined
      if (
        !target &&
        ((e.status === 'external' && external) || (e.status === 'unresolved' && unresolved))
      ) {
        target = ':' + e.status + e.spec
        if (!cards.has(target))
          cards.set(target, { id: target, name: e.spec || 'Expression', category: e.status, files: [] })
      }
      if (!target || (source === target && !group)) continue
      const key = JSON.stringify([source, target])
      if (!links.has(key)) links.set(key, { source, target, refs: [] })
      links.get(key)!.refs.push(e)
    }
  return { cards: [...cards.values()], links: [...links.values()] }
}
