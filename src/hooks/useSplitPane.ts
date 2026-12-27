import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { formatNumber, isRtl, t } from '../i18n'
import { clampEditorRatio, getEditorRatioBounds, MIN_PANE_WIDTH, SPLITTER_WIDTH } from '../utils/paneSizing'

const SPLIT_KEY = 'markdown-viewer:split-ratio'

function readStoredRatio(): number {
  try {
    const value = Number(window.localStorage.getItem(SPLIT_KEY))
    return Number.isFinite(value) && value > 0 && value < 1 ? value : 0.5
  } catch { return 0.5 }
}

/** The draggable divider between editor and preview. */
export function useSplitPane() {
  const [ratio, setRatio] = useState(readStoredRatio)
  const [isDragging, setIsDragging] = useState(false)
  const workspaceRef = useRef<HTMLElement>(null)
  // Pointer events can arrive faster than React re-renders, so handlers read this, not the state.
  const dragging = useRef(false)
  // Where on the divider it was grabbed, so it does not jump when pressed.
  const grabOffset = useRef(0)

  const getWidth = useCallback(() => {
    const measured = workspaceRef.current?.clientWidth ?? 0
    return measured > 0 ? measured : window.innerWidth
  }, [])

  useEffect(() => { try { window.localStorage.setItem(SPLIT_KEY, String(ratio)) } catch { /* storage unavailable */ } }, [ratio])

  useEffect(() => {
    const clampForViewport = () => {
      const width = getWidth()
      if (width < MIN_PANE_WIDTH * 2 + SPLITTER_WIDTH) return
      setRatio((current) => clampEditorRatio(current, width))
    }
    clampForViewport()
    window.addEventListener('resize', clampForViewport)
    return () => window.removeEventListener('resize', clampForViewport)
  }, [getWidth])

  const setFromPointer = useCallback((clientX: number) => {
    const width = getWidth()
    const rect = workspaceRef.current?.getBoundingClientRect()
    // The editor comes first in reading order, so it is on the right in right-to-left layouts.
    const distance = isRtl() ? (rect?.right ?? width) - clientX : clientX - (rect?.left ?? 0)
    setRatio(clampEditorRatio(distance / Math.max(1, width - SPLITTER_WIDTH), width))
  }, [getWidth])

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dragging.current = true
    setIsDragging(true)
    const divider = event.currentTarget.getBoundingClientRect()
    grabOffset.current = event.clientX - (isRtl() ? divider.right : divider.left)
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => { if (dragging.current) setFromPointer(event.clientX - grabOffset.current) }
  const stopDragging = () => { dragging.current = false; setIsDragging(false) }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const width = getWidth()
    const bounds = getEditorRatioBounds(width)
    const step = (24 / Math.max(1, width - SPLITTER_WIDTH)) * (isRtl() ? -1 : 1)
    const next = { ArrowLeft: ratio - step, ArrowRight: ratio + step, Home: bounds.min, End: bounds.max }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setRatio(clampEditorRatio(next, width))
  }

  const bounds = getEditorRatioBounds(getWidth())
  const percent = Math.round(ratio * 100)
  const separatorProps = {
    role: 'separator',
    tabIndex: 0,
    'aria-label': t('pane.resize'),
    'aria-orientation': 'vertical' as const,
    'aria-valuemin': Math.round(bounds.min * 100),
    'aria-valuemax': Math.round(bounds.max * 100),
    'aria-valuenow': percent,
    'aria-valuetext': t('pane.resizeValue', { percent: formatNumber(ratio, { style: 'percent', maximumFractionDigits: 0 }) }),
    className: `workspace-divider${isDragging ? ' is-dragging' : ''}`,
    onKeyDown,
    onPointerDown,
    onPointerMove,
    onPointerUp: stopDragging,
    onPointerCancel: stopDragging,
    onDoubleClick: () => setRatio(0.5),
  }
  const column = (share: number) => `minmax(${MIN_PANE_WIDTH}px, calc(${share * 100}% - ${SPLITTER_WIDTH * share}px))`
  const style: CSSProperties = { gridTemplateColumns: `${column(ratio)} ${SPLITTER_WIDTH}px ${column(1 - ratio)}` }

  return { workspaceRef, separatorProps, style }
}
