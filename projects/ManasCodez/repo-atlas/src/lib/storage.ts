import Dexie, { type EntityTable } from 'dexie'
import { z } from 'zod'
import { limits, safe, type Source } from './import'
import type { Graph } from './analyze'
const names = z.array(z.string().max(400)).max(2000)
const schema = z.object({
  version: z.literal(1),
  name: z.string().trim().min(1).max(150),
  repo: z
    .string()
    .regex(/^([\w.-]+\/[\w.-]+)?$/)
    .default(''),
  branch: z.string().default(''),
  commit: z.string().default(''),
  sources: z
    .array(z.object({ path: z.string(), text: z.string() }))
    .min(1)
    .max(limits.files),
  planDone: names.default([]),
  task: z.string().max(500).default(''),
  bookmarks: names.default([]),
  done: names.default([]),
  expanded: names.default([]),
  mode: z
    .enum(['Automatic', 'Hierarchical', 'Left to right', 'Radial', 'Neighbourhood', 'Clustered'])
    .default('Automatic'),
  positions: z
    .record(z.string(), z.object({ x: z.number().finite(), y: z.number().finite() }))
    .default({}),
})
export type Workspace = z.infer<typeof schema> & {
  id: string
  updated: number
  graph: Graph
  answers: Record<string, string>
}
export function migrate(data: unknown) {
  const obj = schema.parse(data)
  const seen = new Set<string>()
  let total = 0
  for (const f of obj.sources) {
    const size = new TextEncoder().encode(f.text).length
    if (seen.has(f.path) || !safe(f.path, size) || (total += size) > limits.total)
      throw Error('Unsafe, duplicate or oversized file')
    seen.add(f.path)
  }
  return obj
}
export function fresh(name: string, sources: Source[], graph: Graph): Workspace {
  return {
    ...migrate({ name, sources, version: 1 }),
    id: crypto.randomUUID(),
    updated: Date.now(),
    graph,
    answers: {},
  }
}
export function serialize(w: Workspace) {
  return JSON.stringify(migrate(w))
}
export const db = new Dexie('RepoAtlas') as Dexie & { spaces: EntityTable<Workspace, 'id'> }
db.version(1).stores({ spaces: 'id,updated' })
