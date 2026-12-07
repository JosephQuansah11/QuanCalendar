export type ItemKind = 'event' | 'task' | 'skill' | 'break';

export type PriorityLevel = 'urgent' | 'high' | 'medium' | 'low';

export type ItemStatus = 'scheduled' | 'in_progress' | 'completed' | 'unmet';

export type RecurrenceRule = 'none' | 'daily' | 'weekdays' | 'weekly' | 'custom';

export type ActivityResourceType =
  | 'pdf_wps'
  | 'tutorial_video'
  | 'bible_reading'
  | 'code_lab'
  | 'break_rest'
  | 'general';

export type CalendarViewMode = 'week' | 'day' | 'month';

export type WorkspaceSection = 'timetable' | 'focus' | 'unmet' | 'reminders';

export interface ActivityTraceEntry {
  id: string;
  timestamp: string;
  event:
    | 'started'
    | 'file_opened'
    | 'external_app_focus'
    | 'returned_to_app'
    | 'checkpoint'
    | 'paused'
    | 'completed'
    | 'rescheduled';
  detail: string;
  durationSec?: number;
}

export interface GoogleSourceRef {
  kind: 'calendar' | 'task';
  id: string;
  taskListId?: string;
  htmlLink?: string;
  updated?: string;
}

export interface TimetableItem {
  id: string;
  googleSource?: GoogleSourceRef;
  title: string;
  description?: string;
  kind: ItemKind;
  priority: PriorityLevel;
  status: ItemStatus;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  recurrence: RecurrenceRule;
  customDays?: number[]; // 0 (Sun) - 6 (Sat)
  reminderMinutesBefore: number;
  nudgeEveryMinutes: number;
  resourceType?: ActivityResourceType;
  resourceName?: string;
  resourceUrl?: string;
  progressPercent: number;
  trackedSeconds: number;
  startedAt?: string;
  completedAt?: string;
  traces: ActivityTraceEntry[];
  location?: string;
  createdAt: string;
  updatedAt: string;
  dirtySync?: boolean;
}

export interface PendingGoogleMutation {
  id: string;
  itemId: string;
  action: 'upsert_event' | 'upsert_task' | 'complete_task' | 'delete_event' | 'delete_task';
  payload: TimetableItem;
  createdAt: string;
}

export interface AppSettings {
  soundEnabled: boolean;
  desktopNotificationsEnabled: boolean;
  defaultBreakMinutes: number;
  workdayStartHour: number;
  workdayEndHour: number;
  theme: 'light' | 'dark';
}

export interface InAppNotification {
  id: string;
  type: 'reminder' | 'celebration' | 'nudge' | 'sync' | 'info';
  title: string;
  message: string;
  itemId?: string;
  createdAt: string;
}
