import { frontend } from './frontend'
import { organize } from './frameworks'
import { requests } from './requests'
import { parse } from '@babel/parser'
import type { Node } from '@babel/types'
import type { Source } from './import'
export type Ref = { path: string; startLine: number; endLine: number }
export type Edge = Ref & {
  spec: string
  target?: string
  status: 'internal' | 'external' | 'unresolved'
  evidence?: string
  startOffset?: number
  endOffset?: number
  kind: string
}
export type SymbolRef = Ref & { name: string; kind: string; exported: boolean }
export type FileNode = Source & {
  label: string
  entry?: string
  route?: string
  frameworks: string[]
  category: string
  language: string
  group: string
  warning: string
  symbols: SymbolRef[]
  edges: Edge[]
  incoming: Edge[]
}
export type Graph = FileNode[]
const directory = (p: string) => p.substring(0, p.lastIndexOf('/'))
function join(...pieces: string[]) {
  const parts: string[] = []
  for (const part of pieces.join('/').split('/')) {
    if (part === '..') {
      if (!parts.pop()) return ''
    } else if (part && part !== '.') parts.push(part)
  }
  return parts.join('/')
}
function resolver(files: Source[]) {
  const paths = new Set(files.map((f) => f.path))
  const bases: { scope: string; root: string }[] = []
  const aliases: {
    pre: string
    post: string
    root: string
    targets: string[]
    pattern: boolean
    scope: string
  }[] = []
  const packages = new Map<string, { root: string; data: any }>()
  for (const { path, text } of files) {
    if (!/(^|\/)(tsconfig|jsconfig|package)\.json$/.test(path)) continue
    try {
      const data = JSON.parse(text),
        root = directory(path),
        opts = data.compilerOptions
      if (path.endsWith('package.json') && typeof data.name === 'string')
        packages.set(data.name, { root, data })
      if (typeof opts?.baseUrl === 'string') bases.push({ scope: root, root: join(root, opts.baseUrl) })
      for (const [key, val] of Object.entries(opts?.paths || {})) {
        if (!Array.isArray(val)) continue
        const [pre, post = ''] = key.split('*')
        aliases.push({
          pre,
          post,
          root: join(root, String(opts.baseUrl || '.')),
          targets: val.filter((t) => typeof t === 'string'),
          pattern: key.includes('*'),
          scope: root,
        })
      }
    } catch {
      /* Invalid JSON receives a file warning below. */
    }
  }
  bases.sort((a, b) => b.scope.length - a.scope.length)
  aliases.sort((a, b) => b.scope.length - a.scope.length || b.pre.length - a.pre.length)
  function find(p: string) {
    if (!p) return
    for (const base of [p, p.replace(/\.js$/, ''), p + '/index']) {
      for (const ext of [
        '',
        '.ts',
        '.tsx',
        '.js',
        '.jsx',
        '.mts',
        '.cts',
        '.mjs',
        '.cjs',
        '.json',
        '.d.ts',
      ])
        if (paths.has(base + ext)) return base + ext
    }
  }
  return (source: string, s: string): [string | undefined, Edge['status']] => {
    const hit = (p?: string): [string | undefined, Edge['status']] => [p, p ? 'internal' : 'unresolved']
    if (!s || s.startsWith('/') || s.startsWith('#')) return hit()
    if (s.startsWith('.')) return hit(find(join(directory(source), s)))
    for (const a of aliases)
      if (
        (!a.scope || source.startsWith(a.scope + '/')) &&
        (a.pattern ? s.startsWith(a.pre) && s.endsWith(a.post) : a.pre === s)
      ) {
        for (const t of a.targets) {
          const p = find(join(a.root, t.replace('*', s.slice(a.pre.length, s.length - a.post.length))))
          if (p) return hit(p)
        }
        return hit()
      }
    const base = bases.find((b) => !b.scope || source.startsWith(b.scope + '/'))
    if (base) {
      const local = find(join(base.root, s))
      if (local) return hit(local)
    }
    const name = s
        .split('/')
        .slice(0, s.startsWith('@') ? 2 : 1)
        .join('/'),
      pkg = packages.get(name)
    if (pkg) {
      const { root, data } = pkg,
        sub = s.slice(name.length),
        exp = data.exports?.['.' + sub] ?? (!sub ? data.exports : undefined)
      // An explicit exports map is authoritative. Do not expose a private file
      // merely because it exists in the workspace.
      const t =
        data.exports !== undefined
          ? typeof exp === 'string'
            ? exp
            : (exp?.import ?? exp?.default)
          : sub
            ? sub.slice(1)
            : data.module || data.main || 'index'
      return hit(typeof t === 'string' ? find(join(root, t)) : undefined)
    }
    return [undefined, s.startsWith('@/') || s.startsWith('~/') ? 'unresolved' : 'external']
  }
}
function inspect(file: Source, paths: Set<string>): FileNode {
  const { path, text } = file,
    ext = path.split('.').pop()!.toLowerCase()
  const name = path.split('/').pop()!
  const language =
    (
      {
        html: 'HTML',
        htm: 'HTML',
        css: 'CSS',
        svelte: 'Svelte',
        md: 'Markdown',
        json: 'JSON',
        jsx: 'JSX',
        tsx: 'TSX',
      } as Record<string, string>
    )[ext] || (ext.endsWith('ts') ? 'TypeScript' : 'JavaScript')
  let category = /(^|[/.])(__tests__|tests?|spec)[/.]/i.test(path)
    ? 'Tests'
    : /^(main|index|app|server)\./i.test(name)
      ? 'Entry'
      : ext === 'json' || name.includes('.config.')
        ? 'Config'
        : ext === 'md'
          ? 'Docs'
          : /(^|\/)(stores?|state)(\/|\.)/i.test(path)
            ? 'State'
            : /component|\/ui\/|[jt]sx$/i.test(path)
              ? 'UI'
              : /util|helper/i.test(path)
                ? 'Utility'
                : 'Logic'
  const symbols: SymbolRef[] = [],
    edges: Edge[] = []
  let warning = ''
  const ref = (n: Node) => ({ path, startLine: n.loc!.start.line, endLine: n.loc!.end.line })
  const location = (n: Node) => ({ ...ref(n), startOffset: n.start!, endOffset: n.end! })
  let http: ReturnType<typeof requests>
  function visit(n: Node, exported = false) {
    http.track(n)
    const symbol = (name: string, kind: string) => symbols.push({ ...ref(n), name, kind, exported })
    const edge = (spec: string, kind: string) =>
      edges.push({ ...location(n), spec, status: 'unresolved', kind })
    switch (n.type) {
      case 'ImportDeclaration':
        edge(n.source.value, n.importKind === 'type' ? 'type-import' : 'import')
        break
      case 'ExportAllDeclaration':
        edge(n.source.value, 're-export')
        symbol('*', 're-export')
        break
      case 'ExportNamedDeclaration':
        if (n.source) edge(n.source.value, 're-export')
        for (const sp of n.specifiers)
          symbol(sp.exported.type === 'Identifier' ? sp.exported.name : sp.exported.value, 'export')
        if (n.declaration) visit(n.declaration, true)
        return
      case 'ExportDefaultDeclaration':
        symbol('default', 'export')
        visit(n.declaration, true)
        return
      case 'CallExpression':
        if (
          n.callee.type === 'Import' ||
          (n.callee.type === 'Identifier' && n.callee.name === 'require')
        ) {
          const arg = n.arguments[0]
          edge(
            arg?.type === 'StringLiteral' ? arg.value : '',
            n.callee.type === 'Import' ? 'dynamic' : 'require',
          )
        }
        break
      case 'FunctionDeclaration':
      case 'ClassDeclaration':
      case 'TSInterfaceDeclaration':
      case 'TSTypeAliasDeclaration':
      case 'TSEnumDeclaration':
        if (n.id) symbol(n.id.name, n.type.replace('Declaration', '').replace(/^TS/, ''))
        break
      case 'VariableDeclarator':
        if (n.id.type === 'Identifier')
          symbol(
            n.id.name,
            n.init?.type === 'ArrowFunctionExpression' || n.init?.type === 'FunctionExpression'
              ? 'Function'
              : 'Variable',
          )
        break
    }
    for (const v of Object.values(n)) {
      for (const child of Array.isArray(v) ? v : [v])
        if (child && typeof child.type === 'string' && child.loc)
          visit(child, exported && n.type === 'VariableDeclaration')
    }
  }
  try {
    if (language === 'HTML' || language === 'CSS') edges.push(...frontend(file, paths))
    else if (ext === 'json') {
      const data = JSON.parse(text)
      if (data?.name && typeof data.name === 'string')
        symbols.push({
          name: data.name,
          kind: 'Package',
          path,
          startLine: 1,
          endLine: text.split('\n').length,
          exported: false,
        })
    } else if (ext === 'md')
      text.split('\n').forEach((l, i) => {
        if (/^#+ /.test(l))
          symbols.push({
            name: l.replace(/^#+ /, ''),
            kind: 'Heading',
            path,
            startLine: i + 1,
            endLine: i + 1,
            exported: false,
          })
      })
    else if (ext !== 'svelte') {
      const ast = parse(text, {
        sourceType: 'unambiguous',
        plugins: [
          ...(ext.includes('t') ? ['typescript' as const] : []),
          ...(!ext.endsWith('ts') ? ['jsx' as const] : []),
          'decorators-legacy',
        ],
      }).program
      http = requests()
      visit(ast)
      for (const call of http.calls) {
        const request = http.resolve(call)
        if (request) edges.push({ ...location(call), ...request, kind: 'http', status: 'unresolved' })
      }
      edges.sort((a, b) => a.startOffset! - b.startOffset!)
    }
  } catch (e) {
    warning = String(e).slice(0, 180)
  }
  for (const s of symbols) {
    if (s.kind === 'export' || s.kind === 're-export') s.exported = true
    if (s.kind === 'Function' && /^[A-Z]/.test(s.name) && ext.endsWith('x')) s.kind = 'Component'
  }
  return {
    ...file,
    label: name,
    frameworks: [],
    category,
    language,
    warning,
    symbols,
    edges,
    incoming: [],
    group: '',
  }
}
export function analyze(files: Source[], progress = (stage: string) => {}) {
  const start = performance.now(),
    paths = new Set(files.map((f) => f.path)),
    graph = files.map((f) => inspect(f, paths)),
    parsed = performance.now()
  progress('Resolving imports')
  const resolve = resolver(files)
  for (const f of graph)
    if (f.language !== 'HTML' && f.language !== 'CSS')
      for (const e of f.edges) [e.target, e.status] = resolve(f.path, e.spec)
  organize(graph)
  progress('Building dependency graph')
  const map = new Map(graph.map((f) => [f.path, f]))
  for (const f of graph) for (const e of f.edges) if (e.target) map.get(e.target)!.incoming.push(e)
  return { graph, parseMs: parsed - start, graphMs: performance.now() - parsed }
}
