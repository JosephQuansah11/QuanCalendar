import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, CalendarClock, Sparkles, X } from 'lucide-react';
import { TimetableItem } from '../types';
import {
  KIND_META,
  PRIORITY_META,
  findNextFreeSlot,
  getDurationMinutes,
} from '../utils/timetableUtils';

interface SwapRescheduleModalProps {
  item: TimetableItem | null;
  allItems: TimetableItem[];
  onClose: () => void;
  onReschedule: (item: TimetableItem, newDate: string, newStartTime: string) => void;
  onSwapItems: (itemA: TimetableItem, itemB: TimetableItem) => void;
}

export const SwapRescheduleModal: React.FC<SwapRescheduleModalProps> = ({
  item,
  allItems,
  onClose,
  onReschedule,
  onSwapItems,
}) => {
  const [mode, setMode] = useState<'swap' | 'manual'>('swap');
  const [manualDate, setManualDate] = useState(item?.date || '');
  const [manualStart, setManualStart] = useState(item?.startTime || '09:00');

  const swappableCandidates = useMemo(() => {
    if (!item) return [];
    return allItems
      .filter((other) => other.id !== item.id && other.status !== 'completed')
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.startTime.localeCompare(b.startTime);
      });
  }, [allItems, item]);

  const suggestedSlot = useMemo(() => {
    if (!item) return null;
    const dur = getDurationMinutes(item);
    return findNextFreeSlot(allItems, new Date(), dur);
  }, [allItems, item]);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Switch or Reschedule Task
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Moving <strong className="text-slate-800 dark:text-slate-200">{item.title}</strong> ({item.date} · {item.startTime}–{item.endTime})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Auto-slot recommendation */}
        {suggestedSlot && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/70 dark:bg-indigo-950/40 px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Next Open Window</span>
              </div>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-200">
                {suggestedSlot.date} · {suggestedSlot.startTime}–{suggestedSlot.endTime}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onReschedule(item, suggestedSlot.date, suggestedSlot.startTime);
                onClose();
              }}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Auto-Slot Here
            </button>
          </div>
        )}

        {/* Mode Tabs */}
        <div className="mt-4 flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
          <button
            type="button"
            onClick={() => setMode('swap')}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              mode === 'swap'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Swap with Another Task
          </button>
          <button
            type="button"
            onClick={() => {
              setManualDate(item.date);
              setManualStart(item.startTime);
              setMode('manual');
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              mode === 'manual'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Pick New Date & Time
          </button>
        </div>

        {mode === 'swap' ? (
          <div className="mt-4 max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
            {swappableCandidates.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                No other scheduled items available to swap with. Use &ldquo;Pick New Date & Time&rdquo; instead.
              </div>
            ) : (
              swappableCandidates.map((cand) => (
                <div
                  key={cand.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {cand.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className={KIND_META[cand.kind].textClass}>
                        {KIND_META[cand.kind].label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={PRIORITY_META[cand.priority].textClass}>
                        {PRIORITY_META[cand.priority].code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {cand.date} {cand.startTime}–{cand.endTime}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSwapItems(item, cand);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 shrink-0 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    Swap
                  </button>
                </div>
              ))
            )}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onReschedule(item, manualDate, manualStart);
              onClose();
            }}
            className="mt-4 space-y-4"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  New Date
                </label>
                <input
                  type="date"
                  required
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  New Start Time
                </label>
                <input
                  type="time"
                  required
                  value={manualStart}
                  onChange={(e) => setManualStart(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <CalendarClock className="w-3.5 h-3.5" />
                Move Task
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
