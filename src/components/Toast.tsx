import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

export function ToastContainer({ toasts }: { toasts: ToastMessage[] }) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none px-4 w-full max-w-lg">
      {toasts.map((t) => {
        const Icon =
          t.type === 'success' ? CheckCircle2 : t.type === 'error' ? AlertCircle : Info;
        const style =
          t.type === 'success'
            ? 'bg-emerald-900/95 text-white border-emerald-700'
            : t.type === 'error'
            ? 'bg-rose-900/95 text-white border-rose-700'
            : 'bg-slate-900/95 text-white border-slate-700';

        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2.5 px-5 py-3 rounded-2xl border shadow-xl text-base font-bold ${style}`}
          >
            <Icon className="w-5 h-5 shrink-0" />
            <span>{t.text}</span>
          </div>
        );
      })}
    </div>
  );
}
