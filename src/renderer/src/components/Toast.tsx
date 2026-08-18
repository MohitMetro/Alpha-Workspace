import { useState, useCallback, useEffect, useRef, createContext, useContext } from 'react'
import { genId } from '../store/layoutUtils'

interface Toast {
  id: string
  message: string
  type?: 'success' | 'error' | 'info'
}

interface ToastContextValue {
  toasts: Toast[]
  addToast: (message: string, type?: Toast['type']) => void
  removeToast: (id: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}

const TOAST_ICONS: Record<NonNullable<Toast['type']>, string> = {
  success: '✓',
  error: '✕',
  info: '●',
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const addToast = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = genId()
    setToasts((prev) => [...prev, { id, message, type }])
  }, [])

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  return (
    <ToastContext.Provider value={{ toasts, addToast, removeToast }}>
      {children}
      <div className="toast-container" role="status" aria-live="polite" aria-label="Notifications">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={removeToast} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: string) => void }) {
  const [exiting, setExiting] = useState(false)
  const exitTimerRef = useRef<ReturnType<typeof setTimeout>>()
  // The re-entry guard lives in a ref, NOT in the `exiting` state: if the
  // callback depended on `exiting`, flipping it would give the callback a new
  // identity, the auto-dismiss effect would re-run, and its cleanup would
  // cancel the 380ms removal timer it had JUST started — leaving the toast in
  // the DOM (invisible but click-blocking) forever.
  const exitingRef = useRef(false)

  const triggerExit = useCallback(() => {
    if (exitingRef.current) return
    exitingRef.current = true
    setExiting(true)
    exitTimerRef.current = setTimeout(() => onDismiss(toast.id), 380)
  }, [toast.id, onDismiss])

  useEffect(() => {
    const timer = setTimeout(() => triggerExit(), 3000)
    return () => {
      clearTimeout(timer)
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current)
    }
  }, [triggerExit])

  const icon = TOAST_ICONS[toast.type ?? 'info']

  return (
    <div
      className={`toast-item ${toast.type ?? 'info'}${exiting ? ' toast-exit' : ''}`}
      onClick={triggerExit}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') triggerExit() }}
    >
      <span className="toast-icon">{icon}</span>
      <span className="toast-message">{toast.message}</span>
      <span className="toast-progress" />
    </div>
  )
}
