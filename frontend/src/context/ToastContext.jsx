import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

const Ctx = createContext(null);
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const dismiss = useCallback((id) => setToasts((l) => l.filter((x) => x.id !== id)), []);
  const push = useCallback((message, type = 'info') => {
    const id = crypto.randomUUID();
    setToasts((l) => [...l.slice(-3), { id, message, type }]);
    setTimeout(() => dismiss(id), type === 'error' ? 9000 : 5000);
  }, [dismiss]);
  const value = useMemo(() => ({ push, success: (m) => push(m, 'success'), error: (m) => push(m, 'error') }), [push]);
  const icon = { success: CheckCircle2, error: AlertTriangle, info: Info };

  return (
    <Ctx.Provider value={value}>
      {children}
      {/* aria-live so screen readers announce new messages */}
      <div className="fixed bottom-4 start-4 z-[2000] flex w-[min(92vw,24rem)] flex-col gap-2" role="status" aria-live="polite">
        {toasts.map((x) => {
          const Icon = icon[x.type];
          const tone = x.type === 'error' ? 'border-emergency' : x.type === 'success' ? 'border-success' : 'border-primary';
          return (
            <div key={x.id} className={`card flex items-start gap-3 border-s-4 p-3 shadow-lg ${tone}`}>
              <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <p className="flex-1 text-sm">{x.message}</p>
              <button className="rounded p-1 hover:bg-fg/10" onClick={() => dismiss(x.id)} aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}
