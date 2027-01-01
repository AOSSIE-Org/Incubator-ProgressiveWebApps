import { context } from './retrieval'
import type { Graph } from './analyze'
let graph: Graph = []
self.onmessage = ({ data }) => {
  try {
    if (data.graph) graph = data.graph
    const paths = new Set(data.paths)
    const request = context(
      graph,
      graph.filter((f) => paths.has(f.path)),
      data.kind,
      data.question,
      data.options,
    )
    postMessage({ id: data.id, request })
  } catch (e) {
    postMessage({ id: data.id, error: String(e) })
  }
}
