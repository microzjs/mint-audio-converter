import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

export function ToastContainer({ toasts }: { toasts: ToastMessage[] }) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none px-4 w-full max-w-md">
      {toasts.map((t) => {
        const Icon =
          t.type === 'success' ? CheckCircle2 : t.type === 'error' ? AlertCircle : Info;
        const style =
          t.type === 'success'
            ? 'bg-emerald-900/92 text-emerald-50 border-emerald-700/50'
            : t.type === 'error'
            ? 'bg-rose-900/92 text-rose-50 border-rose-700/50'
            : 'bg-slate-800/92 text-slate-50 border-slate-700/50';

        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2 px-4 py-2.5 rounded-2xl border shadow-lg backdrop-blur-md text-xs sm:text-sm font-medium ${style}`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{t.text}</span>
          </div>
        );
      })}
    </div>
  );
}
