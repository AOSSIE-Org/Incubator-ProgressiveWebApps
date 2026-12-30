import { discover } from '../src/lib/github'
import { preview, read } from '../src/lib/import'
import { analyze } from '../src/lib/analyze'
const signal = AbortSignal.timeout(30000)
const r = await discover('https://github.com/jonschlinkert/is-number', '', signal)
const result = await read(preview(r.items), signal, () => {})
console.log(
  r.commit,
  result.errors,
  analyze(result.sources).graph.map((f) => [f.path, f.warning]),
)
