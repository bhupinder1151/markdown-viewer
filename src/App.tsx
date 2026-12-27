import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import DocumentsDialog from './components/DocumentsDialog'
import HelpDialog from './components/HelpDialog'
import Icon from './components/Icon'
import MarkdownEditor from './components/MarkdownEditor'
import Menu, { MenuItem } from './components/Menu'
import Toast, { type ToastMessage } from './components/Toast'
import { createBackup, parseBackup } from './documents/backup'
import { useDocuments } from './documents/useDocuments'
import { useFileDrop } from './hooks/useFileDrop'
import { usePaneFullscreen } from './hooks/usePaneFullscreen'
import { usePreviewExport } from './hooks/usePreviewExport'
import { useSplitPane } from './hooks/useSplitPane'
import { useSyncScroll } from './hooks/useSyncScroll'
import { useTheme } from './hooks/useTheme'
import { formatNumber, t } from './i18n'
import MarkdownPreview from './markdown/MarkdownPreview'
import { starterMarkdown } from './starter'
import { copyText } from './utils/clipboard'
import { downloadFile } from './utils/download'
import { readTextFile } from './utils/readTextFile'
import './styles/app.css'

type MobilePane = 'write' | 'preview'

const SAVE_LABELS = { saved: 'app.saved', saving: 'app.saving', failed: 'app.saveFailed' } as const
const COPY_LABELS = { idle: 'action.copyMarkdown', copied: 'action.copied', failed: 'action.copyFailed' } as const

export default function App() {
  const { documents, current, status: saveStatus, setText, createDocument, openDocument, renameDocument, deleteDocument, restoreDocument } = useDocuments()
  const markdown = current.text
  const title = documents.find(({ id }) => id === current.id)?.title || t('documents.untitled')
  const [mobilePane, setMobilePane] = useState<MobilePane>('write')
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const [isDocumentsOpen, setIsDocumentsOpen] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { theme, toggleTheme } = useTheme()
  const split = useSplitPane()
  const editorPane = usePaneFullscreen()
  const previewPane = usePaneFullscreen()
  const { isSyncScroll, setIsSyncScroll, previewContentRef, onEditorScroll } = useSyncScroll(mobilePane)
  const { isExporting, exportHtml, exportPdf } = usePreviewExport(previewContentRef, title)

  useEffect(() => { document.title = `${title} | ${t('app.name')}` }, [title])
  // A different document starts at the top.
  useEffect(() => { if (previewContentRef.current) previewContentRef.current.scrollTop = 0 }, [current.id, previewContentRef])

  const copyMarkdown = async () => {
    setCopyStatus(await copyText(markdown) ? 'copied' : 'failed')
    window.setTimeout(() => setCopyStatus('idle'), 1800)
  }
  const create = (text: string, name = ''): boolean => {
    const ok = createDocument(text, name)
    if (!ok) window.alert(t('error.noRoom'))
    return ok
  }
  const openFiles = async (files: File[]) => {
    let opened = 0
    for (const file of files) {
      try {
        const content = await readTextFile(file)
        const documentsInFile = (file.name.endsWith('.json') && parseBackup(content)) || [{ title: file.name.replace(/\.(md|markdown|txt)$/i, ''), text: content }]
        for (const { title: name, text } of documentsInFile) {
          if (!create(text, name)) return
          opened += 1
        }
      } catch (error) {
        window.alert(error instanceof Error ? error.message : t('error.readFile'))
      }
    }
    if (opened > 1) setToast({ text: t('documents.opened', { count: formatNumber(opened) }) })
  }
  const chooseFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    await openFiles([...(input.files ?? [])])
    input.value = '' // Lets the same file be chosen again.
  }
  const isDraggingFile = useFileDrop((files) => void openFiles(files))
  const removeDocument = (id: string) => {
    const deleted = deleteDocument(id)
    if (deleted) setToast({ text: t('documents.deleted', { name: deleted.info.title || t('documents.untitled') }), action: { label: t('action.undo'), run: () => restoreDocument(deleted) } })
  }
  const hideToast = useCallback(() => setToast(null), [])
  const onFullscreen = useCallback((target: HTMLElement) => target.requestFullscreen(), [])

  const saveLabel = t(SAVE_LABELS[saveStatus])
  const copyLabel = t(COPY_LABELS[copyStatus])

  const notice = <Toast message={toast} onDone={hideToast} />

  return (
    <div className="app-shell">
      <header className="topbar">
        <h1 className="brand"><span className="brand-mark" aria-hidden="true">M</span><span className="brand-name">{t('app.name')}</span></h1>
        <button className="button document-button" type="button" aria-label={t('documents.button', { name: title })} aria-haspopup="dialog" onClick={() => setIsDocumentsOpen(true)}><Icon name="file" /><span dir="auto">{title}</span><Icon name="chevron" /></button>
        <p className={`save-status save-status--${saveStatus}`} role="status"><span className="status-dot" aria-hidden="true" /><span>{saveLabel}</span></p>
        <div className="topbar-actions">
          <button className="button" type="button" aria-label={t('action.open')} title={t('action.openHint')} onClick={() => fileInputRef.current?.click()}><Icon name="open" /><span>{t('action.open')}</span></button>
          <input ref={fileInputRef} type="file" multiple accept=".md,.markdown,.txt,.json,text/markdown,text/plain" aria-label={t('action.fileInput')} hidden onChange={(event) => void chooseFiles(event)} />
          <button className="button" type="button" aria-label={copyLabel} title={copyLabel} onClick={() => void copyMarkdown()}><Icon name={copyStatus === 'copied' ? 'check' : 'copy'} /><span>{copyLabel}</span></button>
          <button className="icon-button" type="button" aria-label={t(theme === 'light' ? 'action.toDark' : 'action.toLight')} title={t(theme === 'light' ? 'action.toDark' : 'action.toLight')} onClick={toggleTheme}><Icon name={theme === 'light' ? 'moon' : 'sun'} /></button>
          <button className="icon-button" type="button" aria-label={t('action.help')} title={t('action.help')} onClick={() => setIsHelpOpen(true)}><Icon name="help" /></button>
          <Menu label={t('action.export')} icon="download" className="button button--primary">
            <MenuItem icon="file" onClick={() => downloadFile(`${title}.md`, markdown, 'text/markdown')}>{t('action.downloadMarkdown')}</MenuItem>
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
          <MarkdownEditor documentId={current.id} value={markdown} onChange={setText} onScrollRatio={onEditorScroll} />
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
      <DocumentsDialog
        isOpen={isDocumentsOpen}
        onClose={() => setIsDocumentsOpen(false)}
        documents={documents}
        currentId={current.id}
        onOpen={(id) => { openDocument(id); setIsDocumentsOpen(false) }}
        onCreate={(kind) => { if (create(kind === 'sample' ? starterMarkdown : '')) { setIsDocumentsOpen(false); setMobilePane('write') } }}
        onRename={renameDocument}
        onDelete={removeDocument}
        onBackup={() => downloadFile('markdown-workspace-backup.json', createBackup(), 'application/json')}
        notice={notice}
      />
      {isDraggingFile && <div className="drop-hint">{t('documents.drop')}</div>}
      {!isDocumentsOpen && notice}
      <HelpDialog isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </div>
  )
}
