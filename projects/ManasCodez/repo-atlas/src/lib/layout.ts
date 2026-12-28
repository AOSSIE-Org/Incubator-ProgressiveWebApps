export type Point = { x: number; y: number }
export type Positions = Record<string, Point>
export const W = 202,
  H = 88
export type Pair = [number, number]
export function components(n: number, pairs: Pair[]) {
  const adj = Array.from({ length: n }, () => [] as number[])
  for (const [i, j] of pairs) adj[i].push(j)
  const ids: number[] = [],
    low: number[] = [],
    stack: number[] = [],
    groups: number[][] = [],
    active = new Set<number>()
  let k = 0
  function visit(i: number) {
    ids[i] = low[i] = ++k
    stack.push(i)
    active.add(i)
    for (const j of adj[i]) {
      if (!ids[j]) {
        visit(j)
        low[i] = Math.min(low[i], low[j])
      } else if (active.has(j)) low[i] = Math.min(low[i], ids[j])
    }
    if (low[i] === ids[i]) {
      const group: number[] = []
      do {
        const j = stack.pop()!
        active.delete(j)
        group.push(j)
      } while (active.has(i))
      groups.push(group.reverse())
    }
  }
  for (let i = 0; i < n; i++) if (!ids[i]) visit(i)
  return groups.reverse()
}
export function bounds(points: Point[]) {
  const left = Math.min(...points.map((p) => p.x)),
    top = Math.min(...points.map((p) => p.y))
  return {
    left,
    top,
    width: Math.max(...points.map((p) => p.x)) + W - left,
    height: Math.max(...points.map((p) => p.y)) + H - top,
  }
}
export function fit(points: Point[], w: number, h: number, min = 0.72) {
  const b = bounds(points)
  const zoom = Math.max(min, Math.min(1.12, (w - 74) / b.width, (h - 140) / b.height))
  return { zoom, x: w / 2 - (b.left + b.width / 2) * zoom, y: h / 2 - (b.top + b.height / 2) * zoom }
}
const side = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
export function score(ps: Point[], pairs: Pair[], w: number, h: number, clusters: string[]) {
  const b = bounds(ps)
  let cost =
    Math.abs(Math.log((b.width * Math.max(160, h - 140)) / (b.height * w))) +
    Math.max(0, 1 - (b.width * fit(ps, w, h, 0.01).zoom) / w) * 1.5 +
    1 / fit(ps, w, h, 0.01).zoom +
    (0.16 * b.width * b.height) / (ps.length * W * H)
  for (let i = 0; i < ps.length; i++)
    for (let j = 0; j < i; j++) {
      const x = Math.abs(ps[i].x - ps[j].x),
        y = Math.abs(ps[i].y - ps[j].y)
      if (x < W && y < H) return Infinity
      if (clusters[i] === clusters[j]) cost += (x + y) / (ps.length * 5000)
    }
  // Prefer forward flow while keeping independent files at the perimeter.
  const connected = new Set(pairs.flat())
  if (connected.size)
    for (const [i, p] of ps.entries()) {
      if (!connected.has(i)) {
        cost += Math.max(0, 1 - (p.y - b.top + H) / b.height) * 0.23
      }
    }
  // Reward direct neighbours and penalize long diagonals through crowded gaps.
  const sample = pairs.slice(0, 100)
  for (const [i, j] of sample) {
    const a = ps[i],
      b = ps[j]
    if (b.y < a.y - 10 || (Math.abs(b.y - a.y) <= 10 && b.x < a.x)) cost += 0.35
    if (a.x !== b.x && a.y !== b.y) cost += 0.22
    cost += Math.hypot(a.x - b.x, a.y - b.y) / (sample.length * 180)
    for (const c of ps) {
      if (c === a || c === b) continue
      if (
        Math.abs(c.x - (a.x + b.x) / 2) > (Math.abs(b.x - a.x) + W) / 2 ||
        Math.abs(c.y - (a.y + b.y) / 2) > (Math.abs(b.y - a.y) + H) / 2
      )
        continue
      if (2 * Math.abs(side(a, b, c)) < W * Math.abs(a.y - b.y) + H * Math.abs(a.x - b.x)) cost += 1.5
    }
    for (const [k, l] of sample) {
      const c = ps[k],
        d = ps[l]
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) cost += 0.18
    }
  }
  return cost
}
export async function layout({
  ids,
  pairs,
  w,
  h,
  mode,
  clusters,
}: {
  ids: string[]
  pairs: Pair[]
  w: number
  h: number
  mode: string
  clusters: string[]
}) {
  const n = ids.length,
    groups = components(n, pairs),
    attached = new Set(pairs.flat()),
    order = groups.flat().sort((a, b) => Number(attached.has(b)) - Number(attached.has(a)))
  const choices: Point[][] = []
  const gap = Math.min(100, 56 + Math.round((pairs.length / Math.max(1, n)) * 12))
  const stepX = W + gap,
    stepY = H + gap
  function grid(cols: number, fold: boolean) {
    const ps: Point[] = []
    order.forEach((i, k) => {
      const row = Math.floor(k / cols),
        col = k % cols
      ps[i] = { x: (fold && row % 2 ? cols - 1 - col : col) * stepX, y: row * stepY }
    })
    return ps
  }
  if (mode === 'Automatic' || mode === 'Clustered' || mode === 'Neighbourhood') {
    const cols = Math.ceil(Math.sqrt((n * w * stepY) / (Math.max(160, h - 140) * stepX)))
    for (const c of [cols, cols + 1, Math.max(1, cols - 1)]) choices.push(grid(c, true), grid(c, false))
  }
  if (mode === 'Radial' || mode === 'Automatic') {
    const r = n < 2 ? 0 : 1.2 / (2 * Math.sin(Math.PI / n))
    choices.push(
      ids.map((_, i) => ({
        x: r * stepX * Math.sin((i * 2 * Math.PI) / n),
        y: -r * stepY * Math.cos((i * 2 * Math.PI) / n),
      })),
    )
  }
  if (['Automatic', 'Hierarchical', 'Left to right'].includes(mode) && n <= 100) {
    const { default: ELK } = await import('elkjs/lib/elk.bundled.js')
    const elk = new ELK()
    const g = ids.map((_, i) => groups.findIndex((a) => a.includes(i)))
    const edges = [...new Set(pairs.map(([i, j]) => g[i] + ':' + g[j]))]
      .map((id) => id.split(':'))
      .filter(([i, j]) => i !== j)
      .map(([i, j], k) => ({ id: 'e' + k, sources: [i], targets: [j] }))
    for (const direction of mode === 'Automatic'
      ? ['DOWN', 'RIGHT']
      : [mode === 'Hierarchical' ? 'DOWN' : 'RIGHT']) {
      const result = await elk.layout({
        id: 'root',
        children: groups.map((a, i) => ({ id: String(i), width: a.length * stepX - gap, height: H })),
        edges,
        layoutOptions: {
          'elk.algorithm': 'layered',
          'elk.direction': direction,
          'elk.spacing.nodeNode': String(gap),
          'elk.layered.spacing.nodeNodeBetweenLayers': String(gap + 16),
        },
      })
      choices.push(
        ids.map((_, i) => {
          const node = result.children![g[i]]
          return { x: node.x! + stepX * groups[g[i]].indexOf(i), y: node.y! }
        }),
      )
    }
  }
  // A bounded local search prevents arbitrary file order from forcing
  // long edges through populated grid rows in small overviews.
  if (mode === 'Automatic' && n <= 18 && pairs.length > 0 && pairs.length <= 40) {
    for (const ps of choices.slice(0, 6)) {
      let best = score(ps, pairs, w, h, clusters)
      for (let i = 0; i < n; i++)
        for (let j = 0; j < i; j++) {
          const trial = ps.slice()
          ;[trial[i], trial[j]] = [trial[j], trial[i]]
          const cost = score(trial, pairs, w, h, clusters)
          if (cost < best) {
            best = cost
            ps[i] = trial[i]
            ps[j] = trial[j]
          }
        }
    }
  }
  const best =
    choices.map((p) => ({ p, c: score(p, pairs, w, h, clusters) })).sort((a, b) => a.c - b.c)[0]?.p ||
    grid(Math.ceil(Math.sqrt(n)), true)
  return Object.fromEntries(ids.map((id, i) => [id, best[i]])) as Positions
}
