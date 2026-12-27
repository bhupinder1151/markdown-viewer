import { useEffect } from 'react'

export interface ToastMessage { text: string; action?: { label: string; run: () => void } }

/** A short message. Ones with an action stay longer, so there is time to reach the button. */
export default function Toast({ message, onDone }: { message: ToastMessage | null; onDone: () => void }) {
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(onDone, message.action ? 20_000 : 4_000)
    return () => window.clearTimeout(timer)
  }, [message, onDone])

  return (
    <div className="toast-region" role="status">
      {message && <div className="toast"><span>{message.text}</span>{message.action && <button type="button" onClick={() => { message.action?.run(); onDone() }}>{message.action.label}</button>}</div>}
    </div>
  )
}
