/**
 * Documents live in localStorage: an index with titles and dates, and one entry per document's text.
 * Keeping text apart from the index means saving one document never rewrites the others.
 */
export interface DocumentInfo { id: string; title: string; /** Set when the reader names it; otherwise the title follows the text. */ isNamed: boolean; updatedAt: number }

export const INDEX_KEY = 'markdown-viewer:documents'
export const CURRENT_KEY = 'markdown-viewer:current-document'
const LEGACY_DRAFT_KEY = 'markdown-viewer:draft'
const textKey = (id: string) => `markdown-viewer:document:${id}`

export const isTextKey = (key: string | null, id: string) => key === textKey(id)

const isInfo = (value: unknown): value is DocumentInfo => {
  const info = value as Partial<DocumentInfo> | null
  return typeof info?.id === 'string' && typeof info.title === 'string' && typeof info.updatedAt === 'number'
}

export function readIndex(): DocumentInfo[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(INDEX_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter(isInfo) : []
  } catch { return [] }
}

export function readText(id: string): string | null { try { return window.localStorage.getItem(textKey(id)) } catch { return null } }

export function readCurrentId(): string | null { try { return window.localStorage.getItem(CURRENT_KEY) } catch { return null } }

function attempt(write: () => void): boolean { try { write(); return true } catch { return false } }

export const writeCurrentId = (id: string) => attempt(() => window.localStorage.setItem(CURRENT_KEY, id))
export const writeText = (id: string, text: string) => attempt(() => window.localStorage.setItem(textKey(id), text))

/** Changes the stored index rather than replacing it, so two open tabs do not lose each other's documents. */
export function updateIndex(change: (index: DocumentInfo[]) => DocumentInfo[]): DocumentInfo[] {
  const next = change(readIndex())
  attempt(() => window.localStorage.setItem(INDEX_KEY, JSON.stringify(next)))
  return next
}

export const removeText = (id: string) => attempt(() => window.localStorage.removeItem(textKey(id)))

export function newId(): string {
  // randomUUID exists only on secure pages; plain http is still used for local network testing.
  return window.crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** The first heading, or the first line of text, without Markdown marks. */
export function titleFromText(text: string): string {
  const body = text.replace(/^---\n[\s\S]*?\n---\n/, '')
  const heading = /^#{1,6}[ \t]+(.+?)[ \t]*#*$/m.exec(body)?.[1]
  const line = heading ?? body.split('\n').find((candidate) => /[\p{L}\p{N}]/u.test(candidate)) ?? ''
  return line.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^[\s>*+-]+|[*_`~]/g, '').trim().slice(0, 80)
}

/**
 * Loads the saved documents. The first run after an update turns the old single draft into a
 * document; the old entry is removed only once its text is safely stored in the new place.
 */
export function loadDocuments(starterText: string): { index: DocumentInfo[]; id: string; text: string } {
  const index = readIndex()
  const current = index.find(({ id }) => id === readCurrentId()) ?? index[0]
  if (current) return { index, id: current.id, text: readText(current.id) ?? '' }

  let legacy: string | null = null
  try { legacy = window.localStorage.getItem(LEGACY_DRAFT_KEY) } catch { /* storage unavailable */ }
  const text = legacy ?? starterText
  const info: DocumentInfo = { id: newId(), title: titleFromText(text), isNamed: false, updatedAt: Date.now() }
  if (writeText(info.id, text)) {
    updateIndex(() => [info])
    writeCurrentId(info.id)
    if (legacy !== null && readIndex().length > 0 && readText(info.id) === legacy) attempt(() => window.localStorage.removeItem(LEGACY_DRAFT_KEY))
  }
  return { index: [info], id: info.id, text }
}
