import { useCallback, useEffect, useRef, useState } from 'react'

export type SaveStatus = 'saved' | 'saving' | 'failed'
const SAVE_DELAY_MS = 300

/** Saves shortly after the last change, and straight away when the page is hidden or closed. */
export function useAutosave(value: string, save: (value: string) => boolean) {
  const [status, setStatus] = useState<SaveStatus>('saved')
  const pending = useRef<string | null>(null)
  const saveRef = useRef(save)
  saveRef.current = save
  const previous = useRef(value)

  const flush = useCallback(() => {
    if (pending.current === null) return
    const ok = saveRef.current(pending.current)
    pending.current = null
    setStatus(ok ? 'saved' : 'failed')
  }, [])

  /** Records a value that is already in storage, so it is not written back. */
  const markSaved = useCallback((saved: string) => { pending.current = null; previous.current = saved; setStatus('saved') }, [])

  useEffect(() => {
    if (previous.current === value) return
    previous.current = value
    pending.current = value
    setStatus('saving')
    const timer = window.setTimeout(flush, SAVE_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [value, flush])

  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') flush() }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flush)
    return () => { flush(); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', flush) }
  }, [flush])

  return { status, flush, markSaved }
}
