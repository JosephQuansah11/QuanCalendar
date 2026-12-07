import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  FileUp,
  Pause,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { TimetableItem } from '../types';
import { KIND_META, PRIORITY_META, RECURRENCE_LABELS } from '../utils/timetableUtils';
import { formatDuration } from '../services/notificationEngine';

interface ItemDetailDrawerProps {
  item: TimetableItem | null;
  isActiveFocus: boolean;
  onClose: () => void;
  onStartFocus: (item: TimetableItem, openedResourceDetail?: string) => void;
  onPauseFocus: (item: TimetableItem) => void;
  onUpdateProgress: (item: TimetableItem, progressPercent: number, note?: string) => void;
  onCompleteItem: (item: TimetableItem) => void;
  onEditItem: (item: TimetableItem) => void;
  onOpenSwapModal: (item: TimetableItem) => void;
  onDeleteItem: (item: TimetableItem) => void;
  onAttachLocalFile: (item: TimetableItem, file: File) => void;
}

export const ItemDetailDrawer: React.FC<ItemDetailDrawerProps> = ({
  item,
  isActiveFocus,
  onClose,
  onStartFocus,
  onPauseFocus,
  onUpdateProgress,
  onCompleteItem,
  onEditItem,
  onOpenSwapModal,
  onDeleteItem,
  onAttachLocalFile,
}) => {
  const [checkpointNote, setCheckpointNote] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <AnimatePresence>
      {item && (
        <motion.aside
          initial={{ x: 360, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 360, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-y-0 right-0 z-40 w-full max-w-md border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200 dark:border-slate-800">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className={`font-semibold ${KIND_META[item.kind].textClass}`}>
                  {KIND_META[item.kind].label}
                </span>
                <span aria-hidden="true">·</span>
                <span className={PRIORITY_META[item.priority].textClass}>
                  {PRIORITY_META[item.priority].code} {PRIORITY_META[item.priority].label}
                </span>
                {item.googleSource && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      Synced from Google {item.googleSource.kind === 'calendar' ? 'Calendar' : 'Tasks'}
                    </span>
                  </>
                )}
              </div>
              <h3 className="mt-1.5 text-lg font-semibold text-slate-900 dark:text-white leading-snug">
                {item.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Schedule & Recurrence Metadata */}
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                <span>Schedule</span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                  {item.date} · {item.startTime}–{item.endTime}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                <span>Recurrence</span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {RECURRENCE_LABELS[item.recurrence]}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                <span>Reminder & Nudge</span>
                <span className="font-mono tabular-nums text-xs text-slate-700 dark:text-slate-200">
                  {item.reminderMinutesBefore}m prior
                  {item.nudgeEveryMinutes > 0 ? ` · every ${item.nudgeEveryMinutes}m` : ''}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                <span>Tracked Time</span>
                <span className="font-mono tabular-nums font-semibold text-indigo-600 dark:text-indigo-400">
                  {formatDuration(item.trackedSeconds)}
                </span>
              </div>
            </div>

            {item.description && (
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-4">
                {item.description}
              </p>
            )}

            {/* Activity & Resource Launch Section */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Goal Execution & Activity Trace
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                  {item.progressPercent}%
                </span>
              </div>

              {item.resourceName && (
                <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  Target: <strong className="font-medium text-slate-900 dark:text-white">{item.resourceName}</strong>
                </div>
              )}

              {/* Progress Slider */}
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={item.progressPercent}
                onChange={(e) => onUpdateProgress(item, Number(e.target.value))}
                className="w-full accent-indigo-600 cursor-pointer"
                aria-label="Task progress percentage"
              />

              {/* Primary Focus / Launch Controls */}
              <div className="flex flex-wrap gap-2">
                {item.status !== 'completed' && (
                  isActiveFocus ? (
                    <button
                      type="button"
                      onClick={() => onPauseFocus(item)}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition-colors cursor-pointer"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      Pause Focus Session
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onStartFocus(item)}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Start & Track Goal
                    </button>
                  )
                )}

                {item.resourceUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      window.open(item.resourceUrl, '_blank', 'noopener,noreferrer');
                      onStartFocus(item, `Opened external resource: ${item.resourceName || item.resourceUrl}`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Launch & Track
                  </button>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onAttachLocalFile(item, file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  Open PDF / File
                </button>
              </div>

              {/* Log quick milestone checkpoint */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={checkpointNote}
                  onChange={(e) => setCheckpointNote(e.target.value)}
                  placeholder="Log milestone (e.g., Read pages 1–14 in WPS)…"
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!checkpointNote.trim()) return;
                    onUpdateProgress(
                      item,
                      Math.min(100, item.progressPercent + 15),
                      checkpointNote.trim()
                    );
                    setCheckpointNote('');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Log
                </button>
              </div>
            </div>

            {/* Activity Trace Timeline */}
            <div>
              <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
                Activity Proof & Trace Log ({item.traces.length})
              </h4>
              {item.traces.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  No execution traces logged yet. Click &ldquo;Start & Track Goal&rdquo; or open a PDF/tutorial to begin tracing.
                </p>
              ) : (
                <ul className="space-y-2">
                  {[...item.traces].reverse().slice(0, 12).map((tr) => (
                    <li
                      key={tr.id}
                      className="flex items-start justify-between gap-3 text-xs border-b border-slate-100 dark:border-slate-800/80 pb-2"
                    >
                      <span className="text-slate-700 dark:text-slate-200">{tr.detail}</span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                        {new Date(tr.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onEditItem(item)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => onOpenSwapModal(item)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Switch Slot
              </button>
              <button
                type="button"
                onClick={() => onDeleteItem(item)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                aria-label="Delete item"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {item.status !== 'completed' ? (
              <button
                type="button"
                onClick={() => onCompleteItem(item)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Complete Task
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <Clock className="w-3.5 h-3.5" />
                Completed
              </span>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
