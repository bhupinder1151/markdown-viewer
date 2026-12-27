import { renderMarkdown } from './pipeline'

self.onmessage = (event: MessageEvent<string>) => {
  try {
    self.postMessage({ result: renderMarkdown(event.data) })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) })
  }
}
