import { AppSettings, PendingGoogleMutation, TimetableItem } from '../types';

const DB_NAME = 'cadence_timetable_db';
const DB_VERSION = 1;

const STORE_ITEMS = 'items';
const STORE_QUEUE = 'syncQueue';
const STORE_META = 'meta';

export const DEFAULT_SETTINGS: AppSettings = {
  soundEnabled: true,
  desktopNotificationsEnabled: true,
  defaultBreakMinutes: 15,
  workdayStartHour: 6,
  workdayEndHour: 23,
  theme: 'light',
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_ITEMS)) {
        db.createObjectStore(STORE_ITEMS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getAllItems(): Promise<TimetableItem[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ITEMS, 'readonly');
    const store = tx.objectStore(STORE_ITEMS);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function saveItem(item: TimetableItem): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ITEMS, 'readwrite');
    tx.objectStore(STORE_ITEMS).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveItemsBulk(items: TimetableItem[]): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ITEMS, 'readwrite');
    const store = tx.objectStore(STORE_ITEMS);
    items.forEach((item) => store.put(item));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteItemFromStore(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ITEMS, 'readwrite');
    tx.objectStore(STORE_ITEMS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPendingMutations(): Promise<PendingGoogleMutation[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readonly');
    const req = tx.objectStore(STORE_QUEUE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueMutation(mutation: PendingGoogleMutation): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).put(mutation);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function removeMutation(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getMeta<T>(key: string): Promise<T | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const req = tx.objectStore(STORE_META).get(key);
    req.onsuccess = () => resolve(req.result ? (req.result.value as T) : null);
    req.onerror = () => reject(req.error);
  });
}

export async function setMeta<T>(key: string, value: T): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put({ key, value });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildStarterRoutine(baseDate: Date = new Date()): TimetableItem[] {
  const today = formatDateISO(baseDate);
  const tomorrowDate = new Date(baseDate);
  tomorrowDate.setDate(baseDate.getDate() + 1);
  const tomorrow = formatDateISO(tomorrowDate);
  const nowIso = new Date().toISOString();

  // Compute an earlier unmet slot relative to current hour if possible
  const curHour = baseDate.getHours();
  const unmetStart = curHour >= 9 ? '07:00' : '06:00';
  const unmetEnd = curHour >= 9 ? '07:45' : '06:45';
  const activeStart = `${String(Math.min(20, Math.max(8, curHour))).padStart(2, '0')}:00`;
  const activeEnd = `${String(Math.min(21, Math.max(9, curHour + 1))).padStart(2, '0')}:00`;
  const breakStart = `${String(Math.min(21, Math.max(9, curHour + 1))).padStart(2, '0')}:00`;
  const breakEnd = `${String(Math.min(21, Math.max(9, curHour + 1))).padStart(2, '0')}:20`;
  const lateStart = `${String(Math.min(22, Math.max(10, curHour + 2))).padStart(2, '0')}:00`;
  const lateEnd = `${String(Math.min(23, Math.max(11, curHour + 3))).padStart(2, '0')}:00`;

  return [
    {
      id: 'local-bible-study',
      title: 'Morning Bible Reading & Reflection',
      description: 'Read Psalms & Proverbs chapter notes and capture key takeaways.',
      kind: 'skill',
      priority: 'high',
      status: curHour >= 9 ? 'unmet' : 'scheduled',
      date: today,
      startTime: unmetStart,
      endTime: unmetEnd,
      recurrence: 'daily',
      reminderMinutesBefore: 10,
      nudgeEveryMinutes: 15,
      resourceType: 'bible_reading',
      resourceName: 'Daily Scripture Plan · Psalms 23 & Proverbs 3',
      resourceUrl: 'https://www.biblegateway.com/passage/?search=Psalm+23&version=NIV',
      progressPercent: 0,
      trackedSeconds: 0,
      traces: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'local-data-ai-pdf',
      title: 'Data & AI Foundations PDF Study',
      description: 'Open Data & AI curriculum PDF in WPS Office or built-in reader and summarize vector embeddings.',
      kind: 'skill',
      priority: 'urgent',
      status: 'scheduled',
      date: today,
      startTime: activeStart,
      endTime: activeEnd,
      recurrence: 'weekdays',
      reminderMinutesBefore: 5,
      nudgeEveryMinutes: 10,
      resourceType: 'pdf_wps',
      resourceName: 'Data_and_AI_Module_04.pdf (WPS Office)',
      progressPercent: 25,
      trackedSeconds: 900,
      traces: [
        {
          id: 'trace-init-1',
          timestamp: nowIso,
          event: 'checkpoint',
          detail: 'Reviewed sections 1–2 (25% complete)',
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'local-recovery-break',
      title: 'Mindful Break & Hydration',
      description: 'Step away from screens, stretch, and hydrate before afternoon sprint.',
      kind: 'break',
      priority: 'low',
      status: 'scheduled',
      date: today,
      startTime: breakStart,
      endTime: breakEnd,
      recurrence: 'daily',
      reminderMinutesBefore: 0,
      nudgeEveryMinutes: 0,
      resourceType: 'break_rest',
      resourceName: '20-Min Recovery Timer',
      progressPercent: 0,
      trackedSeconds: 0,
      traces: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'local-tutorial-build',
      title: 'Watch PyTorch & LLM Engineering Tutorial',
      description: 'Follow hands-on video tutorial on fine-tuning and evaluation pipelines.',
      kind: 'task',
      priority: 'high',
      status: 'scheduled',
      date: today,
      startTime: lateStart,
      endTime: lateEnd,
      recurrence: 'none',
      reminderMinutesBefore: 15,
      nudgeEveryMinutes: 15,
      resourceType: 'tutorial_video',
      resourceName: 'Applied AI Engineering Video Series · Ep 4',
      resourceUrl: 'https://www.youtube.com/results?search_query=LLM+engineering+tutorial',
      progressPercent: 0,
      trackedSeconds: 0,
      traces: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'local-sync-review',
      title: 'Weekly Architecture & Goal Check-In',
      description: 'Review weekly goals, prioritize backlog tasks, and verify calendar blocks.',
      kind: 'event',
      priority: 'medium',
      status: 'scheduled',
      date: tomorrow,
      startTime: '10:00',
      endTime: '11:00',
      recurrence: 'weekly',
      reminderMinutesBefore: 15,
      nudgeEveryMinutes: 0,
      resourceType: 'general',
      location: 'Desk Workspace',
      progressPercent: 0,
      trackedSeconds: 0,
      traces: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}
