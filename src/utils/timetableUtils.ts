import { ItemKind, PriorityLevel, RecurrenceRule, TimetableItem } from '../types';
import { formatDateISO } from '../services/offlineStore';

export const KIND_META: Record<
  ItemKind,
  {
    label: string;
    cardClass: string;
    dotClass: string;
    textClass: string;
  }
> = {
  event: {
    label: 'Event',
    cardClass:
      'bg-indigo-50/90 dark:bg-indigo-950/45 border-indigo-200/90 dark:border-indigo-800/80 text-indigo-950 dark:text-indigo-100 hover:border-indigo-300 dark:hover:border-indigo-700',
    dotClass: 'bg-indigo-600 dark:bg-indigo-400',
    textClass: 'text-indigo-700 dark:text-indigo-300',
  },
  task: {
    label: 'Task',
    cardClass:
      'bg-teal-50/90 dark:bg-teal-950/45 border-teal-200/90 dark:border-teal-800/80 text-teal-950 dark:text-teal-100 hover:border-teal-300 dark:hover:border-teal-700',
    dotClass: 'bg-teal-600 dark:bg-teal-400',
    textClass: 'text-teal-700 dark:text-teal-300',
  },
  skill: {
    label: 'Skill & Study',
    cardClass:
      'bg-amber-50/90 dark:bg-amber-950/45 border-amber-200/90 dark:border-amber-800/80 text-amber-950 dark:text-amber-100 hover:border-amber-300 dark:hover:border-amber-700',
    dotClass: 'bg-amber-600 dark:bg-amber-400',
    textClass: 'text-amber-700 dark:text-amber-300',
  },
  break: {
    label: 'Break',
    cardClass:
      'bg-slate-100/90 dark:bg-slate-800/60 border-dashed border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600',
    dotClass: 'bg-slate-500 dark:bg-slate-400',
    textClass: 'text-slate-600 dark:text-slate-400',
  },
};

export const PRIORITY_META: Record<
  PriorityLevel,
  {
    code: string;
    label: string;
    textClass: string;
    order: number;
  }
> = {
  urgent: {
    code: 'P1',
    label: 'Urgent',
    textClass: 'text-red-600 dark:text-red-400 font-semibold',
    order: 0,
  },
  high: {
    code: 'P2',
    label: 'High',
    textClass: 'text-amber-700 dark:text-amber-400 font-semibold',
    order: 1,
  },
  medium: {
    code: 'P3',
    label: 'Medium',
    textClass: 'text-slate-600 dark:text-slate-400 font-medium',
    order: 2,
  },
  low: {
    code: 'P4',
    label: 'Low',
    textClass: 'text-slate-400 dark:text-slate-500 font-normal',
    order: 3,
  },
};

export const RECURRENCE_LABELS: Record<RecurrenceRule, string> = {
  none: 'One-time',
  daily: 'Daily',
  weekdays: 'Weekdays',
  weekly: 'Weekly',
  custom: 'Custom days',
};

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getDurationMinutes(item: TimetableItem): number {
  const diff = timeToMinutes(item.endTime) - timeToMinutes(item.startTime);
  return Math.max(15, diff);
}

export function getWeekDates(anchor: Date): Date[] {
  const start = new Date(anchor);
  const day = start.getDay(); // 0=Sun
  const diffToMonday = day === 0 ? -6 : 1 - day;
  start.setDate(start.getDate() + diffToMonday);
  const days: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    days.push(d);
  }
  return days;
}

export function getMonthGridDates(anchor: Date): Date[] {
  const firstOfMonth = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const startDay = firstOfMonth.getDay();
  const offset = startDay === 0 ? 6 : startDay - 1; // Monday-start grid
  const gridStart = new Date(firstOfMonth);
  gridStart.setDate(firstOfMonth.getDate() - offset);

  const cells: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    cells.push(d);
  }
  return cells;
}

export function doesItemOccurOnDate(item: TimetableItem, targetDateISO: string): boolean {
  if (item.date === targetDateISO) return true;
  if (item.recurrence === 'none') return false;
  if (targetDateISO < item.date) return false;

  const [y, m, d] = targetDateISO.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const dayOfWeek = target.getDay();

  if (item.recurrence === 'daily') return true;
  if (item.recurrence === 'weekdays') return dayOfWeek >= 1 && dayOfWeek <= 5;
  if (item.recurrence === 'weekly') {
    const [iy, im, id] = item.date.split('-').map(Number);
    const origin = new Date(iy, im - 1, id);
    return origin.getDay() === dayOfWeek;
  }
  if (item.recurrence === 'custom' && item.customDays && item.customDays.length > 0) {
    return item.customDays.includes(dayOfWeek);
  }
  return false;
}

export function isItemUnmetNow(item: TimetableItem, now: Date = new Date()): boolean {
  if (item.status === 'completed' || item.status === 'in_progress') return false;
  if (item.status === 'unmet') return true;
  const todayISO = formatDateISO(now);
  if (item.date < todayISO) return true;
  if (item.date === todayISO) {
    const nowMins = now.getHours() * 60 + now.getMinutes();
    if (timeToMinutes(item.endTime) < nowMins) {
      return true;
    }
  }
  return false;
}

export function findNextFreeSlot(
  items: TimetableItem[],
  startFromDate: Date,
  durationMinutes: number,
  workStartHour = 7,
  workEndHour = 22
): { date: string; startTime: string; endTime: string } {
  const now = new Date();
  for (let dayOffset = 0; dayOffset < 14; dayOffset++) {
    const candidate = new Date(startFromDate);
    candidate.setDate(startFromDate.getDate() + dayOffset);
    const dateISO = formatDateISO(candidate);
    const isToday = dateISO === formatDateISO(now);

    const dayItems = items
      .filter((it) => doesItemOccurOnDate(it, dateISO) && it.status !== 'completed')
      .map((it) => ({
        start: timeToMinutes(it.startTime),
        end: timeToMinutes(it.endTime),
      }))
      .sort((a, b) => a.start - b.start);

    const minStart = isToday
      ? Math.max(workStartHour * 60, Math.ceil((now.getHours() * 60 + now.getMinutes() + 10) / 15) * 15)
      : workStartHour * 60;

    let cursor = minStart;
    const limit = workEndHour * 60;

    for (const block of dayItems) {
      if (cursor + durationMinutes <= block.start) {
        return {
          date: dateISO,
          startTime: minutesToTime(cursor),
          endTime: minutesToTime(cursor + durationMinutes),
        };
      }
      cursor = Math.max(cursor, block.end);
    }

    if (cursor + durationMinutes <= limit) {
      return {
        date: dateISO,
        startTime: minutesToTime(cursor),
        endTime: minutesToTime(cursor + durationMinutes),
      };
    }
  }

  const fallback = formatDateISO(startFromDate);
  return {
    date: fallback,
    startTime: '18:00',
    endTime: minutesToTime(18 * 60 + durationMinutes),
  };
}
