import { startTransition, useCallback, useEffect, useRef, useState } from 'react'
import type { OutlineItem } from './pipeline'
import { reconcileBlocks, type Block } from './reconcileBlocks'
import { requestRender } from './renderClient'

const DEBOUNCE_MS = 120

interface Rendered { source: string | null; blocks: Block[]; outline: OutlineItem[]; words: number; failed: boolean }

/** Keeps a rendered version of `markdown`, never running more than one render at a time. */
export function useRenderedMarkdown(markdown: string) {
  const [rendered, setRendered] = useState<Rendered>({ source: null, blocks: [], outline: [], words: 0, failed: false })
  const latest = useRef(markdown)
  const busy = useRef(false)
  const mounted = useRef(true)
  latest.current = markdown

  const renderLatest = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    let source: string | null = null
    while (mounted.current && source !== latest.current) {
      source = latest.current
      const current = source
      try {
        const { blocks, outline, words } = await requestRender(current)
        // A transition lets React yield to typing while it draws a long document.
        if (mounted.current) startTransition(() => setRendered((previous) => ({ source: current, blocks: reconcileBlocks(previous.blocks, blocks), outline, words, failed: false })))
      } catch (error) {
        console.error('Markdown could not be rendered', error)
        if (mounted.current) setRendered((previous) => ({ ...previous, source: current, failed: true }))
      }
    }
    busy.current = false
  }, [])

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  const isFirst = useRef(true)
  useEffect(() => {
    const timer = window.setTimeout(() => void renderLatest(), isFirst.current ? 0 : DEBOUNCE_MS)
    isFirst.current = false
    return () => window.clearTimeout(timer)
  }, [markdown, renderLatest])

  return { ...rendered, isCurrent: rendered.source === markdown }
}
