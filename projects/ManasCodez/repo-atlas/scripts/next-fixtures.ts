import assert from 'node:assert/strict'
import { discover } from '../src/lib/github'
import { preview, read } from '../src/lib/import'
import { analyze } from '../src/lib/analyze'
import { overview } from '../src/lib/frameworks'

for (const [repo, revision, endpoint] of [
  ['vercel/commerce', 'f7521d57d29f0eb3d23c1399cf9bb299d61fcd21', '/api/revalidate'],
  [
    'vercel/nextjs-postgres-auth-starter',
    'fde8ecf1da9337223081f70cf88b420060039d6e',
    '/api/auth/[...nextauth]',
  ],
]) {
  const signal = AbortSignal.timeout(90000)
  const r = await discover('https://github.com/' + repo, revision, signal)
  assert.equal(r.commit, revision)
  const result = await read(preview(r.items), signal, () => {})
  assert.deepEqual(result.errors, [])
  const { graph } = analyze(result.sources)
  assert.deepEqual(
    graph.filter((f) => f.warning).map((f) => f.path),
    [],
  )
  const facts = overview(graph)
  assert.deepEqual(
    facts.unresolved.map((e) => [e.path, e.spec]),
    [],
  )
  assert.equal(facts.resolved.length, repo === 'vercel/commerce' ? 128 : 16)
  assert(facts.frameworks.includes('App Router'))
  assert(facts.entries.filter((f) => f.entry === 'Page').length >= 3)
  assert(facts.endpoints.some((f) => f.route === endpoint))
  assert(facts.resolved.some((e) => e.kind === 'convention'))
  console.log(
    repo,
    graph.length,
    'files',
    facts.entries.length,
    'entries',
    facts.resolved.length,
    'resolved',
    facts.unresolved.length,
    'unresolved',
    endpoint,
  )
}
