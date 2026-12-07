import React, { useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Coffee,
  ExternalLink,
  Eye,
  FileText,
  FileUp,
  MonitorPlay,
  Pause,
  Play,
  Plus,
  X,
} from 'lucide-react';
import { ActivityResourceType, TimetableItem } from '../types';
import { KIND_META, PRIORITY_META } from '../utils/timetableUtils';
import { formatDuration } from '../services/notificationEngine';

interface FocusTrackerViewProps {
  items: TimetableItem[];
  activeFocusItemId: string | null;
  externalAppActiveSince: number | null;
  openedFilePreview: { name: string; url: string; type: string } | null;
  onCloseFilePreview: () => void;
  onStartFocus: (item: TimetableItem, detail?: string) => void;
  onPauseFocus: (item: TimetableItem) => void;
  onUpdateProgress: (item: TimetableItem, progress: number, note?: string) => void;
  onCompleteItem: (item: TimetableItem) => void;
  onAttachLocalFile: (item: TimetableItem, file: File) => void;
  onSelectItem: (item: TimetableItem) => void;
}

function ResourceIcon({ type }: { type?: ActivityResourceType }) {
  if (type === 'pdf_wps') return <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
  if (type === 'bible_reading') return <BookOpen className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
  if (type === 'tutorial_video') return <MonitorPlay className="w-4 h-4 text-teal-600 dark:text-teal-400" />;
  if (type === 'break_rest') return <Coffee className="w-4 h-4 text-slate-600 dark:text-slate-400" />;
  return <Eye className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />;
}

