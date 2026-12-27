import { layout } from './layout'
self.onmessage = async ({ data }) => {
  try {
    postMessage(await layout(data))
  } catch {
    postMessage(await layout({ ...data, mode: 'Clustered' }))
  }
}
