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
      <div className="toast-container">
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

  const triggerExit = useCallback(() => {
    setExiting(true)
    exitTimerRef.current = setTimeout(() => onDismiss(toast.id), 200)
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
    >
      <span className="toast-icon">{icon}</span>
      <span>{toast.message}</span>
    </div>
  )
}
