import type { FileNode, Graph } from './analyze'
import { components } from './layout'

const base = (path: string) => path.split('/').pop()!
const dir = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf('/')))
const title = (s: string) =>
  s.startsWith('[') ? s : s.replace(/[-_]/g, ' ').replace(/(^|\s)\w/g, (x) => x.toUpperCase())
function nextEntry(path: string) {
  return (
    path.match(/^(?:src\/)?app\/((?:[^/]+\/)*)(page|layout)\.[jt]sx?$/) ??
    path.match(/^(?:src\/)?app\/((?:[^/]+\/)*)(route)\.[jt]s$/)
  )
}
function kitEntry(path: string) {
  return (
    path.match(/^src\/routes\/((?:[^/]+\/)*)\+(page|layout)(?:\.svelte|(?:\.server)?\.[jt]s)$/) ??
    path.match(/^src\/routes\/((?:[^/]+\/)*)\+(server)\.[jt]s$/)
  )
}
const names: Record<string, string> = {
  next: 'Next.js',
  react: 'React',
  'react-dom': 'React',
  vite: 'Vite',
  express: 'Express',
  '@sveltejs/kit': 'SvelteKit',
}
const config = /^(next|vite|svelte)\.config\.[cm]?[jt]s$/
function detect(files: Graph, relative: (f: FileNode) => string) {
  const frameworks = new Set<string>()
  const packages = new Set<string>()
  function add(dep: string) {
    if (Object.hasOwn(names, dep)) frameworks.add(names[dep])
  }
  for (const f of files) {
    const path = relative(f)
    if (path === 'package.json' && !f.warning) {
      const pkg = JSON.parse(f.text)
      for (const dep of Object.keys({
        ...pkg?.dependencies,
        ...pkg?.devDependencies,
        ...pkg?.peerDependencies,
      })) {
        packages.add(dep)
        add(dep)
      }
    }
    const match = path.match(config)
    if (match && match[1] !== 'svelte') add(match[1])
    if (match?.[1] === 'svelte' && f.edges.some((e) => e.spec.startsWith('@sveltejs/adapter-')))
      add('@sveltejs/kit')
    if (nextEntry(path)) {
      add('next')
      frameworks.add('App Router')
    }
    if (kitEntry(path)) add('@sveltejs/kit')
    for (const e of f.edges)
      if (e.status === 'external')
        add(
          e.spec === '@sveltejs/kit' || e.spec.startsWith('@sveltejs/kit/')
            ? '@sveltejs/kit'
            : e.spec.split('/')[0],
        )
  }
  for (const f of files)
    for (const e of f.edges) {
      if (e.kind !== 'css-import' || e.status !== 'unresolved') continue
      const pkg = e.spec
        .split('/')
        .slice(0, e.spec.startsWith('@') ? 2 : 1)
        .join('/')
      if (packages.has(pkg)) e.status = 'external'
    }
  if (frameworks.has('Next.js')) add('react')
  return [...frameworks].sort()
}

