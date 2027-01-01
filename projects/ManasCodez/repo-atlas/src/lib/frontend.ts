import { Parser } from 'htmlparser2'
import { parse } from 'css-tree'
import type { Edge } from './analyze'
import type { Source } from './import'

// URL resolution only. Imported documents never enter the DOM or load resources.
export function frontend({ path, text }: Source, files: Set<string>): Edge[] {
  const edges: Edge[] = []
  const origin = 'https://repo.invalid'
  const documentURL = new URL(path.split('/').map(encodeURIComponent).join('/'), origin + '/')
  let base: string | undefined
  let line = 1,
    cursor = 0
  function lineAt(offset: number) {
    while (cursor < offset) if (text[cursor++] === '\n') line++
    return line
  }
  function record(kind: string, value: string | undefined, startOffset: number, endOffset: number) {
    const spec = value?.trim()
    if (!spec || spec.startsWith('#') || /[{}]|<%|^(?:javascript|data|mailto|tel):/i.test(spec)) return
    edges.push({
      path,
      kind,
      spec,
      startOffset,
      endOffset,
      startLine: lineAt(startOffset),
      endLine: lineAt(endOffset - 1),
      status: 'unresolved',
    })
  }
  if (/\.css$/i.test(path)) {
    const sheet = parse(text, { positions: true, parseRulePrelude: false, parseValue: false })
    if (sheet.type === 'StyleSheet')
      sheet.children.forEach((node) => {
        if (
          node.type !== 'Atrule' ||
          node.name.toLowerCase() !== 'import' ||
          node.prelude?.type !== 'AtrulePrelude'
        )
          return
        const resource = node.prelude.children.first
        if (resource?.type === 'String' || resource?.type === 'Url')
          record('css-import', resource.value, node.loc!.start.offset, node.loc!.end.offset)
      })
  } else {
    const parser = new Parser({
      onopentag(tag, attrs) {
        const add = (kind: string, value: string) =>
          record(kind, value, parser.startIndex, parser.endIndex + 1)
        if (tag === 'base') base ??= attrs.href
        if (tag === 'script') add('script', attrs.src)
        if (tag === 'link' && attrs.rel?.toLowerCase().split(/\s+/).includes('stylesheet'))
          add('stylesheet', attrs.href)
        if (tag === 'a' && /\.html?(?:[?#]|$)/i.test(attrs.href)) add('navigation', attrs.href)
      },
    })
    parser.end(text)
  }
  for (const edge of edges) {
    try {
      const url = new URL(edge.spec, new URL(base ?? '', documentURL))
      if (url.origin !== origin || /^(?:[a-z][\w+.-]*:|\/\/)/i.test(edge.spec)) {
        edge.status = 'external'
        continue
      }
      const target = decodeURI(url.pathname.slice(1))
      if (files.has(target)) {
        edge.target = target
        edge.status = 'internal'
      }
    } catch {
      // Preserve malformed references as unresolved evidence.
    }
  }
  return edges
}
