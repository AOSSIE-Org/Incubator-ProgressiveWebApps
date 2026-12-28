import { W, H, type Point, type Positions } from './layout'

type Side = 'left' | 'right' | 'top' | 'bottom'
type Segment = [Point, Point]
type Route = { points: Point[]; start: Side; end: Side }
const length = (a: Point, b: Point) => Math.abs(b.x - a.x) + Math.abs(b.y - a.y)
function segments(points: Point[]): Segment[] {
  return points.slice(1).map((p, i) => [points[i], p])
}
function overlaps(a: number, b: number, c: number, d: number) {
  return Math.min(Math.max(a, b), Math.max(c, d)) - Math.max(Math.min(a, b), Math.min(c, d))
}
export function intersects([a, b]: Segment, box: Point, w = W, h = H) {
  return (
    Math.max(a.x, b.x) > box.x - 6 &&
    Math.min(a.x, b.x) < box.x + w + 6 &&
    Math.max(a.y, b.y) > box.y - 6 &&
    Math.min(a.y, b.y) < box.y + h + 6
  )
}
function penalty([a, b]: Segment, [c, d]: Segment) {
  const x = overlaps(a.x, b.x, c.x, d.x),
    y = overlaps(a.y, b.y, c.y, d.y)
  if (x < 0 || y < 0) return 0
  if (x + y > 0) return 65 + (x + y) * 2.1
  return 14
}
// Try both axes, including return lanes outside the bounding boxes. Port choice
// is tied to the actual first and final segment rather than a global direction.
export function routes(links: { source: string; target: string }[], positions: Positions, w = W, h = H) {
  const boxes = Object.values(positions)
  const taken: Segment[] = []
  const paths = links.map(({ source, target }) => {
    const a = positions[source],
      b = positions[target]
    let best: Route | undefined,
      minimum = Infinity
    function consider(start: Side, end: Side, raw: Point[]) {
      const points = raw.filter((p, i) => !i || length(raw[i - 1], p) > 0)
      if (points.length === 3 && (points[0].x === points[2].x || points[0].y === points[2].y))
        points.splice(1, 1)
      const lines = segments(points)
      let cost = lines.length * 18
      for (const [i, line] of lines.entries()) {
        cost += length(...line)
        for (const box of boxes) {
          if ((i === 0 && box === a) || (i === lines.length - 1 && box === b)) continue
          if (intersects(line, box, w, h)) cost += 100000
        }
        for (const prior of taken) cost += penalty(line, prior)
        if (cost >= minimum) return
      }
      best = { points, start, end }
      minimum = cost
    }
    if (source === target || (a.x === b.x && a.y === b.y)) {
      const x = a.x + w,
        y = a.y + h / 2
      consider('right', 'top', [
        { x, y },
        { x: x + 22, y },
        { x: x + 22, y: a.y - 22 },
        { x: x - w / 2, y: a.y - 22 },
        { x: x - w / 2, y: a.y },
      ])
    } else
      for (const vertical of [false, true]) {
        const [x, y, u, v, width, height] = vertical
          ? [a.y, a.x, b.y, b.x, h, w]
          : [a.x, a.y, b.x, b.y, w, h]
        const point = (p: number, q: number) => (vertical ? { x: q, y: p } : { x: p, y: q })
        const side = (right: boolean): Side =>
          vertical ? (right ? 'bottom' : 'top') : right ? 'right' : 'left'
        // A single corner can avoid sharing a port with a parallel link.
        if (Math.abs(x - u) > width / 2 + 20 && Math.abs(y - v) > height / 2 + 20) {
          const src = u > x,
            dst = y > v
          const end: Side = vertical ? (dst ? 'right' : 'left') : dst ? 'bottom' : 'top'
          consider(side(src), end, [
            point(src ? x + width : x, y + height / 2),
            point(u + width / 2, y + height / 2),
            point(u + width / 2, dst ? v + height : v),
          ])
        }
        const mid = (x + u + width) / 2
        const lanes = [mid, x - 24, x + width + 24, u - 24, u + width + 24]
        if (Math.abs(x - u) > width + 65) lanes.push(mid - 19, mid + 19)
        // A parallel lane outside both endpoints can separate a returning reference.
        if (y !== v && Math.abs(x - u) < width)
          lanes.push(Math.min(x, u) - 42, Math.max(x, u) + width + 42)
        for (const lane of new Set(lanes)) {
          if ((lane > x - 12 && lane < x + width + 12) || (lane > u - 12 && lane < u + width + 12))
            continue
          const src = lane > x,
            dst = lane > u
          const sy = y + height / 2,
            ty = v + height / 2
          if (sy === ty && src === dst) continue
          consider(side(src), side(dst), [
            point(src ? x + width : x, sy),
            point(lane, sy),
            point(lane, ty),
            point(dst ? u + width : u, ty),
          ])
        }
      }
    const route = best!
    const lines = segments(route.points)
    if (taken.length < 180) taken.push(...lines)
    return route
  })
  // Position badges after routing so a later path cannot cross an earlier count.
  const labels: Point[] = []
  return paths.map((route, index) => {
    const spans = segments(route.points).sort(([a, b], [c, d]) => length(c, d) - length(a, b))
    let best = Infinity,
      labelX = 0,
      labelY = 0
    for (const [p, q] of spans) {
      for (const t of [0.5, 0.32, 0.68, 0.2, 0.8]) {
        const x = p.x + (q.x - p.x) * t,
          y = p.y + (q.y - p.y) * t
        const rect = { x: x - 17, y: y - 12 }
        let cost = Math.abs(t - 0.5) * 10
        if (Math.min(t, 1 - t) * length(p, q) < 20) cost += 40
        if (labels.some((l) => Math.abs(l.x - x) < 38 && Math.abs(l.y - y) < 34)) cost += 200
        if (boxes.some((b) => x > b.x - 18 && x < b.x + w + 18 && y > b.y - 12 && y < b.y + h + 12))
          cost += 180
        for (const line of taken) if (line[0] !== p && intersects(line, rect, 34, 24)) cost += 50
        if (cost < best) {
          best = cost
          labelX = x
          labelY = y
        }
        if (!best) break
      }
      if (!best) break
    }
    if (index < 200) labels.push({ x: labelX, y: labelY })
    return { ...route, labelX, labelY }
  })
}
export function rounded(points: Point[]) {
  let path = 'M' + points[0].x + ' ' + points[0].y
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i],
      a = points[i - 1],
      b = points[i + 1]
    const r = Math.min(8, length(a, p) / 2, length(p, b) / 2)
    const near = (v: Point) => p.x + Math.sign(v.x - p.x) * r + ' ' + (p.y + Math.sign(v.y - p.y) * r)
    path += ' L' + near(a) + ' Q' + p.x + ' ' + p.y + ' ' + near(b)
  }
  const end = points.at(-1)!
  return path + ' L' + end.x + ' ' + end.y
}
