import { recordError } from '../utils/errorLog'
import type { RenderedMarkdown } from './pipeline'

type Reply = { result: RenderedMarkdown } | { error: string }

interface Job { markdown: string; resolve: (result: RenderedMarkdown) => void; reject: (error: Error) => void }

let worker: Worker | null | undefined
let active: Job | null = null
let queued: Job[] = []

async function renderHere(markdown: string) {
  const { renderMarkdown } = await import('./pipeline')
  return renderMarkdown(markdown)
}

function settle(run: (job: Job) => void) {
  const job = active
  active = null
  if (job) run(job)
  startNext()
}

function startNext() {
  if (active || queued.length === 0 || !worker) return
  active = queued.shift()!
  worker.postMessage(active.markdown)
}

function getWorker() {
  if (worker !== undefined) return worker
  try {
    worker = new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Reply>) => settle((job) => {
      if ('result' in data) job.resolve(data.result)
      else job.reject(new Error(data.error))
    })
    // The worker could not load or crashed: finish its jobs on this thread from now on.
    worker.onerror = (event) => {
      event.preventDefault()
      recordError('worker', event.message || 'The render worker could not start')
      const jobs = active ? [active, ...queued] : queued
      active = null
      queued = []
      worker?.terminate()
      worker = null
      jobs.forEach((job) => renderHere(job.markdown).then(job.resolve, job.reject))
    }
  } catch {
    worker = null
  }
  return worker
}

/** Renders Markdown off the main thread, or on it where workers are unavailable. */
export function requestRender(markdown: string): Promise<RenderedMarkdown> {
  if (!getWorker()) return renderHere(markdown)
  return new Promise((resolve, reject) => {
    queued.push({ markdown, resolve, reject })
    startNext()
  })
}
