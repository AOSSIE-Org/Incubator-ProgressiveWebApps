export const colors: Record<string, string> = {
  Pages: '#60a5fa',
  Components: '#b59aff',
  'API routes': '#fb923c',
  Layouts: '#939bff',
  'Shared libraries': '#22d3ee',
  Stylesheets: '#f472b6',
  Scripts: '#facc15',
  State: '#2dd4bf',
  Configuration: '#aab9ce',
  Documentation: '#80d882',
  Tests: '#34d399',
  Middleware: '#fbbf24',
  'Entry points': '#42debf',
  Logic: '#82b8ff',
  Source: '#9db1c8',
  external: '#a1afc1',
  unresolved: '#f87171',
  TypeScript: '#60a5fa',
  JavaScript: '#facc15',
  HTML: '#fb923c',
  CSS: '#f472b6',
  Svelte: '#ff9075',
  JSON: '#aab9ce',
  Markdown: '#80d882',
  JSX: '#22d3ee',
  TSX: '#939bff',
}
export const tone = (name: string) => (Object.hasOwn(colors, name) ? colors[name] : '#80bccc')
export const strokes: Record<string, [string, string]> = {
  import: ['Pages', ''],
  require: ['Pages', ''],
  'type-import': ['Pages', '3 3'],
  're-export': ['Layouts', '9 3 2 3'],
  dynamic: ['Components', '6 4'],
  http: ['API routes', '10 4'],
  convention: ['State', '2 5'],
  script: ['Scripts', ''],
  stylesheet: ['Stylesheets', ''],
  'css-import': ['Stylesheets', '6 3'],
  navigation: ['Shared libraries', '4 4'],
  external: ['external', '3 4'],
  unresolved: ['unresolved', '5 4'],
  mixed: ['Source', '10 3 2 3'],
}
export function relation(refs: { kind: string; status: string }[]) {
  const kinds = [...new Set(refs.map((e) => e.kind))]
  const key = kinds.length > 1 ? 'mixed' : refs[0].status === 'internal' ? kinds[0] : refs[0].status
  const [category, dash] = strokes[key] ?? strokes.import
  return { color: tone(category), dash, key, description: kinds.join(', ') }
}
