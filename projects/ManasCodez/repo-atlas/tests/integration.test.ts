import { afterEach, it, expect, vi } from 'vitest'
import { defaults, providers, type Settings } from '../src/lib/providers'
import { draw, download } from '../src/lib/exports'
import { fresh } from '../src/lib/storage'
import { analyze } from '../src/lib/analyze'
import { project, impact, search } from '../src/lib/graph'
import { archive, read, local, preview } from '../src/lib/import'
import { layout } from '../src/lib/layout'
import { sample } from '../src/lib/example'
const opts = {
  settings: { ...defaults, model: 'test' },
  key: '',
  signal: new AbortController().signal,
  progress: () => {},
}
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
it('discovers models, streams no intermediate text and respects thinking', async () => {
  const mock = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ models: [{ name: 'test' }] }))
    .mockResolvedValueOnce(
      Response.json({
        message: { content: 'ok' },
        load_duration: 1200000,
        prompt_eval_count: 10,
        eval_count: 5,
      }),
    )
  expect(await providers.Ollama.models(opts)).toEqual(['test'])
  expect(
    await providers.Ollama.generate(
      { ...opts, settings: { ...opts.settings, thinking: 'off' } },
      'task',
    ),
  ).toEqual({ text: 'ok', input: 10, output: 5, loadMs: 1.2 })
  expect(JSON.parse(String(mock.mock.calls[1][1]?.body))).toMatchObject({
    format: 'json',
    think: false,
    stream: false,
  })
  await expect(
    providers.Ollama.models({
      ...opts,
      settings: { ...opts.settings, endpoint: 'https://example.org' },
    }),
  ).rejects.toThrow('loopback')
  expect(mock).toHaveBeenCalledTimes(2)
})
it('keeps the Gemini key in headers only and requires explicit configuration', async () => {
  const settings: Settings = { ...opts.settings, provider: 'Gemini' }
  const cloud = { ...opts, settings, key: 'mock-test-key' }
  const mock = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(
      Response.json({
        models: [
          { name: 'models/gemini-example', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/embedding' },
        ],
      }),
    )
    .mockResolvedValueOnce(Response.json({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }))
  await expect(providers.Gemini.models({ ...cloud, key: '' })).rejects.toThrow('API key')
  expect(await providers.Gemini.models(cloud)).toEqual(['gemini-example'])
  expect((await providers.Gemini.generate(cloud, 'question')).text).toBe('ok')
  const [url, init] = mock.mock.calls[1]
  expect(init?.headers).toMatchObject({ 'x-goog-api-key': cloud.key })
  expect(String(url) + String(init?.body)).not.toContain(cloud.key)
  expect(String(init?.body)).toContain('question')
  mock.mockResolvedValueOnce(new Response('', { status: 429 }))
  await expect(providers.Gemini.models(cloud)).rejects.toThrow('429')
  mock.mockRejectedValueOnce(Error('offline'))
  await expect(providers.Ollama.models(opts)).rejects.toThrow('OLLAMA_ORIGINS')
})
it('declines browser inference without WebGPU', async () => {
  vi.stubGlobal('navigator', {})
  await expect(providers.WebLLM.models(opts)).rejects.toThrow('WebGPU')
})
it('exports all formats and escapes untrusted SVG labels', async () => {
  const graph = analyze(sample).graph
  const view = project(graph, [], true, true)
  const points = Object.fromEntries(view.cards.map((c, i) => [c.id, { x: -100 + i * 250, y: -10 }]))
  const w = fresh('sample', sample, graph)
  view.cards[0].name = '<script>alert("sample")</script>'
  const svg = draw({ view, points })
  expect(svg).toContain('&lt;script&gt;')
  expect(svg).not.toContain('<script>')
  expect(svg).toContain('viewBox="-130 -40')
  expect(svg.match(/marker-end=/g)).toHaveLength(view.links.length)
  const click = vi.fn(),
    drawImage = vi.fn()
  vi.stubGlobal(
    'Image',
    class {
      width = 100
      height = 100
      async decode() {}
    },
  )
  vi.stubGlobal('document', {
    createElement: (tag: string) =>
      tag === 'canvas'
        ? { getContext: () => ({ drawImage }), toBlob: (cb: (b: Blob) => void) => cb(new Blob(['png'])) }
        : { click },
  })
  vi.useFakeTimers()
  for (const type of ['json', 'svg', 'png', 'mmd', 'md']) await download(w, { view, points }, type)
  expect(click).toHaveBeenCalledTimes(5)
  expect(drawImage).toHaveBeenCalledOnce()
  await expect(download(w, { view: { cards: [], links: [] }, points: {} }, 'svg')).rejects.toThrow(
    'filters',
  )
  vi.runAllTimers()
})
it('validates folder imports, cancellation and limits', async () => {
  const items = local([new File(['abc'], 'code.js')] as unknown as FileList)
  expect((await read(items, opts.signal, () => {})).sources[0].text).toBe('abc')
  expect(() => preview([])).toThrow('No supported')
  expect(() => archive(new Uint8Array(30000001))).toThrow('30 MB')
  await expect(read(Array(501).fill(items[0]), opts.signal, () => {})).rejects.toThrow('500')
  await expect(read(items, AbortSignal.abort(), () => {})).rejects.toThrow()
  await expect(read([{ ...items[0], size: 1 }], opts.signal, () => {})).rejects.toThrow('UTF-8')
})
it('distinguishes missing, external and recursive edges', async () => {
  const graph = analyze([
    { path: 'src/lib/a.ts', text: "import './b';import './lost';import 'react';export class Tree{}" },
    { path: 'src/lib/b.ts', text: "import './a';export type X=number" },
  ]).graph
  expect(impact(graph, graph[0].path, 50).size).toBe(1)
  expect(project(graph, [], true, true).links).toHaveLength(2)
  expect(project(graph, ['Shared libraries']).links).toHaveLength(2)
  expect(search(graph, 'Tree')[0].file.path).toBe('src/lib/a.ts')
  for (const mode of ['Radial', 'Hierarchical', 'Left to right', 'Clustered', 'Neighbourhood']) {
    const p = await layout({
      mode,
      ids: ['a', 'b'],
      w: 500,
      h: 400,
      pairs: [
        [0, 1],
        [1, 0],
      ],
      clusters: ['lib', 'lib'],
    })
    expect(p.a).not.toEqual(p.b)
  }
})
it('reports worker progress and recovers from invalid archives', async () => {
  const send = vi.fn()
  vi.stubGlobal('postMessage', send)
  vi.stubGlobal('self', {})
  await import('../src/lib/parser.worker')
  self.onmessage?.(new MessageEvent('message', { data: { sources: sample } }))
  expect(send).toHaveBeenCalledWith({ stage: 'Resolving imports' })
  expect(send.mock.lastCall![0].value.graph).toHaveLength(10)
  self.onmessage?.(new MessageEvent('message', { data: { zip: new Uint8Array([1, 2]) } }))
  expect(send.mock.lastCall![0].error).toBeTruthy()
  await import('../src/lib/layout.worker')
  await self.onmessage?.(
    new MessageEvent('message', {
      data: { ids: ['index'], clusters: ['root'], mode: 'Automatic', w: 800, h: 600, pairs: [] },
    }),
  )
  expect(Number.isFinite(send.mock.lastCall![0].index.x)).toBe(true)
})

it('reserves answer space on Qwen 3.5 without overriding explicit thinking choices', async () => {
  const mock = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => Response.json({ message: { content: 'ok' } }))
  for (const [model, thinking, expected] of [
    ['qwen3.5:4b', defaults.thinking, false],
    ['qwen3.5:4b', 'on', true],
    ['qwen3.5:4b', 'default', undefined],
    ['other', defaults.thinking, undefined],
  ] as const) {
    await providers.Ollama.generate({ ...opts, settings: { ...defaults, model, thinking } }, 'test')
    expect(JSON.parse(String(mock.mock.calls.at(-1)![1]?.body)).think).toBe(expected)
  }
  mock.mockImplementationOnce(async () =>
    Response.json({ done_reason: 'length', message: { content: '' } }),
  )
  await expect(providers.Ollama.generate(opts, 'test')).rejects.toThrow('output limit')
})
