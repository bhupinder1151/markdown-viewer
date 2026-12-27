import { useCallback, useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'
const THEME_KEY = 'markdown-viewer:theme'

function storedTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(THEME_KEY)
    return value === 'dark' || value === 'light' ? value : null
  } catch { return null }
}

const systemQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)')

/** Follows the system theme until the reader picks one. public/theme.js applies it before first paint. */
export function useTheme() {
  const [chosen, setChosen] = useState(storedTheme)
  const [system, setSystem] = useState<Theme>(() => (systemQuery()?.matches ? 'dark' : 'light'))
  const theme = chosen ?? system

  useEffect(() => {
    const query = systemQuery()
    if (!query) return
    const onChange = (event: MediaQueryListEvent) => setSystem(event.matches ? 'dark' : 'light')
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])

  const toggleTheme = useCallback(() => {
    const next = theme === 'light' ? 'dark' : 'light'
    setChosen(next)
    try { window.localStorage.setItem(THEME_KEY, next) } catch { /* storage unavailable */ }
  }, [theme])

  return { theme, toggleTheme }
}
