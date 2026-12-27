import { useEffect, useId, useRef, type ReactNode } from 'react'
import { t } from '../i18n'
import Icon from './Icon'

interface DialogProps { title: string; isOpen: boolean; onClose: () => void; children: ReactNode }

export default function Dialog({ title, isOpen, onClose, children }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (isOpen && !dialog.open) dialog.showModal()
    if (!isOpen && dialog.open) dialog.close()
  }, [isOpen])

  return (
    // Clicking the backdrop hits the dialog element itself; its content sits in the inner div.
    <dialog ref={dialogRef} className="dialog" aria-labelledby={titleId} onClose={onClose} onClick={(event) => { if (event.target === dialogRef.current) onClose() }}>
      {isOpen && <div className="dialog-body">
        <header className="dialog-header">
          <h2 id={titleId}>{title}</h2>
          <button className="icon-button" type="button" aria-label={t('action.close')} onClick={onClose}><Icon name="close" /></button>
        </header>
        {children}
      </div>}
    </dialog>
  )
}
