import { it, expect } from 'vitest'
import { analyze } from '../src/lib/analyze'
import { sample } from '../src/lib/example'
import { context, validate, cacheKey } from '../src/lib/ai'
import { defaults } from '../src/lib/providers'
it('repairs wrappers and retains valid citations only', async () => {
  const { graph } = analyze(sample)
  const { prompt, registry } = context(graph, graph, 'File', '')
  const x = { path: 'src/main.ts', startLine: 1, endLine: 1, fact: 'imports render' }
  const r = validate(
    'json ' +
      JSON.stringify({
        items: [x, { ...x, path: 'ghost' }, { ...x, endLine: 123 }, { ...x, symbol: 'phantom' }, {}],
      }),
    registry,
  )
  expect(r.items).toEqual([x])
  expect(r.rejected).toBe(4)
  expect(r.invented).toBe(1)
  expect(r.repairs).toBe(1)
  expect(() => validate('oops', registry)).toThrow()
  expect(await cacheKey(prompt, defaults, '1')).not.toBe(await cacheKey(prompt, defaults, '2'))
})
it('maps only valid excerpt IDs and recovers a complete item before truncation', async () => {
  const { browserRequest, fromExcerpt } = await import('../src/lib/ai')
  const { graph } = analyze(sample)
  const original = context(graph, [graph[1]], 'File', '')
  const { prompt, references } = browserRequest(original)
  expect(prompt).toContain('S1 src/main.ts')
  expect(references.S1).toEqual({ path: 'src/main.ts', startLine: 1, endLine: 6 })
  const reply = { reference: 'S1', fact: 'Imports render', interpretation: 'Entry point' }
  const converted = fromExcerpt(JSON.stringify(reply), references)
  expect(validate(converted, original.registry).items[0].path).toBe('src/main.ts')
  expect(() => fromExcerpt(JSON.stringify({ ...reply, reference: 'S999' }), references)).toThrow(
    'Unknown excerpt',
  )
  expect(validate(converted.slice(0, -2) + ',{"broken', original.registry).items.length).toBe(1)
})
