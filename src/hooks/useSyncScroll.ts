import { useCallback, useEffect, useRef, useState } from 'react'

const SYNC_KEY = 'markdown-viewer:sync-scroll'

function readStored(): boolean { try { return window.localStorage.getItem(SYNC_KEY) === 'true' } catch { return false } }

/** Makes the preview follow the editor's scroll position. `view` re-aligns the panes when it changes. */
export function useSyncScroll(view: string) {
  const [isSyncScroll, setIsSyncScroll] = useState(readStored)
  const previewContentRef = useRef<HTMLDivElement>(null)
  const ratioRef = useRef(0)

  const align = useCallback(() => {
    const preview = previewContentRef.current
    if (preview) preview.scrollTop = (preview.scrollHeight - preview.clientHeight) * ratioRef.current
  }, [])
  const onEditorScroll = useCallback((ratio: number) => {
    ratioRef.current = ratio
    if (isSyncScroll) align()
  }, [isSyncScroll, align])

  useEffect(() => { try { window.localStorage.setItem(SYNC_KEY, String(isSyncScroll)) } catch { /* storage unavailable */ } }, [isSyncScroll])
  useEffect(() => { if (isSyncScroll) align() }, [isSyncScroll, view, align])

  return { isSyncScroll, setIsSyncScroll, previewContentRef, onEditorScroll }
}
