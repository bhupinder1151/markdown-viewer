import { readIndex, readText } from './store'

const APP_ID = 'markdown-workspace'

export interface BackupDocument { title: string; text: string }

/** One file with every document, so work can move to another browser or survive cleared site data. */
export function createBackup(): string {
  const documents = readIndex().map(({ id, title, updatedAt }) => ({ title, text: readText(id) ?? '', updatedAt: new Date(updatedAt).toISOString() }))
  return JSON.stringify({ app: APP_ID, version: 1, documents }, null, 2)
}

/** Returns the documents in a backup, or null if the text is not one of our backups. */
export function parseBackup(content: string): BackupDocument[] | null {
  try {
    const value = JSON.parse(content) as { app?: unknown; documents?: unknown }
    if (value?.app !== APP_ID || !Array.isArray(value.documents)) return null
    return value.documents
      .filter((item): item is BackupDocument => typeof item?.text === 'string')
      .map(({ title, text }) => ({ title: typeof title === 'string' ? title.slice(0, 80) : '', text }))
  } catch { return null }
}
