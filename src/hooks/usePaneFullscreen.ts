import { useCallback, useEffect, useRef, useState } from 'react'

/** Browser fullscreen for a pane, falling back to filling the window where fullscreen is denied. */
export function usePaneFullscreen() {
  const paneRef = useRef<HTMLElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)

  const restoreFocus = () => window.setTimeout(() => triggerRef.current?.focus(), 0)

  useEffect(() => {
    let wasActive = false
    const onChange = () => {
      const active = paneRef.current !== null && document.fullscreenElement === paneRef.current
      setIsFullscreen(active)
      if (wasActive && !active) restoreFocus()
      wasActive = active
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  useEffect(() => {
    if (!isExpanded) return
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') { setIsExpanded(false); restoreFocus() } }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isExpanded])

  const toggle = useCallback(async () => {
    if (paneRef.current && document.fullscreenElement === paneRef.current) { await document.exitFullscreen(); return }
    if (isExpanded) { setIsExpanded(false); restoreFocus(); return }
    triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    try {
      if (!paneRef.current?.requestFullscreen) throw new Error('Fullscreen is not supported')
      await paneRef.current.requestFullscreen()
    } catch { setIsExpanded(true) }
  }, [isExpanded])

  return { paneRef, isOpen: isFullscreen || isExpanded, isExpanded, toggle }
}
