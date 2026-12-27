import { useCallback, useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent, type PointerEvent } from 'react'
import MarkdownEditor from './components/MarkdownEditor'
import MarkdownPreview from './markdown/MarkdownPreview'
import { clampEditorRatio, getEditorRatioBounds, MIN_PANE_WIDTH, SPLITTER_WIDTH } from './utils/paneSizing'
import { exportableMarkup } from './utils/exportHtml'
import { useAutosave } from './utils/useAutosave'
import './styles.css'

type Theme = 'light' | 'dark'
type MobilePane = 'write' | 'preview'
const DRAFT_KEY = 'markdown-viewer:draft'
const THEME_KEY = 'markdown-viewer:theme'
const SPLIT_KEY = 'markdown-viewer:split-ratio'
const SYNC_KEY = 'markdown-viewer:sync-scroll'
const starterMarkdown = `# Welcome to your workspace

Write Markdown on the left and see a polished preview here, instantly.

> Your draft stays in this browser. Use **Reset sample** whenever you want a fresh start.

## A few useful things

- **Bold**, _italic_, and ~~strikethrough~~
- [Links](https://www.markdownguide.org) and images
- Task lists, tables, maths, code, and diagrams

| Feature | Ready |
| :-- | :--: |
| Live preview | ✅ |
| Local draft | ✅ |
| Dark mode | ✅ |

- [x] Try editing this document
- [ ] Share something worth reading

## Code

${'```'}ts
const greeting = 'Hello, Markdown!'
console.log(greeting)
${'```'}

## Images and math

![A soft geometric landscape](${import.meta.env.BASE_URL}sample-image.svg)

Einstein's equation: $E = mc^2$

$$
\\int_0^1 x^2\\,dx = \\frac{1}{3}
$$

## Diagram

${'```'}mermaid
flowchart LR
  Write[Write Markdown] --> Preview[See it rendered]
  Preview --> Share[Copy or export]
