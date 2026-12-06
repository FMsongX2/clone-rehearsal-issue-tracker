import { useEffect } from 'react';
import { useStoreApis, useWorkspace } from '../store/context';
import type { Toast } from '../store/workspace';

const TOAST_MS = 4000;

export function Toasts() {
  const toasts = useWorkspace((s) => s.toasts);
  return (
    <ol className="toasts" aria-live="polite" aria-label="Notifications">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} latest={t === toasts.at(-1)} />
      ))}
    </ol>
  );
}

function ToastItem({ toast, latest }: { toast: Toast; latest: boolean }) {
  const { workspace } = useStoreApis();
  useEffect(() => {
    const timer = window.setTimeout(() => workspace.getState().dismiss(toast.id), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast.id, workspace]);

  return (
    <li className="toast" data-tone={toast.tone} role={toast.tone === 'error' ? 'alert' : 'status'}>
      <span>{toast.text}</span>
      {toast.undoable && latest && (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            workspace.getState().undo();
            workspace.getState().dismiss(toast.id);
          }}
        >
          Undo
        </button>
      )}
    </li>
  );
}