export const FocusTrackerView: React.FC<FocusTrackerViewProps> = ({
  items,
  activeFocusItemId,
  externalAppActiveSince,
  openedFilePreview,
  onCloseFilePreview,
  onStartFocus,
  onPauseFocus,
  onUpdateProgress,
  onCompleteItem,
  onAttachLocalFile,
  onSelectItem,
}) => {
  const [milestoneText, setMilestoneText] = useState('');
  const [targetFileItem, setTargetFileItem] = useState<TimetableItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeItem = items.find((i) => i.id === activeFocusItemId) || null;
  const activeGoals = items
    .filter((i) => i.status !== 'completed')
    .sort((a, b) => PRIORITY_META[a.priority].order - PRIORITY_META[b.priority].order);

  const completedToday = items.filter((i) => i.status === 'completed');
  const totalFocusedSeconds = items.reduce((acc, it) => acc + it.trackedSeconds, 0);

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && targetFileItem) {
            onAttachLocalFile(targetFileItem, file);
          }
          e.target.value = '';
        }}
      />

      {/* Top KPI Strip (Clean hairline metrics) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Verified Focus
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatDuration(totalFocusedSeconds)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Goal Queue
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {activeGoals.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Goals Completed
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {completedToday.length}
          </div>
        </div>
      </div>

      {/* Active Session Workbench */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        {activeItem ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Live Execution Trace Running</span>
                  {externalAppActiveSince && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-600 dark:text-amber-400">
                        Tracking External Window / WPS Office Focus
                      </span>
                    </>
                  )}
                </div>
                <h3 className="mt-1.5 text-xl font-semibold text-slate-900 dark:text-white">
                  {activeItem.title}
                </h3>
                {activeItem.resourceName && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Material: <span className="font-medium text-slate-700 dark:text-slate-200">{activeItem.resourceName}</span>
                  </p>
                )}
              </div>

              <div className="text-right">
                <div className="font-mono text-3xl font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                  {formatDuration(activeItem.trackedSeconds)}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                  Progress: {activeItem.progressPercent}%
                </div>
              </div>
            </div>

            {/* Progress Bar + Slider */}
            <div className="space-y-2">
              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-indigo-600 dark:bg-indigo-500 transition-all duration-300"
                  style={{ width: `${activeItem.progressPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Adjust completion checkpoint:
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={activeItem.progressPercent}
                  onChange={(e) => onUpdateProgress(activeItem, Number(e.target.value))}
                  className="w-48 accent-indigo-600 cursor-pointer"
                />
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => onPauseFocus(activeItem)}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition-colors cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
                Pause Session
              </button>

              <button
                type="button"
                onClick={() => {
                  setTargetFileItem(activeItem);
                  fileInputRef.current?.click();
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5" />
                Open Local PDF / Doc
              </button>

              {activeItem.resourceUrl && (
                <button
                  type="button"
                  onClick={() => {
                    window.open(activeItem.resourceUrl, '_blank', 'noopener,noreferrer');
                    onStartFocus(activeItem, `Launched external link: ${activeItem.resourceName || activeItem.resourceUrl}`);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Tutorial / Passage
                </button>
              )}

              <button
                type="button"
                onClick={() => onCompleteItem(activeItem)}
                className="ml-auto inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Complete & Congratulate
              </button>
            </div>

            {/* Checkpoint Logger */}
            <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <input
                type="text"
                value={milestoneText}
                onChange={(e) => setMilestoneText(e.target.value)}
                placeholder="Record proof of progress (e.g., Finished WPS PDF Chapter 3, Read Psalm 23, Break complete)..."
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={() => {
                  if (!milestoneText.trim()) return;
                  onUpdateProgress(
                    activeItem,
                    Math.min(100, activeItem.progressPercent + 20),
                    milestoneText.trim()
                  );
                  setMilestoneText('');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Log Checkpoint
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                No Active Focus Session
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Start any goal below—or open a PDF file, Bible reading, or tutorial—to trace your actual start time, external window activity, and completion progress.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Integrated Built-in PDF / Document Reader Modal when a local file is opened */}
      {openedFilePreview && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
              <FileText className="w-4 h-4 text-amber-600" />
              <span>Active Document Reader · {openedFilePreview.name}</span>
            </div>
            <button
              type="button"
              onClick={onCloseFilePreview}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              aria-label="Close document preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {openedFilePreview.type.includes('pdf') ? (
            <iframe
              src={openedFilePreview.url}
              title={openedFilePreview.name}
              className="w-full h-[460px] bg-slate-100 dark:bg-slate-950"
            />
          ) : (
            <div className="p-6 text-xs text-slate-600 dark:text-slate-300">
              Document <strong>{openedFilePreview.name}</strong> has been verified and logged to your focus trace. Continue reading in WPS Office or your preferred desktop viewer—Cadence tracks your external window focus automatically while you study.
            </div>
          )}
        </div>
      )}

      {/* Goal Activity Queue */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Scheduled Goals & Skill Activities
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Click &ldquo;Start&rdquo; or attach a PDF to trace real execution
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {activeGoals.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              All scheduled goals are complete!
            </div>
          ) : (
            activeGoals.map((goal) => {
              const isRunning = goal.id === activeFocusItemId;
              return (
                <div
                  key={goal.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div
                    onClick={() => onSelectItem(goal)}
                    className="flex items-start gap-3 min-w-0 flex-1 cursor-pointer"
                  >
                    <div className="mt-0.5 shrink-0">
                      <ResourceIcon type={goal.resourceType} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {goal.title}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className={KIND_META[goal.kind].textClass}>
                          {KIND_META[goal.kind].label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={PRIORITY_META[goal.priority].textClass}>
                          {PRIORITY_META[goal.priority].code}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {goal.startTime}–{goal.endTime}
                        </span>
                        {goal.resourceName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-[220px]">{goal.resourceName}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 mr-1">
                      {goal.progressPercent}% · {formatDuration(goal.trackedSeconds)}
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        setTargetFileItem(goal);
                        fileInputRef.current?.click();
                      }}
                      title="Open local PDF/Document (e.g. WPS Office file) and start tracking"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <FileUp className="w-3.5 h-3.5" />
                      <span>Open File</span>
                    </button>

                    {isRunning ? (
                      <button
                        type="button"
                        onClick={() => onPauseFocus(goal)}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
                      >
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onStartFocus(goal)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Start</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onCompleteItem(goal)}
                      title="Mark complete"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