${'```'}
`

function readStoredDraft(): string { try { return window.localStorage.getItem(DRAFT_KEY) ?? starterMarkdown } catch { return starterMarkdown } }
function readStoredTheme(): Theme { try { return window.localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light' } catch { return 'light' } }
function readStoredEditorRatio(): number { try { const value = Number(window.localStorage.getItem(SPLIT_KEY)); return Number.isFinite(value) && value > 0 && value < 1 ? value : 0.5 } catch { return 0.5 } }

function readStoredSyncScroll(): boolean { try { return window.localStorage.getItem(SYNC_KEY) === 'true' } catch { return false } }

function saveDraft(draft: string): boolean { try { window.localStorage.setItem(DRAFT_KEY, draft); return true } catch { return false } }

/** Resolves once the preview shows the latest text and diagrams, or after a few seconds if it never does. */
async function waitForPreview(root: HTMLElement) {
  const deadline = Date.now() + 8000
  const pending = () => !root.querySelector('[data-ready="true"]') || root.querySelector('[data-pending]') !== null
  do { await new Promise((resolve) => window.setTimeout(resolve, 50)) } while (pending() && Date.now() < deadline)
}

function Icon({ name }: { name: 'copy' | 'download' | 'moon' | 'sun' | 'expand' | 'reset' | 'check' | 'help' | 'open' | 'print' }) {
  const paths = {
    open: <path d="M3 19V5h6l2 3h10v11Z" />,
    print: <><path d="M7 8V3h10v5M7 17H3V8h18v9h-4" /><path d="M7 14h10v7H7Z" /></>,
    copy: <><rect x="9" y="9" width="10" height="10" rx="2" /><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0 2 2v7a2 2 0 0 0 2 2h3" /></>,
    download: <><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></>, moon: <path d="M20.7 15.4A8.2 8.2 0 0 1 8.6 3.3 8.25 8.25 0 1 0 20.7 15.4Z" />,
    sun: <><circle cx="12" cy="12" r="3.5" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></>,
    expand: <><path d="M8 3H3v5M16 3h5v5M21 16v5h-5M3 16v5h5" /><path d="m3 8 6-5M15 3l6 5M21 16l-6 5M9 21l-6-5" /></>, reset: <><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 3v6h6" /></>, check: <path d="m5 12 4.5 4.5L19 7" />, help: <><circle cx="12" cy="12" r="9" /><path d="M9.7 9a2.4 2.4 0 1 1 4 1.8c-1.1.8-1.7 1.1-1.7 2.7M12 17h.01" /></>,
  }
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

export default function App() {
  const [markdown, setMarkdown] = useState(readStoredDraft)
  const [theme, setTheme] = useState<Theme>(readStoredTheme)
  const [editorRatio, setEditorRatio] = useState(readStoredEditorRatio)
  const [mobilePane, setMobilePane] = useState<MobilePane>('write')
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied'>('idle')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isEditorFullscreen, setIsEditorFullscreen] = useState(false)
  const [isEditorExpanded, setIsEditorExpanded] = useState(false)
  const [isDraggingDivider, setIsDraggingDivider] = useState(false)
  const [isSyncScroll, setIsSyncScroll] = useState(readStoredSyncScroll)
  const [isPrinting, setIsPrinting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const scrollRatioRef = useRef(0)
  const workspaceRef = useRef<HTMLElement>(null)
  const editorPaneRef = useRef<HTMLElement>(null)
  const previewPanelRef = useRef<HTMLElement>(null)
  const previewContentRef = useRef<HTMLDivElement>(null)
  const fullscreenTriggerRef = useRef<HTMLElement | null>(null)

  const { status: saveStatus, markSaved } = useAutosave(markdown, saveDraft)
  // Follow edits made in another tab, so an old tab cannot overwrite newer text.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== DRAFT_KEY || event.newValue === null) return
      markSaved(event.newValue)
      setMarkdown(event.newValue)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [markSaved])
  useEffect(() => { try { window.localStorage.setItem(SPLIT_KEY, String(editorRatio)) } catch { /* storage unavailable */ } }, [editorRatio])
  useEffect(() => { try { window.localStorage.setItem(THEME_KEY, theme) } catch { /* storage unavailable */ } }, [theme])
  useEffect(() => { try { window.localStorage.setItem(SYNC_KEY, String(isSyncScroll)) } catch { /* storage unavailable */ } }, [isSyncScroll])
  const syncPreviewScroll = useCallback(() => {
    const preview = previewContentRef.current
    if (preview) preview.scrollTop = (preview.scrollHeight - preview.clientHeight) * scrollRatioRef.current
  }, [])
  const onEditorScroll = useCallback((ratio: number) => {
    scrollRatioRef.current = ratio
    if (isSyncScroll) syncPreviewScroll()
  }, [isSyncScroll, syncPreviewScroll])
  // Also align when sync is switched on, and when a narrow screen reveals the hidden preview.
  useEffect(() => { if (isSyncScroll) syncPreviewScroll() }, [isSyncScroll, mobilePane, syncPreviewScroll])
  const getWorkspaceWidth = useCallback(() => {
    const measured = workspaceRef.current?.clientWidth ?? 0
    return measured > 0 ? measured : window.innerWidth
  }, [])
  useEffect(() => {
    const clampForViewport = () => {
      const width = getWorkspaceWidth()
      if (width < MIN_PANE_WIDTH * 2 + SPLITTER_WIDTH) return
      setEditorRatio((current) => clampEditorRatio(current, width))
    }
    clampForViewport()
    window.addEventListener('resize', clampForViewport)
    return () => window.removeEventListener('resize', clampForViewport)
  }, [getWorkspaceWidth])
  useEffect(() => {
    const onFullscreenChange = () => {
      const active = document.fullscreenElement !== null
      setIsFullscreen(active)
      setIsEditorFullscreen(document.fullscreenElement === editorPaneRef.current)
      if (!active) window.setTimeout(() => fullscreenTriggerRef.current?.focus(), 0)
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [])
  useEffect(() => {
    if (!isEditorExpanded) return
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsEditorExpanded(false)
        window.setTimeout(() => fullscreenTriggerRef.current?.focus(), 0)
      }
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [isEditorExpanded])

  const copyMarkdown = useCallback(async () => {
    try { await navigator.clipboard.writeText(markdown) } catch {
      const area = document.createElement('textarea'); area.value = markdown; area.setAttribute('readonly', ''); area.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(area); area.select(); document.execCommand('copy'); area.remove()
    }
    setCopyStatus('copied'); window.setTimeout(() => setCopyStatus('idle'), 1800)
  }, [markdown])
  const exportHtml = useCallback(async () => {
    if (previewContentRef.current) await waitForPreview(previewContentRef.current)
    const fallback = `<pre>${markdown.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>`
    const rendered = previewContentRef.current ? exportableMarkup(previewContentRef.current) : fallback
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Markdown export</title><style>body{max-width:860px;margin:0 auto;padding:48px 24px;color:#222;font:18px/1.65 system-ui,sans-serif}pre,code{font-family:ui-monospace,monospace}pre{overflow:auto;padding:16px;background:#f5f5f3;border-radius:8px}img{max-width:100%;height:auto}table{border-collapse:collapse;display:block;overflow:auto}th,td{border:1px solid #ddd;padding:8px 12px;text-align:left}blockquote{margin-left:0;padding-left:16px;border-left:3px solid #bbb;color:#555}</style></head><body>${rendered}</body></html>`
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = 'markdown-export.html'; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }, [markdown])
  const exportPdf = useCallback(() => { setIsPrinting(true) }, [])
  // The preview switches to the light theme while printing, so wait for diagrams to redraw first.
  useEffect(() => {
    if (!isPrinting) return
    let cancelled = false
    const finish = () => setIsPrinting(false)
    window.addEventListener('afterprint', finish)
    void (async () => {
      const preview = previewContentRef.current
      if (preview) {
        await waitForPreview(preview)
        preview.querySelectorAll('img').forEach((image) => { image.loading = 'eager' })
      }
      if (cancelled) return
      try { window.print() } catch { window.alert('Unable to open the print dialog. Please try again.'); finish() }
    })()
    return () => { cancelled = true; window.removeEventListener('afterprint', finish) }
  }, [isPrinting])
  const openFile = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = '' // Lets the same file be chosen again.
    if (!file) return
    let content: string
    try { content = await file.text() } catch { window.alert('Unable to read this file. Please try again.'); return }
    const hasOwnDraft = markdown.trim() !== '' && markdown !== starterMarkdown
    if (hasOwnDraft && !window.confirm(`Replace the current draft with ${file.name}?`)) return
    setMarkdown(content)
    if (previewContentRef.current) previewContentRef.current.scrollTop = 0
  }, [markdown])
  const enterFullscreen = useCallback(async (target: HTMLElement) => { fullscreenTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; try { await target.requestFullscreen() } catch { /* rejected by browser */ } }, [])
  const togglePreviewFullscreen = useCallback(() => { if (document.fullscreenElement) void document.exitFullscreen(); else if (previewPanelRef.current) void enterFullscreen(previewPanelRef.current) }, [enterFullscreen])
  const toggleEditorFullscreen = useCallback(async () => {
    if (isEditorFullscreen && document.fullscreenElement) { await document.exitFullscreen(); return }
    if (isEditorExpanded) { setIsEditorExpanded(false); window.setTimeout(() => fullscreenTriggerRef.current?.focus(), 0); return }
    const target = editorPaneRef.current
    fullscreenTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (target?.requestFullscreen) {
      try { await target.requestFullscreen(); return } catch { /* Use the in-app expand state when browser fullscreen is denied. */ }
    }
    setIsEditorExpanded(true)
  }, [isEditorExpanded, isEditorFullscreen])
  const setRatioFromPointer = useCallback((clientX: number) => {
    const workspace = workspaceRef.current
    const rect = workspace?.getBoundingClientRect()
    const width = workspace?.clientWidth && workspace.clientWidth > 0 ? workspace.clientWidth : window.innerWidth
    const left = rect ? rect.left + (workspace?.clientLeft ?? 0) : 0
    setEditorRatio(clampEditorRatio((clientX - left) / Math.max(1, width - SPLITTER_WIDTH), width))
  }, [])
  const onDividerPointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    setIsDraggingDivider(true)
    setRatioFromPointer(event.clientX)
  }, [setRatioFromPointer])
  const onDividerPointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (isDraggingDivider) setRatioFromPointer(event.clientX)
  }, [isDraggingDivider, setRatioFromPointer])
  const onDividerPointerUp = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (isDraggingDivider) {
      setIsDraggingDivider(false)
      event.currentTarget.releasePointerCapture?.(event.pointerId)
    }
  }, [isDraggingDivider])
  const onDividerKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
    const width = getWorkspaceWidth()
    const bounds = getEditorRatioBounds(width)
    const delta = 24 / Math.max(1, width - SPLITTER_WIDTH)
    let nextRatio: number
    switch (event.key) {
      case 'ArrowLeft': nextRatio = editorRatio - delta; break
      case 'ArrowRight': nextRatio = editorRatio + delta; break
      case 'Home': nextRatio = bounds.min; break
      case 'End': nextRatio = bounds.max; break
      default: return
    }
    event.preventDefault()
    setEditorRatio(clampEditorRatio(nextRatio, width))
  }, [editorRatio, getWorkspaceWidth])
  const resetSample = useCallback(() => { if (window.confirm('Replace the current draft with the starter sample? This cannot be undone.')) { setMarkdown(starterMarkdown); setMobilePane('write') } }, [])

  return <main className={`app-shell theme-${theme}`} aria-label="Markdown workspace">
    <header className="topbar">
      <div className="brand"><span className="brand-mark" aria-hidden="true">M</span><div><strong>Markdown</strong><span>workspace</span></div></div>
      <div className={`document-name${saveStatus === 'failed' ? ' document-name--failed' : ''}`} role="status"><span className="status-dot" aria-hidden="true" />Untitled document<span className="saved-label">{saveStatus === 'failed' ? 'Not saved: browser storage is full or blocked' : saveStatus === 'saving' ? 'Saving…' : 'Saved in this browser'}</span></div>
      <div className="topbar-actions">
        <button className="button button-quiet" type="button" aria-label="Reset sample" onClick={resetSample} title="Reset to starter sample"><Icon name="reset" /><span>Reset sample</span></button>
        <button className="button button-quiet" type="button" onClick={() => setTheme(value => value === 'light' ? 'dark' : 'light')} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`} title="Toggle color theme"><Icon name={theme === 'light' ? 'moon' : 'sun'} /></button>
        <details className="help-menu"><summary className="button button-quiet" aria-label="Markdown shortcuts and help" title="Shortcuts and Markdown support"><Icon name="help" /></summary><div className="help-popover"><strong>Quick formatting</strong><p><kbd>⌘/Ctrl B</kbd> bold · <kbd>⌘/Ctrl I</kbd> italic · <kbd>⌘/Ctrl `</kbd> inline code</p><hr /><strong>Markdown support</strong><p>CommonMark, GFM tables and task lists, Mermaid diagrams, fenced code, and KaTeX math.</p></div></details>
        <button className="button button-quiet" type="button" aria-label="Open" onClick={() => fileInputRef.current?.click()} title="Open a Markdown file"><Icon name="open" /><span>Open</span></button>
        <input ref={fileInputRef} type="file" accept=".md,.markdown,text/markdown" aria-label="Markdown file" hidden onChange={(event) => void openFile(event)} />
        <button className="button button-quiet action-copy" type="button" aria-label={copyStatus === 'copied' ? 'Copied' : 'Copy Markdown'} onClick={() => void copyMarkdown()}><Icon name={copyStatus === 'copied' ? 'check' : 'copy'} /><span>{copyStatus === 'copied' ? 'Copied' : 'Copy Markdown'}</span></button>
        <button className="button button-primary" type="button" aria-label="Export HTML" onClick={() => void exportHtml()}><Icon name="download" /><span>Export HTML</span></button>
        <button className="button button-quiet" type="button" aria-label="Export PDF" onClick={exportPdf} disabled={isPrinting} title="Print or save as PDF"><Icon name="print" /><span>Export PDF</span></button>
      </div>
    </header>
    <nav className="mobile-tabs" aria-label="Workspace view"><button type="button" className={mobilePane === 'write' ? 'active' : ''} aria-pressed={mobilePane === 'write'} onClick={() => setMobilePane('write')}>Write</button><button type="button" className={mobilePane === 'preview' ? 'active' : ''} aria-pressed={mobilePane === 'preview'} onClick={() => setMobilePane('preview')}>Preview</button></nav>
    <section ref={workspaceRef} className={`workspace mobile-${mobilePane}${isEditorExpanded ? ' workspace--editor-expanded' : ''}`} style={{ gridTemplateColumns: `minmax(${MIN_PANE_WIDTH}px, calc(${editorRatio * 100}% - ${SPLITTER_WIDTH * editorRatio}px)) ${SPLITTER_WIDTH}px minmax(${MIN_PANE_WIDTH}px, calc(${(1 - editorRatio) * 100}% - ${SPLITTER_WIDTH * (1 - editorRatio)}px))` }}>
      <section ref={editorPaneRef} className="pane editor-pane" aria-label="Markdown editor"><div className="pane-header"><span>Markdown</span><div className="pane-actions"><label className="sync-toggle"><input type="checkbox" checked={isSyncScroll} onChange={(event) => setIsSyncScroll(event.target.checked)} />Sync scroll</label><span className="pane-hint">Live draft</span><button className="icon-button" type="button" onClick={() => void toggleEditorFullscreen()} aria-label={isEditorFullscreen || isEditorExpanded ? 'Close editor fullscreen' : 'Expand editor'} title={isEditorFullscreen || isEditorExpanded ? 'Close expanded editor' : 'Expand editor'}><Icon name="expand" /></button></div></div><MarkdownEditor value={markdown} onChange={setMarkdown} theme={theme} onScrollRatio={onEditorScroll} /></section>
      <div className={`workspace-divider${isDraggingDivider ? ' is-dragging' : ''}`} role="separator" aria-label="Resize editor and preview" aria-orientation="vertical" aria-valuemin={Math.round(getEditorRatioBounds(getWorkspaceWidth()).min * 100)} aria-valuemax={Math.round(getEditorRatioBounds(getWorkspaceWidth()).max * 100)} aria-valuenow={Math.round(editorRatio * 100)} aria-valuetext={`${Math.round(editorRatio * 100)} percent of workspace for editor`} tabIndex={0} onKeyDown={onDividerKeyDown} onDoubleClick={() => setEditorRatio(0.5)} onPointerDown={onDividerPointerDown} onPointerMove={onDividerPointerMove} onPointerUp={onDividerPointerUp} onPointerCancel={() => setIsDraggingDivider(false)} />
      <section className="pane preview-pane" aria-label="Rendered preview" ref={previewPanelRef}><div className="pane-header preview-header"><span>Preview</span><div className="preview-tools"><span className="pane-hint">{isFullscreen ? 'Press Escape to exit' : 'Live rendering'}</span><button className="icon-button" type="button" onClick={togglePreviewFullscreen} aria-label={isFullscreen ? 'Exit preview fullscreen' : 'Open preview fullscreen'} title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen preview'}><Icon name="expand" /></button></div></div><div className="preview-content" ref={previewContentRef}><MarkdownPreview markdown={markdown} theme={isPrinting ? 'light' : theme} onFullscreen={enterFullscreen} /></div></section>
    </section>
  </main>
}