function moduleName(f: FileNode, path: string) {
  if (f.language === 'CSS') return 'Stylesheets'
  if (f.entry === 'Page' || f.entry === 'HTML page') return 'Pages'
  if (f.entry === 'Layout') return 'Layouts'
  if (f.entry === 'Route handler') return 'API routes'
  if (f.entry === 'Middleware' || f.entry === 'Proxy') return 'Middleware'
  if (f.category === 'Docs') return 'Documentation'
  if (f.category === 'Config') return 'Configuration'
  if (f.category === 'Tests') return 'Tests'
  if (/(^|\/)(components?|ui)\//i.test(path)) return 'Components'
  if (/(^|\/)(libs?|shared|utils?|helpers?)\//i.test(path)) return 'Shared libraries'
  if (f.entry) return 'Entry points'
  if (f.category === 'State') return 'State'
  const folder = dir(path.replace(/^src\//, '')).split('/')[0]
  if (folder && folder !== 'app') return title(folder)
  return f.category === 'UI' ? 'Components' : 'Source'
}

function classify(f: FileNode, path: string) {
  if (f.language === 'HTML') {
    f.category = 'Entry'
    f.entry = 'HTML page'
    return
  }
  if (f.language === 'CSS') {
    f.category = 'Stylesheet'
    return
  }
  const next = nextEntry(path),
    svelte = kitEntry(path)
  const match = next || svelte
  if (match) {
    const parts = match[1].split('/').filter(Boolean)
    if (next && parts.some((x) => x.startsWith('_') || /^\(\./.test(x))) return
    const segments = parts.filter((x) => !/^\([^)]+\)$/.test(x) && !x.startsWith('@'))
    f.route = '/' + segments.join('/')
    f.entry = match[2] === 'page' ? 'Page' : match[2] === 'layout' ? 'Layout' : 'Route handler'
    const friendly = segments.map(title).join(' / ')
    f.label =
      f.entry === 'Route handler'
        ? f.route
        : f.entry === 'Page'
          ? friendly || 'Home'
          : (friendly || 'Root') + ' layout'
  } else if (f.frameworks.includes('Next.js') && /^(src\/)?(middleware|proxy)\.[jt]s$/.test(path)) {
    f.entry = f.label = title(base(path).split('.')[0])
  } else if (
    f.category === 'Entry' &&
    /^(?:src\/)?(?:index|main|app|server)\.[cm]?[jt]sx?$/i.test(path)
  ) {
    f.entry =
      f.frameworks.includes('Express') && f.edges.some((e) => e.spec === 'express')
        ? 'Express entry'
        : f.frameworks.includes('Vite') && /^main\./.test(base(path))
          ? 'Vite entry'
          : 'Conventional entry'
  }
  if (f.entry) f.category = 'Entry'
  else if (f.category === 'Entry') f.category = 'Logic'
}

// Only match static root-relative paths. Prefer literal segments over dynamic,
// catch-all and optional catch-all segments in that order.
function specificity(pattern: string, url: string) {
  const target = url.split('/').filter(Boolean)
  const segments = pattern.split('/').filter(Boolean)
  let rank = ''
  for (const [i, part] of segments.entries()) {
    if (/^\[\[\.\.\..+\]\]$/.test(part)) return rank + '1'
    if (!target[i]) return
    if (/^\[\.\.\..+\]$/.test(part)) return rank + '2'
    if (/^\[[^\]]+\]$/.test(part)) rank += '3'
    else if (part === target[i]) rank += '4'
    else return
  }
  if (segments.length === target.length) return rank + '5'
}
function connect(files: Graph) {
  const handlers = files.filter((f) => f.entry === 'Route handler')
  const layouts = files.filter((f) => f.entry === 'Layout')
  for (const f of files) {
    for (const edge of f.edges) {
      if (edge.kind !== 'http') continue
      const url = edge.spec.split(/[?#]/)[0]
      if (!/^\/(?!\/)/.test(url) || /\\|\/\/|\/\.\.?(?:\/|$)/.test(url)) continue
      const matches = handlers
        .map((h) => ({ h, rank: specificity(h.route!, url) }))
        .filter((x) => x.rank)
        .sort((a, b) => b.rank!.localeCompare(a.rank!))
      if (matches.length && matches[0].rank !== matches[1]?.rank) {
        const handler = matches[0].h
        edge.status = 'internal'
        edge.target = handler.path
        edge.evidence += ' → ' + handler.route
      }
    }
    if (f.entry !== 'Page' && f.entry !== 'Layout') continue
    const ancestor = layouts
      .filter(
        (l) =>
          l !== f &&
          f.path.startsWith(dir(l.path) + '/') &&
          (f.entry !== 'Layout' || dir(l.path) !== dir(f.path)) &&
          (!l.path.includes('+layout') || l.path.endsWith('.svelte')),
      )
      .sort((a, b) => dir(b.path).length - dir(a.path).length)[0]
    if (!ancestor) continue
    const declaration = f.symbols.find((s) => s.name === 'default')
    f.edges.push({
      kind: 'convention',
      path: f.path,
      target: ancestor.path,
      spec: ancestor.path,
      status: 'internal',
      startLine: declaration?.startLine ?? 1,
      endLine: declaration?.startLine ?? 1,
      evidence: 'Nearest enclosing layout by directory · ' + f.path + ' → ' + ancestor.path,
    })
  }
}

export function organize(graph: Graph) {
  const scopes = new Set(
    graph
      .filter((f) => base(f.path) === 'package.json' || config.test(base(f.path)))
      .map((f) => dir(f.path)),
  )
  const roots = [...scopes].filter(Boolean).sort((a, b) => b.length - a.length)
  const projects = new Map<string, Graph>()
  for (const f of graph) {
    const root = roots.find((r) => f.path.startsWith(r + '/')) || ''
    if (!projects.has(root)) projects.set(root, [])
    projects.get(root)!.push(f)
  }
  for (const [root, files] of projects) {
    const relative = (f: FileNode) => (root ? f.path.slice(root.length + 1) : f.path)
    const frameworks = detect(files, relative)
    for (const f of files) {
      f.frameworks = frameworks
      classify(f, relative(f))
      f.group = moduleName(f, relative(f))
    }
    const scripts = new Set(
      files.flatMap((f) => f.edges.filter((e) => e.kind === 'script' && e.target).map((e) => e.target)),
    )
    for (const f of files)
      if (
        scripts.has(f.path) &&
        f.language === 'JavaScript' &&
        ['Source', 'Js', 'Entry points'].includes(f.group)
      )
        f.group = 'Scripts'
    connect(files)
  }
  // Bound very heterogeneous trees without splitting related folders into arbitrary batches.
  const counts = new Map<string, number>()
  for (const f of graph) counts.set(f.group, (counts.get(f.group) || 0) + 1)
  if (counts.size > 24) {
    const keep = new Set([...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)!).slice(0, 18))
    for (const f of graph)
      if (
        !keep.has(f.group) &&
        !['Pages', 'API routes', 'Layouts', 'Middleware', 'Components'].includes(f.group)
      )
        f.group = 'Other source'
  }
  // Resolve name collisions using shortest distinguishing parent paths.
  const byLabel = new Map<string, Graph>()
  for (const f of graph) {
    if (!byLabel.has(f.label)) byLabel.set(f.label, [])
    byLabel.get(f.label)!.push(f)
  }
  const used = new Set<string>()
  for (const [name, files] of byLabel) {
    for (const f of files) {
      if (files.length > 1) {
        const parents = dir(f.path).split('/')
        let n = 1
        while (
          n < parents.length &&
          files.some(
            (x) => x !== f && dir(x.path).split('/').slice(-n).join('/') === parents.slice(-n).join('/'),
          )
        )
          n++
        f.label = name + ' · ' + (parents.slice(-n).join('/') || 'root')
      }
      if (used.has(f.label)) f.label += ' · ' + f.path
      used.add(f.label)
    }
  }
}

export function overview(graph: Graph) {
  const index = new Map(graph.map((f, i) => [f.path, i]))
  const edges = graph.flatMap((f) => f.edges)
  const pairs: [number, number][] = edges
    .filter((e) => e.kind !== 'navigation' && e.target && index.has(e.target))
    .map((e) => [index.get(e.path)!, index.get(e.target!)!])
  const cycles = components(graph.length, pairs)
    .filter((g) => g.length > 1 || pairs.some(([a, b]) => a === b && a === g[0]))
    .map((g) => g.map((i) => graph[i]))
  return {
    frameworks: [...new Set(graph.flatMap((f) => f.frameworks))],
    languages: [...new Set(graph.map((f) => f.language))],
    entries: graph.filter((f) => f.entry),
    endpoints: graph.filter((f) => f.entry === 'Route handler'),
    cycles,
    resolved: edges.filter((e) => e.status === 'internal'),
    external: edges.filter((e) => e.status === 'external'),
    unresolved: edges.filter((e) => e.status === 'unresolved'),
  }
}
