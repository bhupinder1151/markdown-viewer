import { t } from '../i18n'
import { copyText } from '../utils/clipboard'
import { errorReport, readErrorLog } from '../utils/errorLog'
import Dialog from './Dialog'

const ISSUES_URL = 'https://github.com/bhupinder1151/markdown-viewer/issues'
const modifier = /Mac|iP(hone|ad|od)/.test(navigator.userAgent) ? '⌘' : 'Ctrl'

export default function HelpDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const shortcuts = [
    [t('help.bold'), `${modifier} B`],
    [t('help.italic'), `${modifier} I`],
    [t('help.code'), `${modifier} \``],
    [t('help.link'), `${modifier} K`],
    [t('help.find'), `${modifier} F`],
    [t('help.indent'), 'Tab'],
    [t('help.leave'), t('help.leaveKeys')],
  ]

  return (
    <Dialog title={t('help.title')} isOpen={isOpen} onClose={onClose}>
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
    </Dialog>
  )
}
