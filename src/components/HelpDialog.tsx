import { useEffect, useRef } from 'react'
import { t } from '../i18n'
import { copyText } from '../utils/clipboard'
import { errorReport, readErrorLog } from '../utils/errorLog'
import Icon from './Icon'

const ISSUES_URL = 'https://github.com/bhupinder1151/markdown-viewer/issues'
const modifier = /Mac|iP(hone|ad|od)/.test(navigator.userAgent) ? '⌘' : 'Ctrl'

export default function HelpDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (isOpen && !dialog.open) dialog.showModal()
    if (!isOpen && dialog.open) dialog.close()
  }, [isOpen])

  const shortcuts = [
    [t('help.bold'), `${modifier} B`],
    [t('help.italic'), `${modifier} I`],
    [t('help.code'), `${modifier} \``],
    [t('help.indent'), 'Tab'],
    [t('help.leave'), t('help.leaveKeys')],
  ]

  return (
    // Clicking the backdrop hits the dialog element itself; its content sits in the inner div.
    <dialog ref={dialogRef} className="dialog" aria-labelledby="help-title" onClose={onClose} onClick={(event) => { if (event.target === dialogRef.current) onClose() }}>
      {isOpen && <div className="dialog-body">
        <header className="dialog-header">
          <h2 id="help-title">{t('help.title')}</h2>
          <button className="icon-button" type="button" aria-label={t('action.close')} onClick={onClose}><Icon name="close" /></button>
        </header>
        <h3>{t('help.formatting')}</h3>
        <dl className="shortcuts">{shortcuts.map(([label, keys]) => <div key={label}><dt>{label}</dt><dd><kbd>{keys}</kbd></dd></div>)}</dl>
        <h3>{t('help.support')}</h3>
        <p>{t('help.supportText')}</p>
        <h3>{t('help.privacy')}</h3>
        <p>{t('help.privacyText')}</p>
        <p className="dialog-links">
          <a href={`${import.meta.env.BASE_URL}privacy.html`}>{t('help.privacyLink')}</a>
          <a href={`${import.meta.env.BASE_URL}terms.html`}>{t('help.termsLink')}</a>
          <a href={ISSUES_URL} target="_blank" rel="noreferrer noopener">{t('help.reportLink')}</a>
          {readErrorLog().length > 0 && <button className="link-button" type="button" onClick={() => void copyText(errorReport())}>{t('help.copyErrors')}</button>}
        </p>
      </div>}
    </dialog>
  )
}
