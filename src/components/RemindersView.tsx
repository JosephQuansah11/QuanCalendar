import React from 'react';
import { Bell, BellRing, Check, Repeat, Volume2, VolumeX } from 'lucide-react';
import { AppSettings, TimetableItem } from '../types';
import { KIND_META, RECURRENCE_LABELS } from '../utils/timetableUtils';
import { NotificationPermissionState } from '../services/notificationEngine';

interface RemindersViewProps {
  items: TimetableItem[];
  settings: AppSettings;
  notificationPermission: NotificationPermissionState;
  onRequestPermission: () => void;
  onTestNotification: () => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onEditItem: (item: TimetableItem) => void;
}

export const RemindersView: React.FC<RemindersViewProps> = ({
  items,
  settings,
  notificationPermission,
  onRequestPermission,
  onTestNotification,
  onUpdateSettings,
  onEditItem,
}) => {
  const recurringItems = items.filter((it) => it.recurrence !== 'none' || it.nudgeEveryMinutes > 0);

  return (
    <div className="space-y-6">
      {/* Device Alert Configuration */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Device Notifications & Celebration Alerts
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Receive device alerts before scheduled tasks, recurring nudges if a goal has not started, and celebratory notifications when you finish a task.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {notificationPermission === 'granted' ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <Check className="w-4 h-4" />
                Device Notifications Active
              </span>
            ) : (
              <button
                type="button"
                onClick={onRequestPermission}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                <BellRing className="w-3.5 h-3.5" />
                Enable Device Notifications
              </button>
            )}

            <button
              type="button"
              onClick={onTestNotification}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              Send Test Alert
            </button>
          </div>
        </div>

        <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            {settings.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
            <span>Play subtle chime on reminders and task completion</span>
          </label>
        </div>
      </div>

      {/* Recurring Rules Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Active Recurring Reminders & Nudges ({recurringItems.length})
          </h3>
        </div>

        {recurringItems.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No recurring rules configured yet. Edit any task or skill block to set Daily, Weekday, or Custom recurring reminders.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recurringItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Repeat className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {item.title}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className={KIND_META[item.kind].textClass}>
                      {KIND_META[item.kind].label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{RECURRENCE_LABELS[item.recurrence]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {item.startTime}–{item.endTime}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Alert {item.reminderMinutesBefore}m prior</span>
                    {item.nudgeEveryMinutes > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Nudge every {item.nudgeEveryMinutes}m if unstarted</span>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onEditItem(item)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Configure
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
