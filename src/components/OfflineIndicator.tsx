import React from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWA';

interface OfflineIndicatorProps {
  pendingQueueCount: number;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ pendingQueueCount }) => {
  const isOnline = useOnlineStatus();

  if (isOnline && pendingQueueCount === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-40 flex items-center gap-2.5 rounded-lg border border-amber-300 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/90 px-3.5 py-2 text-xs font-medium text-amber-900 dark:text-amber-100 shadow-lg"
    >
      {!isOnline ? (
        <>
          <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>
            Offline Mode · Changes saved locally
            {pendingQueueCount > 0 ? ` (${pendingQueueCount} queued for Google sync)` : ''}
          </span>
        </>
      ) : (
        <>
          <RefreshCw className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 animate-spin shrink-0" />
          <span>Syncing {pendingQueueCount} queued updates to Google…</span>
        </>
      )}
    </div>
  );
};
