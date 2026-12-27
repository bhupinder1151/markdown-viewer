/** Makes a title safe to use as a file name on Windows, macOS and Linux. */
export function safeFileName(name: string): string {
  // eslint-disable-next-line no-control-regex
  const cleaned = name.replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+|[. ]+$/g, '')
  return cleaned.slice(0, 100) || 'document'
}

export function downloadFile(name: string, content: string, type: string) {
  const extension = /\.\w+$/.exec(name)?.[0] ?? ''
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }))
  const link = document.createElement('a')
  link.href = url
  link.download = safeFileName(name.slice(0, name.length - extension.length)) + extension
  link.click()
  // Some browsers start the download a moment after the click, so keep the address alive briefly.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
