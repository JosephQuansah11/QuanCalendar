import React from 'react';
import { ArrowLeftRight, CalendarCheck2, Play, Sparkles } from 'lucide-react';
import { TimetableItem } from '../types';
import {
  KIND_META,
  PRIORITY_META,
  findNextFreeSlot,
  getDurationMinutes,
  isItemUnmetNow,
} from '../utils/timetableUtils';

interface UnmetTasksViewProps {
  items: TimetableItem[];
  onStartNow: (item: TimetableItem) => void;
  onReschedule: (item: TimetableItem, newDate: string, newStartTime: string) => void;
  onOpenSwapModal: (item: TimetableItem) => void;
}

export const UnmetTasksView: React.FC<UnmetTasksViewProps> = ({
  items,
  onStartNow,
  onReschedule,
  onOpenSwapModal,
}) => {
  const now = new Date();
  const unmetItems = items
    .filter((it) => isItemUnmetNow(it, now))
    .sort((a, b) => PRIORITY_META[a.priority].order - PRIORITY_META[b.priority].order);

  const handleAutoRescheduleAll = () => {
    let workingItems = [...items];
    for (const unmet of unmetItems) {
      const dur = getDurationMinutes(unmet);
      const slot = findNextFreeSlot(workingItems, new Date(), dur);
      onReschedule(unmet, slot.date, slot.startTime);
      workingItems = workingItems.map((w) =>
        w.id === unmet.id
          ? { ...w, date: slot.date, startTime: slot.startTime, endTime: slot.endTime, status: 'scheduled' }
          : w
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Unmet & Missed Task Recovery
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Tasks whose scheduled window passed without completion appear here. Switch slots with upcoming lower-priority items or auto-slot them into your next open gap.
          </p>
        </div>
        {unmetItems.length > 0 && (
          <button
            type="button"
            onClick={handleAutoRescheduleAll}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Auto-Slot All ({unmetItems.length})
          </button>
        )}
      </div>

      {unmetItems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
          <CalendarCheck2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400 mx-auto" />
          <h4 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            You are right on schedule
          </h4>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            No unmet or overdue tasks right now. Any missed block will automatically surface here for quick switching.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {unmetItems.map((item) => {
            const nextGap = findNextFreeSlot(items, new Date(), getDurationMinutes(item));
            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 p-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className={PRIORITY_META[item.priority].textClass}>
                      {PRIORITY_META[item.priority].code} {PRIORITY_META[item.priority].label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={KIND_META[item.kind].textClass}>
                      {KIND_META[item.kind].label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-red-600 dark:text-red-400 font-medium">
                      Missed {item.date} {item.startTime}–{item.endTime}
                    </span>
                  </div>
                  <h4 className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </h4>
                  {item.description && (
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate max-w-xl">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onStartNow(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Start Now
                  </button>
                  <button
                    type="button"
                    onClick={() => onReschedule(item, nextGap.date, nextGap.startTime)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 px-3 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Move to {nextGap.startTime}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSwapModal(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    Swap Task
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
