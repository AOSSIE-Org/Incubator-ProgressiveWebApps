import { it, expect } from 'vitest'
import { fresh, serialize, migrate } from '../src/lib/storage'
import { sample } from '../src/lib/example'
import { analyze } from '../src/lib/analyze'
it('round trips only portable data and refuses unknown versions', () => {
  const w = fresh('sample', sample, analyze(sample).graph)
  w.answers.test = 'local'
  expect(migrate(JSON.parse(serialize(w))).sources).toEqual(sample)
  expect(serialize(w)).not.toContain('"answers"')
  expect(() => migrate({ ...w, version: 2 })).toThrow()
  expect(() => migrate({ ...w, sources: [...sample, ...sample] })).toThrow()
  expect(w.graph.flatMap((f) => f.edges).filter((e) => e.status === 'unresolved')).toHaveLength(0)
})
