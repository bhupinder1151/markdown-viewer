import '@fontsource-variable/dm-sans/index.css'
import '@fontsource-variable/newsreader/index.css'
import '@fontsource/dm-mono/400.css'
import '@fontsource/dm-mono/500.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import CrashScreen from './components/CrashScreen'
import ErrorBoundary from './components/ErrorBoundary'
import { applyLanguage } from './i18n'
import { registerOffline } from './registerOffline'
import { watchForErrors } from './utils/errorLog'

watchForErrors()
applyLanguage(document.documentElement)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary fallback={<CrashScreen />}>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

registerOffline()
