import { recordError } from './utils/errorLog'

/** Installs the service worker, then hands it the files this first visit has already loaded. */
export function registerOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    const base = import.meta.env.BASE_URL
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base })
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        const loaded = performance.getEntriesByType('resource').map(({ name }) => name)
        registration.active?.postMessage({ cache: [window.location.origin + base, ...loaded] })
      })
      .catch((error: unknown) => recordError('offline', error))
  })
}
