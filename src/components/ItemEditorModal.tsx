import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  ActivityResourceType,
  ItemKind,
  PriorityLevel,
  RecurrenceRule,
  TimetableItem,
} from '../types';
import { formatDateISO } from '../services/offlineStore';

interface ItemEditorModalProps {
  isOpen: boolean;
  initialItem?: TimetableItem | null;
  defaultSlot?: { date: string; startTime: string } | null;
  googleConnected: boolean;
  onClose: () => void;
  onSave: (item: TimetableItem, syncToGoogle: boolean) => void;
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const ItemEditorModal: React.FC<ItemEditorModalProps> = ({
  isOpen,
  initialItem,
  defaultSlot,
  googleConnected,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState<ItemKind>('task');
  const [priority, setPriority] = useState<PriorityLevel>('high');
  const [date, setDate] = useState(formatDateISO(new Date()));
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [recurrence, setRecurrence] = useState<RecurrenceRule>('none');
  const [customDays, setCustomDays] = useState<number[]>([1, 3, 5]);
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState(10);
  const [nudgeEveryMinutes, setNudgeEveryMinutes] = useState(15);
  const [resourceType, setResourceType] = useState<ActivityResourceType>('general');
  const [resourceName, setResourceName] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');
  const [syncToGoogle, setSyncToGoogle] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialItem) {
      setTitle(initialItem.title);
      setDescription(initialItem.description || '');
      setKind(initialItem.kind);
      setPriority(initialItem.priority);
      setDate(initialItem.date);
      setStartTime(initialItem.startTime);
      setEndTime(initialItem.endTime);
      setRecurrence(initialItem.recurrence);
      setCustomDays(initialItem.customDays || [1, 3, 5]);
      setReminderMinutesBefore(initialItem.reminderMinutesBefore);
      setNudgeEveryMinutes(initialItem.nudgeEveryMinutes);
      setResourceType(initialItem.resourceType || 'general');
      setResourceName(initialItem.resourceName || '');
      setResourceUrl(initialItem.resourceUrl || '');
      setSyncToGoogle(!!initialItem.googleSource);
    } else {
      setTitle('');
      setDescription('');
      setKind('task');
      setPriority('high');
      setDate(defaultSlot?.date || formatDateISO(new Date()));
      const st = defaultSlot?.startTime || '09:00';
      setStartTime(st);
      const [h, m] = st.split(':').map(Number);
      const endH = Math.min(23, h + 1);
      setEndTime(`${String(endH).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
      setRecurrence('none');
      setCustomDays([1, 3, 5]);
      setReminderMinutesBefore(10);
      setNudgeEveryMinutes(15);
      setResourceType('general');
      setResourceName('');
      setResourceUrl('');
      setSyncToGoogle(googleConnected);
    }
  }, [isOpen, initialItem, defaultSlot, googleConnected]);

  if (!isOpen) return null;

  const toggleDay = (d: number) => {
    setCustomDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const nowIso = new Date().toISOString();
    const saved: TimetableItem = {
      id: initialItem?.id || `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      googleSource: initialItem?.googleSource,
      title: title.trim(),
      description: description.trim() || undefined,
      kind,
      priority,
      status: initialItem?.status || 'scheduled',
      date,
      startTime,
      endTime: endTime <= startTime ? startTime : endTime,
      recurrence,
      customDays: recurrence === 'custom' ? customDays : undefined,
      reminderMinutesBefore,
      nudgeEveryMinutes,
      resourceType,
      resourceName: resourceName.trim() || undefined,
      resourceUrl: resourceUrl.trim() || undefined,
      progressPercent: initialItem?.progressPercent ?? 0,
      trackedSeconds: initialItem?.trackedSeconds ?? 0,
      startedAt: initialItem?.startedAt,
      completedAt: initialItem?.completedAt,
      traces: initialItem?.traces || [],
      location: initialItem?.location,
      createdAt: initialItem?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    onSave(saved, syncToGoogle);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {initialItem ? 'Edit Timetable Block' : 'Schedule Task, Event, or Study Goal'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Read Data & AI PDF in WPS Office, Morning Bible Study"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Category & Color Code
              </label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as ItemKind)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="event">Event (Indigo · Calendar)</option>
                <option value="task">Task (Teal · Deliverable)</option>
                <option value="skill">Skill & Study (Amber · Learning)</option>
                <option value="break">Break & Rest (Slate · Recovery)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Priority Level
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="urgent">P1 · Urgent</option>
                <option value="high">P2 · High</option>
                <option value="medium">P3 · Medium</option>
                <option value="low">P4 · Low</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Start Time
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                End Time
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Recurring Reminders */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Recurring Schedule & Device Reminders
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Repeat Pattern
                </label>
                <select
                  value={recurrence}
                  onChange={(e) => setRecurrence(e.target.value as RecurrenceRule)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                >
                  <option value="none">One-time</option>
                  <option value="daily">Daily</option>
                  <option value="weekdays">Weekdays (Mon–Fri)</option>
                  <option value="weekly">Weekly</option>
                  <option value="custom">Custom Days</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Lead Reminder
                </label>
                <select
                  value={reminderMinutesBefore}
                  onChange={(e) => setReminderMinutesBefore(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                >
                  <option value={0}>At start time</option>
                  <option value={5}>5 min before</option>
                  <option value={10}>10 min before</option>
                  <option value={15}>15 min before</option>
                  <option value={30}>30 min before</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Repeat Nudge if Unstarted
                </label>
                <select
                  value={nudgeEveryMinutes}
                  onChange={(e) => setNudgeEveryMinutes(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                >
                  <option value={0}>Off</option>
                  <option value={10}>Every 10 min</option>
                  <option value={15}>Every 15 min</option>
                  <option value={30}>Every 30 min</option>
                </select>
              </div>
            </div>

            {recurrence === 'custom' && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {WEEKDAY_LABELS.map((lbl, idx) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      customDays.includes(idx)
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Activity Target Resource */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Activity & Goal Trace Target
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Activity Type
                </label>
                <select
                  value={resourceType}
                  onChange={(e) => setResourceType(e.target.value as ActivityResourceType)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                >
                  <option value="general">General Work</option>
                  <option value="pdf_wps">PDF / WPS Office Document</option>
                  <option value="bible_reading">Bible Reading & Study</option>
                  <option value="tutorial_video">Video Tutorial / Course</option>
                  <option value="code_lab">Coding / Data & AI Lab</option>
                  <option value="break_rest">Break & Recovery Time</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  File or Material Name
                </label>
                <input
                  type="text"
                  value={resourceName}
                  onChange={(e) => setResourceName(e.target.value)}
                  placeholder="e.g., Data_and_AI_Unit3.pdf"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                Optional Resource Link (Tutorial URL, Bible Passage, or Doc Link)
              </label>
              <input
                type="url"
                value={resourceUrl}
                onChange={(e) => setResourceUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Notes
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Specific milestone or chapter target..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {googleConnected && (
            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={syncToGoogle}
                onChange={(e) => setSyncToGoogle(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>
                Sync to Google {kind === 'event' ? 'Calendar' : 'Tasks'} (prompts confirmation)
              </span>
            </label>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              {initialItem ? 'Save Changes' : 'Add to Timetable'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
