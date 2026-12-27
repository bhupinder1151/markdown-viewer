import { formatNumber, t } from '../i18n'

const MAX_BYTES = 5 * 1024 * 1024

/** Reads a dropped or chosen file. Throws an Error whose message can be shown to the reader. */
export async function readTextFile(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error(t('error.tooLarge', { name: file.name, limit: formatNumber(MAX_BYTES / 1024 / 1024, { style: 'unit', unit: 'megabyte' }) }))
  let content: string
  try { content = await file.text() } catch { throw new Error(t('error.readFile')) }
  if (content.includes('\0')) throw new Error(t('error.notText', { name: file.name }))
  return content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
}
