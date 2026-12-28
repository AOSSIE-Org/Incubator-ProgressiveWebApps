import { checkLimit, observeLimit, RateLimit } from './limits'
import type { Candidate } from './import'
export function githubURL(input: string) {
  const m = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)(?:\/tree\/([^?#]+?))?\/?$/.exec(input.trim())
  if (!m || m[1].split('/').some((x) => x.startsWith('.')))
    throw Error('Use https://github.com/owner/repository or a branch tree URL.')
  return { repo: m[1].replace(/\.git$/, ''), ref: decodeURIComponent(m[2] || '') }
}
export async function discover(input: string, branch: string, signal: AbortSignal) {
  const { repo, ref } = githubURL(input)
  async function get(path: string, active = signal) {
    checkLimit('api.github.com', 'GitHub')
    const r = await fetch('https://api.github.com/repos/' + repo + path, {
      signal: active,
      credentials: 'omit',
    })
    observeLimit(r, 'api.github.com', 'GitHub')
    if (!r.ok)
      throw Error(
        [403, 429].includes(r.status)
          ? 'GitHub request limit or access restriction. Try ZIP.'
          : r.status === 404
            ? 'Repository or branch not found. For a tree URL, enter the branch separately.'
            : r.status === 409
              ? 'Empty repository'
              : 'GitHub returned ' + r.status,
      )
    return r.json()
  }
  const meta = await get('')
  branch = branch.trim() || ref || meta.default_branch
  const revision = await get('/commits/' + encodeURIComponent(branch))
  const commit: string = revision.sha
  const tree = await get('/git/trees/' + revision.commit.tree.sha + '?recursive=1')
  const items: Candidate[] = tree.tree
    .filter((f: { type: string; mode: string }) => f.type === 'blob' && f.mode !== '120000')
    .map(({ path, size, sha }: { path: string; size: number; sha: string }) => ({
      path,
      size,
      read: async (signal: AbortSignal) => {
        try {
          checkLimit('raw.githubusercontent.com', 'GitHub')
          const response = await fetch(
            'https://raw.githubusercontent.com/' +
              repo +
              '/' +
              commit +
              '/' +
              path.split('/').map(encodeURIComponent).join('/'),
            { signal, credentials: 'omit' },
          )
          observeLimit(response, 'raw.githubusercontent.com', 'GitHub')
          if (!response.ok) throw Error('File unavailable')
          const bytes = new Uint8Array(await response.arrayBuffer())
          if (bytes.length === size) return bytes
        } catch (e) {
          if (e instanceof RateLimit) throw e
          signal.throwIfAborted()
        }
        // Some networks block raw content. Retry selected blobs through the REST API.
        if (!/^[0-9a-f]{40}$/.test(sha)) throw Error('Missing blob identifier')
        const blob = await get('/git/blobs/' + sha, signal)
        if (blob.encoding !== 'base64') throw Error('Unsupported content')
        return Uint8Array.from(atob(blob.content), (c) => c.charCodeAt(0))
      },
    }))
  return { repo, branch, commit, items, truncated: !!tree.truncated }
}
