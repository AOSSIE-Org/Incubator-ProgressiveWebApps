// No provider credentials, URLs with repository paths, or request bodies are retained.
const blockedUntil = new Map<string, number>()
export class RateLimit extends Error {}
export function checkLimit(origin: string, service: string, status?: number) {
  const remaining = Math.ceil(((blockedUntil.get(origin) || 0) - Date.now()) / 1000)
  if (remaining > 0)
    throw new RateLimit(
      service +
        (status ? ' (' + status + ')' : '') +
        ' request limit. Please wait ' +
        remaining +
        ' seconds before trying again.' +
        (service === 'Gemini'
          ? ' Check your project quota in Google AI Studio.'
          : service === 'GitHub'
            ? ' You can still import a ZIP.'
            : ''),
    )
  blockedUntil.delete(origin)
}
export function observeLimit(response: Response, origin: string, service: string) {
  const h = response.headers
  const exhausted = service === 'GitHub' && h.get('x-ratelimit-remaining') === '0'
  const retry = h.get('retry-after')?.trim()
  if (response.status !== 429 && !exhausted && !(retry && [403, 503].includes(response.status))) return
  const now = Date.now()
  const retryTime = retry && /^\d+$/.test(retry) ? now + 1000 * Number(retry) : Date.parse(retry || '')
  const reset = exhausted ? 1000 * Number(h.get('x-ratelimit-reset')) : 0
  const future = [retryTime, reset, blockedUntil.get(origin) || 0].filter(
    (t) => Number.isFinite(t) && t > now,
  )
  blockedUntil.set(origin, future.length ? Math.max(...future) : now + 60000)
  if (!response.ok) checkLimit(origin, service, response.status)
}
