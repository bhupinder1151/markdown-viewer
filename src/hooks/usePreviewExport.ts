import { useCallback, useEffect, useState, type RefObject } from 'react'
import { t } from '../i18n'
import { downloadFile } from '../utils/download'
import { diagramFontStyles, standaloneHtml } from '../utils/exportHtml'

/** Resolves once the preview shows the latest text and diagrams, or after a few seconds if it never does. */
async function waitForPreview(root: HTMLElement) {
  const deadline = Date.now() + 8000
  const pending = () => !root.querySelector('[data-ready="true"]') || root.querySelector('[data-pending]') !== null
  do { await new Promise((resolve) => window.setTimeout(resolve, 50)) } while (pending() && Date.now() < deadline)
}

/** Exports draw the preview in the light theme, so files and paper look the same in either theme. */
export function usePreviewExport(previewRef: RefObject<HTMLElement | null>, title: string) {
  const [job, setJob] = useState<'html' | 'pdf' | null>(null)
  const exportHtml = useCallback(() => setJob('html'), [])
  const exportPdf = useCallback(() => setJob('pdf'), [])

  useEffect(() => {
    if (!job) return
    let cancelled = false
    const finish = () => setJob(null)
    if (job === 'pdf') window.addEventListener('afterprint', finish)
    void (async () => {
      const preview = previewRef.current
      if (preview) await waitForPreview(preview)
      if (cancelled || !preview) return
      if (job === 'html') {
        const fontStyles = await diagramFontStyles(preview)
        if (cancelled) return
        downloadFile(`${title}.html`, standaloneHtml(preview, title, fontStyles), 'text/html')
        finish()
        return
      }
      preview.querySelectorAll('img').forEach((image) => { image.loading = 'eager' })
      try { window.print() } catch { window.alert(t('error.print')); finish() }
    })()
    return () => { cancelled = true; window.removeEventListener('afterprint', finish) }
  }, [job, previewRef, title])

  return { isExporting: job !== null, exportHtml, exportPdf }
}
