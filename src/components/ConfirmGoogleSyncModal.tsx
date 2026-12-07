import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface PendingConfirmationRequest {
  title: string;
  description: string;
  confirmLabel: string;
  isDestructive?: boolean;
  onConfirmSyncToGoogle: () => Promise<void> | void;
  onLocalOnly?: () => Promise<void> | void;
}

interface ConfirmGoogleSyncModalProps {
  request: PendingConfirmationRequest | null;
  onCancel: () => void;
  busy?: boolean;
}

export const ConfirmGoogleSyncModal: React.FC<ConfirmGoogleSyncModalProps> = ({
  request,
  onCancel,
  busy = false,
}) => {
  if (!request) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-google-sync-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                request.isDestructive
                  ? 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400'
                  : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
              }`}
            >
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3
                id="confirm-google-sync-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                {request.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {request.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Cancel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          {request.onLocalOnly && (
            <button
              type="button"
              onClick={request.onLocalOnly}
              disabled={busy}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Save Locally Only
            </button>
          )}
          <button
            type="button"
            onClick={request.onConfirmSyncToGoogle}
            disabled={busy}
            className={`rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer ${
              request.isDestructive
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            {busy ? 'Applying…' : request.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
