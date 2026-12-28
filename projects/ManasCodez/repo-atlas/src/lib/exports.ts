import { tone, relation } from '../../brand/colors'
import { routes, rounded } from './routing'
import type { project } from './graph'
import { bounds, W, H, type Positions } from './layout'
import { serialize, type Workspace } from './storage'
type Diagram = { view: ReturnType<typeof project>; points: Positions }
const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export function draw({ view, points }: Diagram) {
  const b = bounds(Object.values(points))
  const nodes = view.cards.map((c) => {
    const { x, y } = points[c.id]
    return `<g transform="translate(${x} ${y})"><rect width="${W}" height="${H}" fill="#172330" stroke="${tone(c.category === 'Module' ? c.name : c.files[0]?.language || c.category)}" rx="9"/><text x="12" y="32" fill="white" font-size="14" ${c.name.length > 17 ? 'textLength="164" lengthAdjust="spacingAndGlyphs"' : ''}>${escape(c.name)}</text><text x="12" y="54" fill="#42debf" font-size="12">${c.category} · ${c.files.length}</text></g>`
  })
  const links = routes(view.links, points).map(
    (route, i) =>
      `<path d="${rounded(route.points)}" fill="none" stroke="${relation(view.links[i].refs).color}" stroke-dasharray="${relation(view.links[i].refs).dash || 'none'}" stroke-width="2" marker-end="url(#end)"/><text x="${route.labelX}" y="${route.labelY - 4}" fill="#eef3fa" font-size="12">${view.links[i].refs.length}</text>`,
  )
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${b.width + 60}" height="${b.height + 60}" viewBox="${b.left - 30} ${b.top - 30} ${b.width + 60} ${b.height + 60}" font-family="sans-serif"><defs><marker id="end" markerWidth="8" markerHeight="8" refX="8" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#91acc9"/></marker></defs><rect x="${b.left - 30}" y="${b.top - 30}" width="100%" height="100%" fill="#0c1118"/>${links.join('')}${nodes.join('')}</svg>`
}
export async function download(w: Workspace, d: Diagram, type: string) {
  const names = d.view.cards.map((c) => c.id)
  let blob: Blob
  if (type === 'json') blob = new Blob([serialize(w)], { type: 'application/json' })
  else if (type === 'md')
    blob = new Blob([
      '# ' +
        w.name +
        '\n\nA → B means A depends on B.\n\n' +
        w.graph
          .map(
            (f) =>
              '- ' +
              f.path +
              ' (' +
              f.category +
              ') ' +
              f.edges
                .map(
                  (e) =>
                    '→ ' +
                    (e.target || e.spec) +
                    ' (' +
                    e.kind +
                    (e.kind === 'convention' ? ' by path' : ' L' + e.startLine) +
                    ')',
                )
                .join(', '),
          )
          .join('\n'),
    ])
  else if (type === 'mmd')
    blob = new Blob([
      'flowchart TD\n' +
        d.view.cards
          .map((c, i) => 'n' + i + '["' + c.name.replace(/[^\w./ -]/g, '_') + '"]')
          .join('\n') +
        '\n' +
        d.view.links
          .map((l) => 'n' + names.indexOf(l.source) + ' --> n' + names.indexOf(l.target))
          .join('\n'),
    ])
  else {
    if (!names.length) throw Error('Clear filters to export a diagram.')
    blob = new Blob([draw(d)], { type: 'image/svg+xml' })
    if (type === 'png') {
      const image = new Image()
      image.src = URL.createObjectURL(blob)
      try {
        await image.decode()
      } finally {
        URL.revokeObjectURL(image.src)
      }
      const canvas = document.createElement('canvas')
      const scale = Math.min(2, 8000 / Math.max(image.width, image.height))
      canvas.width = image.width * scale
      canvas.height = image.height * scale
      canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
      blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(Error('Diagram too large')))),
      )
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'repo-atlas.' + type
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
