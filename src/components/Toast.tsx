import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

const ToastContext = createContext(null);
let counter = 0;

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);

  const show = useCallback((message, tone = 'info') => {
    const id = ++counter;
    setItems((list) => [...list, { id, message, tone }]);
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 4200);
  }, []);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.tone}`}>
            {t.tone === 'error' ? (
              <AlertCircle size={18} strokeWidth={1.75} aria-hidden="true" />
            ) : t.tone === 'success' ? (
              <CheckCircle2 size={18} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Info size={18} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
