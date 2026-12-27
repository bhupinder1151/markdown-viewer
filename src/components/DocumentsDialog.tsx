import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { DocumentInfo } from '../documents/store'
import { formatDate, t } from '../i18n'
import Dialog from './Dialog'
import Icon from './Icon'

interface DocumentsDialogProps {
  isOpen: boolean
  onClose: () => void
  documents: DocumentInfo[]
  currentId: string
  onOpen: (id: string) => void
  onCreate: (kind: 'blank' | 'sample') => void
  onRename: (id: string, title: string) => void
  onDelete: (id: string) => void
  onBackup: () => void
  /** Shown inside the dialog, because everything outside an open dialog cannot be clicked. */
  notice: ReactNode
}

export default function DocumentsDialog({ isOpen, onClose, documents, currentId, onOpen, onCreate, onRename, onDelete, onBackup, notice }: DocumentsDialogProps) {
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const finishRename = (event: FormEvent<HTMLFormElement>, id: string) => {
    event.preventDefault()
    onRename(id, String(new FormData(event.currentTarget).get('title') ?? ''))
    setRenamingId(null)
    focusRow(id)
  }
  const focusRow = (id: string) => window.setTimeout(() => listRef.current?.querySelector<HTMLElement>(`[data-id="${id}"] .document-open`)?.focus(), 0)
  const remove = (id: string, position: number) => {
    onDelete(id)
    // The pressed button is gone, so move focus to the row that took its place.
    window.setTimeout(() => {
      const rows = listRef.current?.querySelectorAll<HTMLElement>('.document-open') ?? []
      rows[Math.min(position, rows.length - 1)]?.focus()
    }, 0)
  }

  return (
    <Dialog title={t('documents.title')} isOpen={isOpen} onClose={() => { setRenamingId(null); onClose() }}>
      <div className="documents-actions">
        <button className="button button--primary" type="button" onClick={() => onCreate('blank')}><Icon name="plus" />{t('documents.new')}</button>
        <button className="button button--outline" type="button" onClick={() => onCreate('sample')}>{t('documents.newSample')}</button>
      </div>
      <ul className="documents-list" ref={listRef}>
        {documents.map(({ id, title, updatedAt }, position) => {
          const name = title || t('documents.untitled')
          return (
            <li key={id} data-id={id} className={id === currentId ? 'is-current' : undefined}>
              {renamingId === id ? (
                <form className="document-rename" onSubmit={(event) => finishRename(event, id)}>
                  <input name="title" defaultValue={title} maxLength={80} aria-label={t('documents.name')} autoFocus dir="auto" onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setRenamingId(null); focusRow(id) } }} />
                  <button className="button button--primary" type="submit">{t('documents.save')}</button>
                </form>
              ) : (
                <>
                  <button className="document-open" type="button" aria-current={id === currentId ? 'true' : undefined} onClick={() => onOpen(id)}>
                    <span className="document-title" dir="auto">{name}</span>
                    <time dateTime={new Date(updatedAt).toISOString()}>{t('documents.edited', { date: formatDate(updatedAt) })}</time>
                  </button>
                  <button className="icon-button" type="button" aria-label={t('documents.rename', { name })} title={t('documents.renameShort')} onClick={() => setRenamingId(id)}><Icon name="pencil" /></button>
                  <button className="icon-button" type="button" aria-label={t('documents.delete', { name })} title={t('documents.deleteShort')} onClick={() => remove(id, position)}><Icon name="trash" /></button>
                </>
              )}
            </li>
          )
        })}
      </ul>
      {notice}
      <p className="documents-note">{t('documents.note')} <button className="link-button" type="button" onClick={onBackup}>{t('documents.backup')}</button></p>
    </Dialog>
  )
}
