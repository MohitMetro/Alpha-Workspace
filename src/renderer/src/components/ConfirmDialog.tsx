import { useEffect, useState, useRef } from 'react'

interface ConfirmDialogProps {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel
}: ConfirmDialogProps) {
  const [exiting, setExiting] = useState(false)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout>>()
  // Only animate the exit after the dialog was actually opened — on first
  // mount (open=false) the old branch rendered a phantom exiting overlay at
  // boot that flashed over the UI.
  const wasOpenRef = useRef(false)

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true
      // A close timer left over from a previous session must not fire into a
      // freshly re-opened dialog.
      if (closeTimerRef.current) { clearTimeout(closeTimerRef.current); closeTimerRef.current = undefined }
      setExiting(false)
      return
    }
    if (!open && !exiting && wasOpenRef.current) {
      setExiting(true)
      closeTimerRef.current = setTimeout(() => {
        setExiting(false)
        wasOpenRef.current = false
        onCancel()
      }, 320)
    }
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        // Clear wasOpenRef so the effect's fallback can't double-fire the exit
        // animation once open flips false (dialog flashes back for a 2nd fade).
        wasOpenRef.current = false
        setExiting(true)
        closeTimerRef.current = setTimeout(() => {
          setExiting(false)
          onCancel()
        }, 320)
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open, onCancel])

  if (!open && !exiting) return null

  const handleOverlayClick = () => {
    wasOpenRef.current = false
    setExiting(true)
    closeTimerRef.current = setTimeout(() => {
      setExiting(false)
      onCancel()
    }, 250)
  }

  return (
    <div className={`confirm-overlay${exiting ? ' exiting' : ''}`} onClick={handleOverlayClick}>
      <div className={`confirm-dialog${exiting ? ' dialog-exit' : ''}`} role="dialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message" onClick={(e) => e.stopPropagation()}>
        <div className="confirm-header">
          <div className="confirm-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
              <line x1="12" y1="9" x2="12" y2="13"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </div>
          <h3 id="confirm-title" className="confirm-title">{title}</h3>
        </div>
        <p id="confirm-message" className="confirm-message">{message}</p>
        <div className="confirm-actions">
          <button className="confirm-btn confirm-cancel" onClick={() => {
            wasOpenRef.current = false
            setExiting(true)
            closeTimerRef.current = setTimeout(() => {
              setExiting(false)
              onCancel()
            }, 320)
          }}>
            {cancelLabel}
          </button>
          <button className="confirm-btn confirm-danger" onClick={() => {
            // Animate out before running the destructive action — the old
            // instant unmount + fallback re-exit made the dialog flash back.
            wasOpenRef.current = false
            setExiting(true)
            closeTimerRef.current = setTimeout(() => {
              setExiting(false)
              onConfirm()
            }, 320)
          }}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
