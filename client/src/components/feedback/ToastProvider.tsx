import {
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import {
  ToastContext,
  type ToastTone,
} from './toast-context'

type Toast = {
  id: number
  message: string
  tone: ToastTone
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const notify = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id = Date.now() + Math.random()
      setToasts((current) => [...current, { id, message, tone }])
      window.setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id))
      }, 4000)
    },
    [],
  )

  const value = useMemo(() => ({ notify }), [notify])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="fixed bottom-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
        aria-live="polite"
        aria-label="Notifications"
      >
        {toasts.map((toast) => (
          <button
            type="button"
            key={toast.id}
            onClick={() =>
              setToasts((current) => current.filter((item) => item.id !== toast.id))
            }
            className={`rounded-lg border px-4 py-3 text-left text-sm shadow-lg ${
              toast.tone === 'error'
                ? 'border-red-500/40 bg-red-950 text-red-100'
                : toast.tone === 'success'
                  ? 'border-green-500/40 bg-green-950 text-green-100'
                  : 'border-border-subtle bg-surface-raised text-foreground'
            }`}
          >
            {toast.message}
          </button>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
