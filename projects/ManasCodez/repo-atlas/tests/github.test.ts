import { it, expect, vi } from 'vitest'
import { discover, githubURL } from '../src/lib/github'
it('restricts hosts and understands branches', () => {
  expect(githubURL('https://github.com/a/b/tree/fix/issue')).toEqual({ repo: 'a/b', ref: 'fix/issue' })
  expect(() => githubURL('https://example.com/a/b')).toThrow()
})
it('defers file retrieval and pins revision', async () => {
  const request = vi.spyOn(globalThis, 'fetch')
  for (const x of [
    { default_branch: 'trunk' },
    { sha: 'abc', commit: { tree: { sha: 'xyz' } } },
    { truncated: true, tree: [{ type: 'blob', path: 'index.js', size: 2, sha: 'a'.repeat(40) }] },
  ])
    request.mockResolvedValueOnce(Response.json(x))
  request.mockResolvedValueOnce(new Response('ok'))
  const discovery = new AbortController(),
    signal = discovery.signal
  const r = await discover('https://github.com/a/b', '', signal)
  expect(request).toHaveBeenCalledTimes(3)
  expect(r.truncated).toBe(true)
  discovery.abort()
  const active = new AbortController().signal
  await r.items[0].read(active)
  expect(request.mock.calls[3][1]?.signal).toBe(active)
  mockFallback()
  function mockFallback() {
    request
      .mockRejectedValueOnce(new TypeError())
      .mockResolvedValueOnce(Response.json({ encoding: 'base64', content: 'b2s=' }))
  }
  expect(await r.items[0].read(active)).toEqual(new TextEncoder().encode('ok'))
  expect(request.mock.calls[3][0]).toContain('/abc/index.js')
  request.mockResolvedValueOnce(new Response('', { status: 403 }))
  await expect(discover('https://github.com/a/b', '', signal)).rejects.toThrow('limit')
  request.mockRestore()
})
