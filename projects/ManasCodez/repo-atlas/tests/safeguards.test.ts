import { checkLimit, observeLimit } from '../src/lib/limits'
import { it, expect, vi, afterEach } from 'vitest'
import { providers, defaults } from '../src/lib/providers'
import { discover } from '../src/lib/github'
import { read } from '../src/lib/import'
const cloud = {
  settings: { ...defaults, provider: 'Gemini' as const, model: 'demo' },
  key: 'example',
  progress: () => {},
  signal: new AbortController().signal,
}
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})
it('honours prompt blocks and discards blocked candidates even when text is present', async () => {
  const mock = vi.spyOn(globalThis, 'fetch')
  for (const body of [
    { promptFeedback: { blockReason: 'SAFETY' } },
    { candidates: [{ finishReason: 'SAFETY', content: { parts: [{ text: 'withheld' }] } }] },
    { candidates: [{ safetyRatings: [{ blocked: true }] }] },
  ]) {
    mock.mockResolvedValueOnce(Response.json(body))
    await expect(providers.Gemini.generate(cloud, 'test')).rejects.toThrow('blocked')
  }
  expect(JSON.parse(String(mock.mock.calls[0][1]?.body)).safetySettings).toHaveLength(4)
})
it('blocks immediate retries and releases after Retry-After, including HTTP dates', async () => {
  vi.useFakeTimers()
  const mock = vi.spyOn(globalThis, 'fetch')
  for (const format of ['seconds', 'date']) {
    const header = format === 'seconds' ? '12' : new Date(Date.now() + 25000).toUTCString()
    mock.mockResolvedValueOnce(new Response('', { status: 429, headers: { 'Retry-After': header } }))
    await expect(providers.Gemini.models(cloud)).rejects.toThrow('429')
    const n = mock.mock.calls.length
    await expect(providers.Gemini.models(cloud)).rejects.toThrow('wait')
    expect(mock).toHaveBeenCalledTimes(n)
    vi.advanceTimersByTime(30000)
  }
  mock.mockResolvedValueOnce(Response.json({ models: [] }))
  await expect(providers.Gemini.models(cloud)).resolves.toEqual([])
})
it('keeps a GitHub limit distinct from ordinary file read failures', async () => {
  vi.useFakeTimers()
  const mock = vi.spyOn(globalThis, 'fetch')
  for (const body of [
    { default_branch: 'main' },
    { sha: 'abc', commit: { tree: { sha: 'def' } } },
    { tree: [{ type: 'blob', path: 'main.js', size: 1, sha: 'a'.repeat(40) }] },
  ])
    mock.mockResolvedValueOnce(Response.json(body))
  const tree = await discover('https://github.com/org/project', '', cloud.signal)
  mock.mockResolvedValueOnce(new Response('', { status: 429 }))
  await expect(read(tree.items, cloud.signal, () => {})).rejects.toThrow('GitHub')
  expect(mock).toHaveBeenCalledTimes(4)
})
it('allows the last successful GitHub response and waits for the reported reset', () => {
  vi.useFakeTimers()
  const reset = Math.ceil(Date.now() / 1000) + 90
  observeLimit(
    new Response('', { headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(reset) } }),
    'fixture-api',
    'GitHub',
  )
  vi.advanceTimersByTime(61000)
  expect(() => checkLimit('fixture-api', 'GitHub')).toThrow('ZIP')
  vi.advanceTimersByTime(30000)
  expect(() => checkLimit('fixture-api', 'GitHub')).not.toThrow()
})
it('waits a minute on a headerless Ollama 429 and allows another origin', async () => {
  vi.useFakeTimers()
  const mock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('', { status: 429 }))
  const local = { ...cloud, settings: defaults }
  await expect(providers.Ollama.models(local)).rejects.toThrow('60 seconds')
  vi.advanceTimersByTime(59000)
  await expect(providers.Ollama.models(local)).rejects.toThrow('wait')
  expect(mock).toHaveBeenCalledTimes(1)
  mock.mockImplementation(async () => Response.json({ models: [] }))
  await expect(
    providers.Ollama.models({ ...local, settings: { ...defaults, endpoint: 'http://localhost:11435' } }),
  ).resolves.toEqual([])
  vi.advanceTimersByTime(1000)
  await expect(providers.Ollama.models(local)).resolves.toEqual([])
})
