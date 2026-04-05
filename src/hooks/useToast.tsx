import { createContext, useContext, useState, useCallback, useRef } from 'react';
import type { ReactNode } from 'react';

export interface Toast {
  id: number;
  message: string;
  diskNumber?: string;
}

interface ToastContextValue {
  toasts: Toast[];
  showToast: (message: string, diskNumber?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TOAST_DURATION = 2500;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(0);

  const showToast = useCallback((message: string, diskNumber?: string) => {
    const id = ++idRef.current;
    setToasts((prev) => [...prev, { id, message, diskNumber }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, TOAST_DURATION);
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, showToast }}>
      {children}
      <div className="fixed top-4 inset-x-0 z-[100] flex flex-col items-center gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto bg-surface-panel border border-jukebox-gold/40 rounded-[var(--radius-jukebox)] px-4 py-2.5 shadow-lg animate-toast-in flex items-center gap-3 max-w-sm"
          >
            {toast.diskNumber && (
              <span className="text-xs font-mono bg-jukebox-gold/20 text-text-accent px-2 py-0.5 rounded shrink-0">
                {toast.diskNumber}
              </span>
            )}
            <span className="text-sm text-text-primary">{toast.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
