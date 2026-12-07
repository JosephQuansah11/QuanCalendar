import { PriorityLevel, TimetableItem } from '../types';
import { formatDateISO } from './offlineStore';

interface GoogleCalendarEvent {
  id: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  updated?: string;
  status?: string;
  colorId?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  recurrence?: string[];
}

interface GoogleTaskList {
  id: string;
  title: string;
}

interface GoogleTaskItem {
  id: string;
  title?: string;
  notes?: string;
  due?: string;
  status?: 'needsAction' | 'completed';
  completed?: string;
  updated?: string;
  webViewLink?: string;
}

function parsePriorityFromText(text?: string): PriorityLevel {
  if (!text) return 'medium';
  const lower = text.toLowerCase();
  if (lower.includes('[p1]') || lower.includes('urgent')) return 'urgent';
  if (lower.includes('[p2]') || lower.includes('high priority')) return 'high';
  if (lower.includes('[p4]') || lower.includes('low priority')) return 'low';
  return 'medium';
}

function toHHmm(isoDateTime: string): string {
  const d = new Date(isoDateTime);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export async function fetchGoogleCalendarAndTasks(
  accessToken: string,
  existingItems: TimetableItem[]
): Promise<TimetableItem[]> {
  const existingByGoogleId = new Map<string, TimetableItem>();
  existingItems.forEach((item) => {
    if (item.googleSource) {
      existingByGoogleId.set(`${item.googleSource.kind}:${item.googleSource.id}`, item);
    }
  });

  const now = new Date();
  const timeMin = new Date(now);
  timeMin.setDate(now.getDate() - 14);
  const timeMax = new Date(now);
  timeMax.setDate(now.getDate() + 30);

  const calUrl = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
  calUrl.searchParams.set('singleEvents', 'true');
  calUrl.searchParams.set('orderBy', 'startTime');
  calUrl.searchParams.set('maxResults', '100');
  calUrl.searchParams.set('timeMin', timeMin.toISOString());
  calUrl.searchParams.set('timeMax', timeMax.toISOString());

  const calRes = await fetch(calUrl.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (calRes.status === 401) {
    throw new Error('AUTH_EXPIRED');
  }
  if (!calRes.ok) {
    const errText = await calRes.text();
    throw new Error(`Calendar sync failed (${calRes.status}): ${errText}`);
  }

  const calData = (await calRes.json()) as { items?: GoogleCalendarEvent[] };
  const syncedItems: TimetableItem[] = [];

  for (const ev of calData.items || []) {
    if (ev.status === 'cancelled') continue;
    const startRaw = ev.start?.dateTime || ev.start?.date;
    const endRaw = ev.end?.dateTime || ev.end?.date;
    if (!startRaw) continue;

    const isAllDay = !ev.start?.dateTime;
    const dateStr = isAllDay ? startRaw.slice(0, 10) : formatDateISO(new Date(startRaw));
    const startTime = isAllDay ? '09:00' : toHHmm(startRaw);
    const endTime = isAllDay ? '10:00' : endRaw ? toHHmm(endRaw) : '10:00';

    const prev = existingByGoogleId.get(`calendar:${ev.id}`);
    const nowIso = new Date().toISOString();

    syncedItems.push({
      id: prev?.id || `gcal-${ev.id}`,
      googleSource: {
        kind: 'calendar',
        id: ev.id,
        htmlLink: ev.htmlLink,
        updated: ev.updated,
      },
      title: ev.summary || 'Untitled Calendar Event',
      description: ev.description || prev?.description,
      location: ev.location,
      kind: prev?.kind || 'event',
      priority: prev?.priority || parsePriorityFromText(`${ev.summary} ${ev.description}`),
      status: prev?.status || 'scheduled',
      date: dateStr,
      startTime,
      endTime: endTime <= startTime ? '23:30' : endTime,
      recurrence: prev?.recurrence || 'none',
      reminderMinutesBefore: prev?.reminderMinutesBefore ?? 15,
      nudgeEveryMinutes: prev?.nudgeEveryMinutes ?? 0,
      resourceType: prev?.resourceType || 'general',
      resourceName: prev?.resourceName,
      resourceUrl: prev?.resourceUrl,
      progressPercent: prev?.progressPercent ?? 0,
      trackedSeconds: prev?.trackedSeconds ?? 0,
      startedAt: prev?.startedAt,
      completedAt: prev?.completedAt,
      traces: prev?.traces || [],
      createdAt: prev?.createdAt || nowIso,
      updatedAt: ev.updated || nowIso,
      dirtySync: false,
    });
  }

  // Fetch Google Task lists
  const listsRes = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (listsRes.status === 401) {
    throw new Error('AUTH_EXPIRED');
  }
  if (listsRes.ok) {
    const listsData = (await listsRes.json()) as { items?: GoogleTaskList[] };
    const lists = listsData.items || [];

    for (const list of lists.slice(0, 5)) {
      const tasksUrl = new URL(`https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(list.id)}/tasks`);
      tasksUrl.searchParams.set('showCompleted', 'true');
      tasksUrl.searchParams.set('showHidden', 'false');
      tasksUrl.searchParams.set('maxResults', '50');

      const tasksRes = await fetch(tasksUrl.toString(), {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!tasksRes.ok) continue;

      const tasksData = (await tasksRes.json()) as { items?: GoogleTaskItem[] };
      for (const task of tasksData.items || []) {
        if (!task.title) continue;
        const prev = existingByGoogleId.get(`task:${task.id}`);
        const dateStr = task.due
          ? task.due.slice(0, 10)
          : prev?.date || formatDateISO(now);
        const nowIso = new Date().toISOString();
        const isDone = task.status === 'completed';

        syncedItems.push({
          id: prev?.id || `gtask-${task.id}`,
          googleSource: {
            kind: 'task',
            id: task.id,
            taskListId: list.id,
            htmlLink: task.webViewLink,
            updated: task.updated,
          },
          title: task.title,
          description: task.notes || prev?.description,
          kind: prev?.kind || 'task',
          priority: prev?.priority || parsePriorityFromText(`${task.title} ${task.notes}`),
          status: isDone ? 'completed' : prev?.status === 'completed' ? 'scheduled' : prev?.status || 'scheduled',
          date: dateStr,
          startTime: prev?.startTime || '14:00',
          endTime: prev?.endTime || '15:00',
          recurrence: prev?.recurrence || 'none',
          reminderMinutesBefore: prev?.reminderMinutesBefore ?? 10,
          nudgeEveryMinutes: prev?.nudgeEveryMinutes ?? 15,
          resourceType: prev?.resourceType || 'general',
          resourceName: prev?.resourceName,
          resourceUrl: prev?.resourceUrl,
          progressPercent: isDone ? 100 : prev?.progressPercent ?? 0,
          trackedSeconds: prev?.trackedSeconds ?? 0,
          startedAt: prev?.startedAt,
          completedAt: isDone ? task.completed || prev?.completedAt || nowIso : undefined,
          traces: prev?.traces || [],
          createdAt: prev?.createdAt || nowIso,
          updatedAt: task.updated || nowIso,
          dirtySync: false,
        });
      }
    }
  }

  return syncedItems;
}

function buildIsoFromDateAndTime(date: string, time: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const dt = new Date(y, m - 1, d, hh, mm, 0, 0);
  return dt.toISOString();
}

export async function pushGoogleCalendarEvent(
  accessToken: string,
  item: TimetableItem
): Promise<TimetableItem> {
  const startIso = buildIsoFromDateAndTime(item.date, item.startTime);
  const endIso = buildIsoFromDateAndTime(item.date, item.endTime);

  const body = {
    summary: item.title,
    description: item.description || '',
    location: item.location || undefined,
    start: { dateTime: startIso },
    end: { dateTime: endIso },
  };

  const isUpdate = item.googleSource?.kind === 'calendar' && item.googleSource.id;
  const endpoint = isUpdate
    ? `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(item.googleSource!.id)}`
    : 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

  const res = await fetch(endpoint, {
    method: isUpdate ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (res.status === 401) throw new Error('AUTH_EXPIRED');
  if (!res.ok) {
    throw new Error(`Google Calendar update failed (${res.status})`);
  }
  const created = (await res.json()) as GoogleCalendarEvent;

  return {
    ...item,
    googleSource: {
      kind: 'calendar',
      id: created.id,
      htmlLink: created.htmlLink,
      updated: created.updated,
    },
    dirtySync: false,
  };
}

export async function pushGoogleTask(
  accessToken: string,
  item: TimetableItem
): Promise<TimetableItem> {
  let taskListId = item.googleSource?.taskListId;
  if (!taskListId) {
    const listsRes = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (listsRes.status === 401) throw new Error('AUTH_EXPIRED');
    const listsData = (await listsRes.json()) as { items?: GoogleTaskList[] };
    taskListId = listsData.items?.[0]?.id || '@default';
  }

  const isUpdate = item.googleSource?.kind === 'task' && item.googleSource.id;
  const endpoint = isUpdate
    ? `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(item.googleSource!.id)}`
    : `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks`;

  const body = {
    title: item.title,
    notes: item.description || '',
    due: `${item.date}T00:00:00.000Z`,
    status: item.status === 'completed' ? 'completed' : 'needsAction',
  };

  const res = await fetch(endpoint, {
    method: isUpdate ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (res.status === 401) throw new Error('AUTH_EXPIRED');
  if (!res.ok) {
    throw new Error(`Google Task update failed (${res.status})`);
  }

  const saved = (await res.json()) as GoogleTaskItem;
  return {
    ...item,
    googleSource: {
      kind: 'task',
      id: saved.id,
      taskListId,
      htmlLink: saved.webViewLink,
      updated: saved.updated,
    },
    dirtySync: false,
  };
}

export async function deleteGoogleItem(
  accessToken: string,
  item: TimetableItem
): Promise<void> {
  if (!item.googleSource) return;

  if (item.googleSource.kind === 'calendar') {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(item.googleSource.id)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (res.status === 401) throw new Error('AUTH_EXPIRED');
    if (!res.ok && res.status !== 404 && res.status !== 410) {
      throw new Error(`Failed to delete Google Calendar event (${res.status})`);
    }
  } else {
    const listId = item.googleSource.taskListId || '@default';
    const res = await fetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(item.googleSource.id)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (res.status === 401) throw new Error('AUTH_EXPIRED');
    if (!res.ok && res.status !== 404) {
      throw new Error(`Failed to delete Google Task (${res.status})`);
    }
  }
}
