import { RateLimit } from './limits'
import { unzipSync } from 'fflate'
export const limits = { files: 500, bytes: 256000, total: 12_000_000, zip: 30_000_000, entries: 15000 }
export type Source = { path: string; text: string }
export type Candidate = {
  path: string
  size: number
  read: (signal: AbortSignal) => Promise<Uint8Array>
}
export const exclusions =
  'Only HTML, CSS, JS, TS, JSX, TSX, JSON, Markdown and Svelte (path only) up to 256 KB. Skips dot paths, dependencies, output folders, lock files, minified bundles and common secret filenames. Review for embedded secrets before import.'
export function safe(path: string, size: number) {
  return (
    size >= 0 &&
    size <= limits.bytes &&
    path.length <= 400 &&
    !/[\\:\x00-\x1f]/.test(path) &&
    !path
      .split('/')
      .some(
        (x) =>
          !x ||
          x.startsWith('.') ||
          /^(node_modules|coverage|dist|target|build|vendor|__pycache__)$/i.test(x),
      ) &&
    !/(credentials?|secrets?|private[-_]?key|service[-_]?account|\.min\.|package-lock|generated\.)/i.test(
      path,
    ) &&
    /\.(?:[mc]?[jt]sx?|json|md|svelte|html?|css)$/i.test(path)
  )
}
export function local(files: FileList) {
  return Array.from(files, (f) => ({
    path: f.webkitRelativePath || f.name,
    size: f.size,
    read: async () => new Uint8Array(await f.arrayBuffer()),
  }))
}
export function archive(data: Uint8Array) {
  if (data.length > limits.zip) throw Error('ZIP exceeds 30 MB')
  let count = 0,
    total = 0
  const files = unzipSync(data, {
    filter: (f) => {
      if (++count > limits.entries) throw Error('Too many archive entries')
      if (!safe(f.name, f.originalSize)) return false
      if ((total += f.originalSize) > limits.total)
        throw Error('Archive exceeds 12 MB of eligible source')
      return true
    },
  })
  return files
}
export function candidates(data: Record<string, Uint8Array>) {
  return Object.entries(data).map(([path, b]) => ({ path, size: b.length, read: async () => b }))
}
export function preview(items: Candidate[]) {
  let list = items.filter((x) => safe(x.path, x.size))
  const root = list[0]?.path.split('/')[0] + '/'
  if (
    !['src/', 'css/', 'js/', 'pages/', 'lib/', 'components/', 'routes/'].includes(root) &&
    !(root === 'app/' && list.some((x) => /(^|\/)(page|route|layout)\.[jt]sx?$/.test(x.path))) &&
    list.every((x) => x.path.startsWith(root))
  )
    list = list.map((x) => ({ ...x, path: x.path.slice(root.length) }))
  if (!list.length) throw Error('No supported source found. ' + exclusions)
  return list.sort((a, b) => a.path.localeCompare(b.path))
}
export async function read(items: Candidate[], signal: AbortSignal, progress: (n: number) => void) {
  if (items.length > limits.files || items.reduce((a, b) => a + b.size, 0) > limits.total)
    throw Error('Select up to 500 files and 12 MB')
  const result: Source[] = [],
    errors: string[] = []
  let index = 0,
    done = 0
  async function next() {
    while (index < items.length) {
      signal.throwIfAborted()
      const { path, size, read } = items[index++]
      try {
        const b = await read(signal)
        if (b.length !== size || !safe(path, b.length) || b.includes(0))
          throw Error('Binary or size mismatch')
        result.push({ path, text: new TextDecoder('utf-8', { fatal: true }).decode(b) })
      } catch (e) {
        if (e instanceof RateLimit) {
          index = items.length
          throw e
        }
        errors.push(path)
      }
      progress(++done)
    }
  }
  await Promise.all(Array.from({ length: 4 }, next))
  signal.throwIfAborted()
  if (!result.length)
    throw Error('No readable UTF-8 files. Check network or try a smaller local import.')
  return { sources: result.sort((a, b) => a.path.localeCompare(b.path)), errors }
}
