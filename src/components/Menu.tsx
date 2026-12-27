import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import Icon, { type IconName } from './Icon'

interface MenuProps { label: string; icon: IconName; className?: string; children: ReactNode }

/** A button that shows a short list of actions. Escape, choosing an action or clicking away closes it. */
export default function Menu({ label, icon, className = 'button', children }: MenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listId = useId()

  useEffect(() => {
    if (!isOpen) return
    const onPointerDown = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false) }
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') { setIsOpen(false); buttonRef.current?.focus() } }
    const onFocusIn = (event: FocusEvent) => { if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false) }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('focusin', onFocusIn)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('focusin', onFocusIn)
    }
  }, [isOpen])

  return (
    <div className="menu" ref={rootRef}>
      <button ref={buttonRef} className={className} type="button" aria-label={label} aria-expanded={isOpen} aria-controls={listId} onClick={() => setIsOpen((open) => !open)}>
        <Icon name={icon} /><span>{label}</span><Icon name="chevron" />
      </button>
      <div className="menu-list" id={listId} hidden={!isOpen} onClick={() => { setIsOpen(false); buttonRef.current?.focus() }}>{children}</div>
    </div>
  )
}

export function MenuItem({ icon, children, hint, onClick, disabled }: { icon: IconName; children: ReactNode; hint?: string; onClick: () => void; disabled?: boolean }) {
  return <button className="menu-item" type="button" onClick={onClick} disabled={disabled}><Icon name={icon} /><span>{children}{hint && <small>{hint}</small>}</span></button>
}
