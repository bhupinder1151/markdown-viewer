import { useCallback, useEffect, useRef, useState } from 'react'
import { useAutosave } from '../hooks/useAutosave'
import { starterMarkdown } from '../starter'
import { INDEX_KEY, isTextKey, loadDocuments, newId, readIndex, readText, removeText, titleFromText, updateIndex, writeCurrentId, writeText, type DocumentInfo } from './store'

export interface DeletedDocument { info: DocumentInfo; text: string }

export function useDocuments() {
  const [initial] = useState(() => loadDocuments(starterMarkdown))
  const [index, setIndex] = useState(initial.index)
  const [current, setCurrent] = useState({ id: initial.id, text: initial.text })
  const currentRef = useRef(current)
  currentRef.current = current

  const save = useCallback(({ id, text }: { id: string; text: string }) => {
    const ok = writeText(id, text)
    if (ok) setIndex(updateIndex((all) => all.map((info) => (info.id === id ? { ...info, title: info.isNamed ? info.title : titleFromText(text), updatedAt: Date.now() } : info))))
    return ok
  }, [])
  const { status, flush, markSaved } = useAutosave(current, save)

  const show = useCallback((id: string, text: string) => {
    flush()
    const next = { id, text }
    markSaved(next)
    setCurrent(next)
    writeCurrentId(id)
  }, [flush, markSaved])

  const setText = useCallback((text: string) => setCurrent((document) => (document.text === text ? document : { ...document, text })), [])

  /** Returns false when the browser has no room for another document. */
  const createDocument = useCallback((text = '', title = ''): boolean => {
    const info: DocumentInfo = { id: newId(), title: title || titleFromText(text), isNamed: title !== '', updatedAt: Date.now() }
    if (!writeText(info.id, text)) return false
    flush()
    setIndex(updateIndex((all) => [info, ...all]))
    show(info.id, text)
    return true
  }, [flush, show])

  const openDocument = useCallback((id: string) => {
    if (id !== currentRef.current.id) show(id, readText(id) ?? '')
  }, [show])

  const renameDocument = useCallback((id: string, title: string) => {
    const name = title.trim().slice(0, 80)
    const text = id === currentRef.current.id ? currentRef.current.text : readText(id) ?? ''
    // Clearing the name goes back to following the text.
    setIndex(updateIndex((all) => all.map((info) => (info.id === id ? { ...info, title: name || titleFromText(text), isNamed: name !== '' } : info))))
  }, [])

  const deleteDocument = useCallback((id: string): DeletedDocument | null => {
    flush()
    const info = readIndex().find((candidate) => candidate.id === id)
    if (!info) return null
    const text = id === currentRef.current.id ? currentRef.current.text : readText(id) ?? ''
    const remaining = updateIndex((all) => all.filter((candidate) => candidate.id !== id))
    removeText(id)
    setIndex(remaining)
    if (id === currentRef.current.id) {
      markSaved(currentRef.current)
      if (remaining.length > 0) show(remaining[0].id, readText(remaining[0].id) ?? '')
      else createDocument()
    }
    return { info, text }
  }, [createDocument, flush, markSaved, show])

  const restoreDocument = useCallback(({ info, text }: DeletedDocument) => {
    if (!writeText(info.id, text)) return
    setIndex(updateIndex((all) => [info, ...all.filter(({ id }) => id !== info.id)]))
    show(info.id, text)
  }, [show])

  // Follow edits made in another tab, so an old tab cannot overwrite newer text.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === INDEX_KEY) {
        const stored = readIndex()
        // If the open document was deleted elsewhere, keep it: its text is still on screen here.
        const open = currentRef.current
        if (stored.some(({ id }) => id === open.id)) setIndex(stored)
        else if (writeText(open.id, open.text)) setIndex(updateIndex((all) => [{ id: open.id, title: titleFromText(open.text), isNamed: false, updatedAt: Date.now() }, ...all]))
      } else if (isTextKey(event.key, currentRef.current.id) && event.newValue !== null) {
        const next = { id: currentRef.current.id, text: event.newValue }
        markSaved(next)
        setCurrent(next)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [markSaved])

  const documents = [...index].sort((a, b) => b.updatedAt - a.updatedAt)
  return { documents, current, status, setText, createDocument, openDocument, renameDocument, deleteDocument, restoreDocument }
}
