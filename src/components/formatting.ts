import { EditorSelection, type EditorState, type TransactionSpec } from '@codemirror/state'

export type Format = 'heading' | 'bold' | 'italic' | 'strike' | 'code' | 'link' | 'bullets' | 'numbers' | 'tasks' | 'quote' | 'codeBlock' | 'table'

const INLINE_MARKS: Partial<Record<Format, string>> = { bold: '**', italic: '_', strike: '~~', code: '`' }

const LINE_PREFIXES: Partial<Record<Format, { pattern: RegExp; prefix: (position: number) => string }>> = {
  bullets: { pattern: /^[-*+] (?!\[[ xX]\] )/, prefix: () => '- ' },
  numbers: { pattern: /^\d+[.)] /, prefix: (position) => `${position + 1}. ` },
  tasks: { pattern: /^[-*+] \[[ xX]\] /, prefix: () => '- [ ] ' },
  quote: { pattern: /^> ?/, prefix: () => '> ' },
}
const ANY_LIST = /^(?:[-*+] (?:\[[ xX]\] )?|\d+[.)] )/

function toggleInline(state: EditorState, mark: string): TransactionSpec {
  const size = mark.length
  return state.changeByRange(({ from, to }) => {
    const isWrapped = state.sliceDoc(from - size, from) === mark && state.sliceDoc(to, to + size) === mark
    if (isWrapped) {
      return { changes: [{ from: from - size, to: from }, { from: to, to: to + size }], range: EditorSelection.range(from - size, to - size) }
    }
    return { changes: [{ from, insert: mark }, { from: to, insert: mark }], range: EditorSelection.range(from + size, to + size) }
  })
}

/** Lines touched by the selection. Blank lines are skipped unless the selection is a single line. */
function selectedLines(state: EditorState) {
  const { from, to } = state.selection.main
  const first = state.doc.lineAt(from).number
  const last = state.doc.lineAt(to).number
  const lines = Array.from({ length: last - first + 1 }, (_, index) => state.doc.line(first + index))
  return lines.length === 1 ? lines : lines.filter(({ text }) => text.trim() !== '')
}

function toggleLines(state: EditorState, { pattern, prefix }: NonNullable<(typeof LINE_PREFIXES)[Format]>, isList: boolean): TransactionSpec {
  const lines = selectedLines(state)
  const isOn = lines.length > 0 && lines.every(({ text }) => pattern.test(text.trimStart()))
  const changes = lines.map((line, position) => {
    const content = line.text.trimStart()
    const from = line.from + line.text.length - content.length
    // Changing one kind of list into another replaces its marker instead of adding a second one.
    const existing = (isOn || !isList ? (isOn ? pattern : null) : ANY_LIST)?.exec(content)?.[0] ?? ''
    return { from, to: from + existing.length, insert: isOn ? '' : prefix(position) }
  })
  const changeSet = state.changes(changes)
  return { changes: changeSet, selection: state.selection.map(changeSet, 1) }
}

/** Steps through heading 1, 2, 3 and plain text. */
function cycleHeading(state: EditorState): TransactionSpec {
  const lines = selectedLines(state)
  const current = /^(#{1,6}) /.exec(lines[0]?.text ?? '')?.[1].length ?? 0
  const next = current >= 3 ? '' : `${'#'.repeat(current + 1)} `
  const changeSet = state.changes(lines.map((line) => ({ from: line.from, to: line.from + (/^#{1,6} /.exec(line.text)?.[0].length ?? 0), insert: next })))
  return { changes: changeSet, selection: state.selection.map(changeSet, 1) }
}

function insertLink(state: EditorState, placeholder: string): TransactionSpec {
  const { from, to } = state.selection.main
  const selected = state.sliceDoc(from, to)
  if (/^https?:\/\/\S+$/.test(selected)) {
    return { changes: { from, to, insert: `[${placeholder}](${selected})` }, selection: EditorSelection.range(from + 1, from + 1 + placeholder.length) }
  }
  const text = selected || placeholder
  const address = from + text.length + 3
  return { changes: { from, to, insert: `[${text}](https://)` }, selection: EditorSelection.range(address, address + 'https://'.length) }
}

/** Puts a block on its own lines, and selects the given part of it. */
function insertBlock(state: EditorState, build: (selected: string) => { text: string; select: [number, number] }): TransactionSpec {
  const { from, to } = state.selection.main
  const { text, select } = build(state.sliceDoc(from, to))
  const before = from === 0 ? '' : state.doc.lineAt(from).from === from ? (state.doc.lineAt(from - 1).text ? '\n' : '') : '\n\n'
  const after = to === state.doc.length ? '\n' : state.doc.lineAt(to).to === to ? '\n' : '\n\n'
  const start = from + before.length
  return { changes: { from, to, insert: before + text + after }, selection: EditorSelection.range(start + select[0], start + select[1]) }
}

export interface FormatLabels { linkText: string; column: string }

export function formatChange(state: EditorState, format: Format, labels: FormatLabels): TransactionSpec {
  const mark = INLINE_MARKS[format]
  if (mark) return toggleInline(state, mark)
  const lines = LINE_PREFIXES[format]
  if (lines) return toggleLines(state, lines, format !== 'quote')
  if (format === 'heading') return cycleHeading(state)
  if (format === 'link') return insertLink(state, labels.linkText)
  if (format === 'codeBlock') return insertBlock(state, (selected) => ({ text: `\`\`\`\n${selected}\n\`\`\``, select: [4, 4 + selected.length] }))
  const { column } = labels
  return insertBlock(state, () => ({ text: `| ${column} 1 | ${column} 2 |\n| --- | --- |\n|  |  |`, select: [2, 4 + column.length] }))
}
