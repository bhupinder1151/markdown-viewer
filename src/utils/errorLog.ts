const LOG_KEY = 'markdown-viewer:errors'
const MAX_ENTRIES = 20

export interface ErrorEntry { time: string; source: string; message: string; stack?: string }

export function readErrorLog(): ErrorEntry[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(LOG_KEY) ?? '[]')
    return Array.isArray(value) ? value as ErrorEntry[] : []
  } catch { return [] }
}

/** Notes an error on this device only. Nothing is sent anywhere; people choose whether to share it. */
export function recordError(source: string, error: unknown) {
  const { message, stack } = error instanceof Error ? error : { message: String(error), stack: undefined }
  const entry: ErrorEntry = { time: new Date().toISOString(), source, message: message.slice(0, 300), stack: stack?.split('\n').slice(0, 6).join('\n') }
  try { window.localStorage.setItem(LOG_KEY, JSON.stringify([...readErrorLog(), entry].slice(-MAX_ENTRIES))) } catch { /* storage unavailable */ }
}

export function clearErrorLog() {
  try { window.localStorage.removeItem(LOG_KEY) } catch { /* storage unavailable */ }
}

export function watchForErrors() {
  window.addEventListener('error', (event) => recordError('window', event.error ?? event.message))
  window.addEventListener('unhandledrejection', (event) => recordError('promise', event.reason))
}

export function errorReport(): string {
  return JSON.stringify({ app: 'markdown-viewer', browser: navigator.userAgent, language: navigator.language, errors: readErrorLog() }, null, 2)
}
