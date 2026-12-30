export const sample = Object.entries({
  'README.md':
    '# Pocket Notes\nA small TypeScript app for saving, filtering and displaying notes. Open main.ts to follow a search.',
  'src/main.ts':
    "import { render } from './ui/list'\nimport { query } from './logic/search'\nimport { load } from './state/notes'\n\nexport function start(root: HTMLElement, term = '') {\n  render(root, query(load(), term))\n}\nstart(document.body)",
  'src/ui/list.ts':
    "import { row } from './row'\nimport { theme } from '../state/theme'\nexport function render(root: HTMLElement, notes: string[]) {\n  root.dataset.theme = theme()\n  root.replaceChildren(...notes.map(row))\n}",
  'src/ui/row.ts':
    "import { title } from '../utils/text'\nexport function row(note: string) {\n  const item = document.createElement('p')\n  item.textContent = title(note)\n  return item\n}",
  'src/state/theme.ts': "export const theme = () => localStorage.getItem('theme') || 'dark'",
  'src/state/notes.ts':
    "import { clean } from '../utils/text'\nexport function load(): string[] {\n  return (localStorage.getItem('notes') || 'First note').split('\\n').map(clean)\n}\nexport function save(notes: string[]) {\n  localStorage.setItem('notes', notes.join('\\n'))\n}",
  'src/logic/search.ts':
    "import { clean } from '../utils/text'\nexport function query(notes: string[], term: string) {\n  return notes.filter(n => clean(n).includes(clean(term)))\n}",
  'src/utils/text.ts':
    'export const clean = (s: string) => s.trim().toLowerCase()\nexport const title = (s: string) => s.slice(0, 60)',
  'tests/search.test.ts':
    "import { query } from '../src/logic/search'\nimport { test, expect } from 'vitest'\ntest('case insensitive', () => expect(query(['ABC'], 'a')).toEqual(['ABC']))",
  'package.json':
    '{"name":"pocket-notes","private":true,"scripts":{"test":"vitest run"},"devDependencies":{"vitest":"^4.0.0"}}',
}).map(([path, text]) => ({ path, text }))
