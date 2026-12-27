import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import HelpDialog from './components/HelpDialog'
import Icon from './components/Icon'
import MarkdownEditor from './components/MarkdownEditor'
import Menu, { MenuItem } from './components/Menu'
import { useAutosave } from './hooks/useAutosave'
import { usePaneFullscreen } from './hooks/usePaneFullscreen'
import { usePreviewExport } from './hooks/usePreviewExport'
import { useSplitPane } from './hooks/useSplitPane'
import { useSyncScroll } from './hooks/useSyncScroll'
import { useTheme } from './hooks/useTheme'
import { t } from './i18n'
import MarkdownPreview from './markdown/MarkdownPreview'
import { starterMarkdown } from './starter'
import { copyText } from './utils/clipboard'
import { readTextFile } from './utils/readTextFile'
import './styles/app.css'

type MobilePane = 'write' | 'preview'
const DRAFT_KEY = 'markdown-viewer:draft'

const SAVE_LABELS = { saved: 'app.saved', saving: 'app.saving', failed: 'app.saveFailed' } as const
const COPY_LABELS = { idle: 'action.copyMarkdown', copied: 'action.copied', failed: 'action.copyFailed' } as const

function readStoredDraft(): string { try { return window.localStorage.getItem(DRAFT_KEY) ?? starterMarkdown } catch { return starterMarkdown } }
function saveDraft(draft: string): boolean { try { window.localStorage.setItem(DRAFT_KEY, draft); return true } catch { return false } }

export default function App() {
  const [markdown, setMarkdown] = useState(readStoredDraft)
  const [mobilePane, setMobilePane] = useState<MobilePane>('write')
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { theme, toggleTheme } = useTheme()
  const split = useSplitPane()
  const editorPane = usePaneFullscreen()
  const previewPane = usePaneFullscreen()
  const { isSyncScroll, setIsSyncScroll, previewContentRef, onEditorScroll } = useSyncScroll(mobilePane)
  const { isExporting, exportHtml, exportPdf } = usePreviewExport(previewContentRef, 'markdown-export')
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

  const copyMarkdown = async () => {
    setCopyStatus(await copyText(markdown) ? 'copied' : 'failed')
    window.setTimeout(() => setCopyStatus('idle'), 1800)
  }
  const openFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    try {
      const content = await readTextFile(file)
      const hasOwnDraft = markdown.trim() !== '' && markdown !== starterMarkdown
      if (hasOwnDraft && !window.confirm(t('confirm.open', { name: file.name }))) return
      setMarkdown(content)
      if (previewContentRef.current) previewContentRef.current.scrollTop = 0
    } catch (error) {
      window.alert(error instanceof Error ? error.message : t('error.readFile'))
    } finally {
      input.value = '' // Lets the same file be chosen again.
    }
  }
  const resetSample = () => {
    if (!window.confirm(t('confirm.reset'))) return
    setMarkdown(starterMarkdown)
    setMobilePane('write')
  }
  const onFullscreen = useCallback((target: HTMLElement) => target.requestFullscreen(), [])

  const saveLabel = t(SAVE_LABELS[saveStatus])
  const copyLabel = t(COPY_LABELS[copyStatus])

  return (
    <div className="app-shell">
      <header className="topbar">
        <h1 className="brand"><span className="brand-mark" aria-hidden="true">M</span><span className="brand-name">{t('app.name')}</span></h1>
        <p className={`save-status save-status--${saveStatus}`} role="status"><span className="status-dot" aria-hidden="true" />{saveLabel}</p>
        <div className="topbar-actions">
          <button className="button" type="button" aria-label={t('action.reset')} title={t('action.reset')} onClick={resetSample}><Icon name="reset" /><span>{t('action.reset')}</span></button>
          <button className="button" type="button" aria-label={t('action.open')} title={t('action.openHint')} onClick={() => fileInputRef.current?.click()}><Icon name="open" /><span>{t('action.open')}</span></button>
          <input ref={fileInputRef} type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" aria-label={t('action.fileInput')} hidden onChange={(event) => void openFile(event)} />
          <button className="button" type="button" aria-label={copyLabel} title={copyLabel} onClick={() => void copyMarkdown()}><Icon name={copyStatus === 'copied' ? 'check' : 'copy'} /><span>{copyLabel}</span></button>
          <button className="icon-button" type="button" aria-label={t(theme === 'light' ? 'action.toDark' : 'action.toLight')} title={t(theme === 'light' ? 'action.toDark' : 'action.toLight')} onClick={toggleTheme}><Icon name={theme === 'light' ? 'moon' : 'sun'} /></button>
          <button className="icon-button" type="button" aria-label={t('action.help')} title={t('action.help')} onClick={() => setIsHelpOpen(true)}><Icon name="help" /></button>
          <Menu label={t('action.export')} icon="download" className="button button--primary">
            <MenuItem icon="code" onClick={exportHtml} disabled={isExporting}>{t('action.exportHtml')}</MenuItem>
            <MenuItem icon="print" onClick={exportPdf} disabled={isExporting}>{t('action.exportPdf')}</MenuItem>
          </Menu>
        </div>
      </header>
      <nav className="mobile-tabs" aria-label={t('pane.view')}>
        <button type="button" aria-pressed={mobilePane === 'write'} onClick={() => setMobilePane('write')}>{t('pane.write')}</button>
        <button type="button" aria-pressed={mobilePane === 'preview'} onClick={() => setMobilePane('preview')}>{t('pane.preview')}</button>
      </nav>
      <main ref={split.workspaceRef} className={`workspace workspace--${mobilePane}${editorPane.isExpanded ? ' workspace--editor-expanded' : ''}${previewPane.isExpanded ? ' workspace--preview-expanded' : ''}`} style={split.style}>
        <section ref={editorPane.paneRef} className="pane editor-pane" aria-label={t('pane.editor')}>
          <div className="pane-header">
            <h2>{t('pane.markdown')}</h2>
            <label className="sync-toggle"><input type="checkbox" checked={isSyncScroll} onChange={(event) => setIsSyncScroll(event.target.checked)} />{t('pane.syncScroll')}</label>
            <button className="icon-button" type="button" aria-label={t(editorPane.isOpen ? 'pane.closeEditor' : 'pane.expandEditor')} title={t(editorPane.isOpen ? 'pane.closeEditor' : 'pane.expandEditor')} onClick={() => void editorPane.toggle()}><Icon name={editorPane.isOpen ? 'shrink' : 'expand'} /></button>
          </div>
          <MarkdownEditor value={markdown} onChange={setMarkdown} onScrollRatio={onEditorScroll} />
        </section>
        <div {...split.separatorProps} />
        <section ref={previewPane.paneRef} className="pane preview-pane" aria-label={t('pane.rendered')}>
          <div className="pane-header">
            <h2>{t('pane.preview')}</h2>
            <button className="icon-button" type="button" aria-label={t(previewPane.isOpen ? 'pane.closePreview' : 'pane.expandPreview')} title={t(previewPane.isOpen ? 'pane.closePreview' : 'pane.expandPreview')} onClick={() => void previewPane.toggle()}><Icon name={previewPane.isOpen ? 'shrink' : 'expand'} /></button>
          </div>
          <div className="preview-content" ref={previewContentRef} tabIndex={-1}>
            <MarkdownPreview markdown={markdown} theme={isExporting ? 'light' : theme} onFullscreen={onFullscreen} />
          </div>
        </section>
      </main>
      <HelpDialog isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </div>
  )
}
