import type { KeyboardEvent } from 'react'
import { useState } from 'react'
import { t, type MessageKey } from '../i18n'
import type { Format } from './formatting'
import Icon, { type IconName } from './Icon'

type Tool = Format | 'find'
const TOOLS: { tool: Tool; icon: IconName }[] = [
  { tool: 'heading', icon: 'heading' }, { tool: 'bold', icon: 'bold' }, { tool: 'italic', icon: 'italic' }, { tool: 'strike', icon: 'strike' },
  { tool: 'link', icon: 'link' }, { tool: 'bullets', icon: 'bullets' }, { tool: 'numbers', icon: 'numbers' }, { tool: 'tasks', icon: 'tasks' },
  { tool: 'quote', icon: 'quote' }, { tool: 'code', icon: 'code' }, { tool: 'codeBlock', icon: 'codeBlock' }, { tool: 'table', icon: 'table' },
  { tool: 'find', icon: 'search' },
]

/** One tab stop for the whole row. Arrow keys, Home and End move between the buttons. */
export default function FormatToolbar({ onFormat, onFind }: { onFormat: (format: Format) => void; onFind: () => void }) {
  const [active, setActive] = useState(0)

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const forward = document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    const backward = forward === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft'
    const next = { [forward]: (active + 1) % TOOLS.length, [backward]: (active - 1 + TOOLS.length) % TOOLS.length, Home: 0, End: TOOLS.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setActive(next)
    event.currentTarget.querySelectorAll('button')[next].focus()
  }

  return (
    <div className="format-toolbar" role="toolbar" aria-label={t('format.toolbar')} onKeyDown={onKeyDown}>
      {TOOLS.map(({ tool, icon }, position) => {
        const label = t(`format.${tool}` satisfies MessageKey)
        return (
          // Keeping focus in the editor preserves the selection and, on phones, the keyboard.
          <button key={tool} className="icon-button" type="button" aria-label={label} title={label} tabIndex={position === active ? 0 : -1} onFocus={() => setActive(position)} onMouseDown={(event) => event.preventDefault()} onClick={() => { setActive(position); if (tool === 'find') onFind(); else onFormat(tool) }}>
            <Icon name={icon} />
          </button>
        )
      })}
    </div>
  )
}
