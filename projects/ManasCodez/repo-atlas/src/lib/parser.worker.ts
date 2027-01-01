import { archive } from './import'
import { analyze } from './analyze'
self.onmessage = ({ data }) => {
  try {
    postMessage({
      value: data.zip ? archive(data.zip) : analyze(data.sources, (stage) => postMessage({ stage })),
    })
  } catch (e) {
    postMessage({ error: String(e) })
  }
}
