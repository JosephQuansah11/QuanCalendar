import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { User } from 'firebase/auth';
import {
  Activity,
  AlertCircle,
  Bell,
  BellRing,
  Calendar,
  CheckCircle2,
  LogOut,
  Menu,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import {
  AppSettings,
  CalendarViewMode,
  InAppNotification,
  ItemKind,
  PriorityLevel,
  TimetableItem,
  WorkspaceSection,
} from './types';
import {
  DEFAULT_SETTINGS,
  buildStarterRoutine,
  deleteItemFromStore,
  enqueueMutation,
  formatDateISO,
  getAllItems,
  getMeta,
  getPendingMutations,
  removeMutation,
  saveItem,
  saveItemsBulk,
  setMeta,
} from './services/offlineStore';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleAuth';
import {
  deleteGoogleItem,
  fetchGoogleCalendarAndTasks,
  pushGoogleCalendarEvent,
  pushGoogleTask,
} from './services/googleSync';
import {
  NotificationPermissionState,
  buildCompletionCongratsMessage,
  formatDuration,
  getNotificationPermission,
  requestDeviceNotificationPermission,
  sendDeviceNotification,
} from './services/notificationEngine';
import {
  doesItemOccurOnDate,
  getDurationMinutes,
  isItemUnmetNow,
  minutesToTime,
  timeToMinutes,
} from './utils/timetableUtils';
import { useOnlineStatus } from './hooks/usePWA';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import {
  ConfirmGoogleSyncModal,
  PendingConfirmationRequest,
} from './components/ConfirmGoogleSyncModal';
import { CalendarView } from './components/CalendarView';
import { ItemEditorModal } from './components/ItemEditorModal';
import { ItemDetailDrawer } from './components/ItemDetailDrawer';
import { SwapRescheduleModal } from './components/SwapRescheduleModal';
import { FocusTrackerView } from './components/FocusTrackerView';
import { UnmetTasksView } from './components/UnmetTasksView';
import { RemindersView } from './components/RemindersView';

export default function App() {
  const isOnline = useOnlineStatus();

  const [items, setItems] = useState<TimetableItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [pendingQueueCount, setPendingQueueCount] = useState(0);

  // Navigation & UI state
  const [section, setSection] = useState<WorkspaceSection>('timetable');
  const [viewMode, setViewMode] = useState<CalendarViewMode>('week');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [filterKind, setFilterKind] = useState<ItemKind | 'all'>('all');
  const [filterPriority, setFilterPriority] = useState<PriorityLevel | 'all'>('all');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Modals & Drawers
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TimetableItem | null>(null);
  const [defaultSlot, setDefaultSlot] = useState<{ date: string; startTime: string } | null>(null);
  const [swapTargetItem, setSwapTargetItem] = useState<TimetableItem | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<PendingConfirmationRequest | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Google Auth & Sync state
  const [user, setUser] = useState<User | null>(null);
  const [hasOAuthToken, setHasOAuthToken] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Focus & Activity Trace state
  const [activeFocusItemId, setActiveFocusItemId] = useState<string | null>(null);
  const [externalAppActiveSince, setExternalAppActiveSince] = useState<number | null>(null);
  const [openedFilePreview, setOpenedFilePreview] = useState<{
    name: string;
    url: string;
    type: string;
  } | null>(null);

  // Notifications
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermissionState>(() => getNotificationPermission());
  const [toasts, setToasts] = useState<InAppNotification[]>([]);
  const firedAlertsRef = useRef<Set<string>>(new Set());
  const activeFocusItemRef = useRef<string | null>(null);
  activeFocusItemRef.current = activeFocusItemId;

  const pushToast = useCallback(
    (toast: Omit<InAppNotification, 'id' | 'createdAt'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const entry: InAppNotification = {
        ...toast,
        id,
        createdAt: new Date().toISOString(),
      };
      setToasts((prev) => [entry, ...prev].slice(0, 4));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 6500);
    },
    []
  );

  // Apply theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Initial load from IndexedDB (offline-first)
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [storedItems, storedSettings, seededFlag, queue, syncedTime] = await Promise.all([
          getAllItems(),
          getMeta<AppSettings>('settings'),
          getMeta<boolean>('seeded_v1'),
          getPendingMutations(),
          getMeta<string>('lastSyncedAt'),
        ]);

        if (!mounted) return;
        if (storedSettings) setSettings({ ...DEFAULT_SETTINGS, ...storedSettings });
        setPendingQueueCount(queue.length);
        if (syncedTime) setLastSyncedAt(syncedTime);

        if (storedItems.length === 0 && !seededFlag) {
          const starter = buildStarterRoutine(new Date());
          await saveItemsBulk(starter);
          await setMeta('seeded_v1', true);
          setItems(starter);
        } else {
          setItems(storedItems);
        }
      } catch (err) {
        console.error('Failed to load offline store:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = initAuth(
      (firebaseUser, token) => {
        setUser(firebaseUser);
        setHasOAuthToken(!!token);
      },
      () => {
        setUser(null);
        setHasOAuthToken(false);
      }
    );
    return () => unsub();
  }, []);

  const syncWithGoogle = useCallback(
    async (explicitToken?: string) => {
      const token = explicitToken || (await getAccessToken());
      if (!token) {
        setHasOAuthToken(false);
        return;
      }
      if (!navigator.onLine) {
        pushToast({
          type: 'info',
          title: 'Offline Mode',
          message: 'Saved locally. Google sync will resume once your connection returns.',
        });
        return;
      }

      setIsSyncing(true);
      try {
        // Flush any queued offline mutations first
        const queue = await getPendingMutations();
        for (const mut of queue) {
          if (mut.action === 'upsert_event') {
            await pushGoogleCalendarEvent(token, mut.payload);
          } else if (mut.action === 'upsert_task' || mut.action === 'complete_task') {
            await pushGoogleTask(token, mut.payload);
          } else if (mut.action === 'delete_event' || mut.action === 'delete_task') {
            await deleteGoogleItem(token, mut.payload);
          }
          await removeMutation(mut.id);
        }
        setPendingQueueCount(0);

        const current = await getAllItems();
        const remoteMerged = await fetchGoogleCalendarAndTasks(token, current);

        // Merge: keep local-only items + remote synced items
        const localOnly = current.filter((it) => !it.googleSource);
        const combined = [...localOnly, ...remoteMerged];
        await saveItemsBulk(remoteMerged);
        setItems(combined);

        const nowStr = new Date().toISOString();
        setLastSyncedAt(nowStr);
        await setMeta('lastSyncedAt', nowStr);

        pushToast({
          type: 'sync',
          title: 'Google Calendar & Tasks Synced',
          message: `Synced ${remoteMerged.length} item(s) from your Google account.`,
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Sync failed';
        if (msg === 'AUTH_EXPIRED') {
          clearAccessToken();
          setHasOAuthToken(false);
          pushToast({
            type: 'info',
            title: 'Session Refreshed Needed',
            message: 'Please click Sign in with Google to re-authorize Calendar & Tasks sync.',
          });
        } else {
          pushToast({
            type: 'info',
            title: 'Sync Notice',
            message: msg,
          });
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [pushToast]
  );

  // Auto-flush offline queue when returning online
  useEffect(() => {
    if (isOnline && hasOAuthToken && pendingQueueCount > 0) {
      syncWithGoogle();
    }
  }, [isOnline, hasOAuthToken, pendingQueueCount, syncWithGoogle]);

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setHasOAuthToken(true);
      await syncWithGoogle(result.accessToken);
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      pushToast({
        type: 'info',
        title: 'Sign-In Cancelled or Blocked',
        message: 'Allow the Google popup to connect Calendar and Tasks.',
      });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setHasOAuthToken(false);
    pushToast({
      type: 'info',
      title: 'Signed Out',
      message: 'Your offline timetable remains available locally.',
    });
  };

  const updateSettings = async (partial: Partial<AppSettings>) => {
    const next = { ...settings, ...partial };
    setSettings(next);
    await setMeta('settings', next);
  };

  // Persist single item helper
  const persistLocalItem = useCallback(async (updated: TimetableItem) => {
    setItems((prev) => {
      const exists = prev.some((i) => i.id === updated.id);
      return exists ? prev.map((i) => (i.id === updated.id ? updated : i)) : [...prev, updated];
    });
    await saveItem(updated);
  }, []);

  // Push or queue Google mutation
  const executeGoogleMutation = useCallback(
    async (
      item: TimetableItem,
      action: 'upsert_event' | 'upsert_task' | 'complete_task' | 'delete_event' | 'delete_task'
    ) => {
      const token = await getAccessToken();
      if (!navigator.onLine || !token) {
        await enqueueMutation({
          id: `mut-${Date.now()}-${item.id}`,
          itemId: item.id,
          action,
          payload: item,
          createdAt: new Date().toISOString(),
        });
        const q = await getPendingMutations();
        setPendingQueueCount(q.length);
        return item;
      }

      if (action === 'upsert_event') {
        const synced = await pushGoogleCalendarEvent(token, item);
        await persistLocalItem(synced);
        return synced;
      }
      if (action === 'upsert_task' || action === 'complete_task') {
        const synced = await pushGoogleTask(token, item);
        await persistLocalItem(synced);
        return synced;
      }
      if (action === 'delete_event' || action === 'delete_task') {
        await deleteGoogleItem(token, item);
        return item;
      }
      return item;
    },
    [persistLocalItem]
  );

  // Save created or edited item (with confirmation gate when syncing to Google)
  const handleSaveItem = async (saved: TimetableItem, syncToGoogle: boolean) => {
    setEditorOpen(false);
    setEditingItem(null);
    setDefaultSlot(null);

    if (!syncToGoogle || !hasOAuthToken) {
      await persistLocalItem(saved);
      pushToast({
        type: 'info',
        title: 'Timetable Updated',
        message: `"${saved.title}" saved locally.`,
      });
      return;
    }

    const isEvent = saved.googleSource?.kind === 'calendar' || saved.kind === 'event';
    const action = isEvent ? 'upsert_event' : 'upsert_task';
    const googleTargetName = isEvent ? 'Google Calendar' : 'Google Tasks';

    setConfirmRequest({
      title: `Sync "${saved.title}" to ${googleTargetName}?`,
      description: `This will ${
        saved.googleSource ? 'update' : 'create'
      } this item on your ${googleTargetName} for ${saved.date} (${saved.startTime}–${saved.endTime}).`,
      confirmLabel: `Sync to ${googleTargetName}`,
      onLocalOnly: async () => {
        setConfirmBusy(true);
        try {
          await persistLocalItem(saved);
          setConfirmRequest(null);
        } finally {
          setConfirmBusy(false);
        }
      },
      onConfirmSyncToGoogle: async () => {
        setConfirmBusy(true);
        try {
          await persistLocalItem(saved);
          await executeGoogleMutation(saved, action);
          pushToast({
            type: 'sync',
            title: `Synced to ${googleTargetName}`,
            message: `"${saved.title}" is now updated on your Google account.`,
          });
          setConfirmRequest(null);
        } catch (err) {
          pushToast({
            type: 'info',
            title: 'Google Sync Queued',
            message: err instanceof Error ? err.message : 'Saved locally.',
          });
          setConfirmRequest(null);
        } finally {
          setConfirmBusy(false);
        }
      },
    });
  };

  // Delete item (with confirmation gate if synced with Google)
  const handleDeleteItem = (item: TimetableItem) => {
    if (activeFocusItemId === item.id) {
      setActiveFocusItemId(null);
    }
    if (selectedItemId === item.id) {
      setSelectedItemId(null);
    }

    if (item.googleSource && hasOAuthToken) {
      const target = item.googleSource.kind === 'calendar' ? 'Google Calendar' : 'Google Tasks';
      setConfirmRequest({
        title: `Delete "${item.title}" from ${target}?`,
        description: `This action will permanently remove "${item.title}" from both Cadence and your ${target}.`,
        confirmLabel: `Delete from ${target}`,
        isDestructive: true,
        onLocalOnly: async () => {
          setConfirmBusy(true);
          try {
            await deleteItemFromStore(item.id);
            setItems((prev) => prev.filter((i) => i.id !== item.id));
            setConfirmRequest(null);
          } finally {
            setConfirmBusy(false);
          }
        },
        onConfirmSyncToGoogle: async () => {
          setConfirmBusy(true);
          try {
            await executeGoogleMutation(
              item,
              item.googleSource?.kind === 'calendar' ? 'delete_event' : 'delete_task'
            );
            await deleteItemFromStore(item.id);
            setItems((prev) => prev.filter((i) => i.id !== item.id));
            setConfirmRequest(null);
          } finally {
            setConfirmBusy(false);
          }
        },
      });
    } else {
      deleteItemFromStore(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    }
  };

  // Start focus tracking on a goal
  const handleStartFocus = useCallback(
    async (item: TimetableItem, customDetail?: string) => {
      const nowIso = new Date().toISOString();
      const updated: TimetableItem = {
        ...item,
        status: 'in_progress',
        startedAt: item.startedAt || nowIso,
        updatedAt: nowIso,
        traces: [
          ...item.traces,
          {
            id: `tr-${Date.now()}`,
            timestamp: nowIso,
            event: customDetail ? 'file_opened' : 'started',
            detail: customDetail || `Started focus session (${item.resourceName || item.kind})`,
          },
        ],
      };
      setActiveFocusItemId(item.id);
      await persistLocalItem(updated);
      pushToast({
        type: 'info',
        title: 'Focus Trace Active',
        message: `Tracking progress for "${item.title}".`,
      });
    },
    [persistLocalItem, pushToast]
  );

  // Pause focus tracking
  const handlePauseFocus = useCallback(
    async (item: TimetableItem) => {
      const nowIso = new Date().toISOString();
      const updated: TimetableItem = {
        ...item,
        status: 'scheduled',
        updatedAt: nowIso,
        traces: [
          ...item.traces,
          {
            id: `tr-${Date.now()}`,
            timestamp: nowIso,
            event: 'paused',
            detail: `Paused focus (${formatDuration(item.trackedSeconds)} logged total)`,
          },
        ],
      };
      setActiveFocusItemId(null);
      setExternalAppActiveSince(null);
      await persistLocalItem(updated);
    },
    [persistLocalItem]
  );

  // Update progress slider or checkpoint
  const handleUpdateProgress = useCallback(
    async (item: TimetableItem, progressPercent: number, note?: string) => {
      const nowIso = new Date().toISOString();
      const updated: TimetableItem = {
        ...item,
        progressPercent,
        updatedAt: nowIso,
        traces: note
          ? [
              ...item.traces,
              {
                id: `tr-${Date.now()}`,
                timestamp: nowIso,
                event: 'checkpoint',
                detail: `${note} (${progressPercent}%)`,
              },
            ]
          : item.traces,
      };
      await persistLocalItem(updated);
    },
    [persistLocalItem]
  );

  // Attach and open local PDF/document (e.g., WPS Office Data & AI PDF)
  const handleAttachLocalFile = useCallback(
    async (item: TimetableItem, file: File) => {
      const url = URL.createObjectURL(file);
      setOpenedFilePreview({ name: file.name, url, type: file.type });

      const nowIso = new Date().toISOString();
      const updated: TimetableItem = {
        ...item,
        status: 'in_progress',
        resourceType: file.name.toLowerCase().endsWith('.pdf') ? 'pdf_wps' : item.resourceType,
        resourceName: file.name,
        startedAt: item.startedAt || nowIso,
        updatedAt: nowIso,
        traces: [
          ...item.traces,
          {
            id: `tr-${Date.now()}`,
            timestamp: nowIso,
            event: 'file_opened',
            detail: `Opened local file "${file.name}" (${Math.max(1, Math.round(file.size / 1024))} KB)`,
          },
        ],
      };
      setActiveFocusItemId(item.id);
      await persistLocalItem(updated);
      pushToast({
        type: 'info',
        title: 'Document Verified & Tracking',
        message: `Opened "${file.name}". Focus timer is running.`,
      });
    },
    [persistLocalItem, pushToast]
  );

  // Complete task + Congratulate via device notification + toast!
  const handleCompleteItem = useCallback(
    async (item: TimetableItem) => {
      const nowIso = new Date().toISOString();
      const completed: TimetableItem = {
        ...item,
        status: 'completed',
        progressPercent: 100,
        completedAt: nowIso,
        updatedAt: nowIso,
        traces: [
          ...item.traces,
          {
            id: `tr-${Date.now()}`,
            timestamp: nowIso,
            event: 'completed',
            detail: `Completed task (${formatDuration(item.trackedSeconds)} focused)`,
          },
        ],
      };

      if (activeFocusItemId === item.id) {
        setActiveFocusItemId(null);
        setExternalAppActiveSince(null);
      }

      const congrats = buildCompletionCongratsMessage(completed);
      const notifyCompletion = async () => {
        pushToast({
          type: 'celebration',
          title: congrats.title,
          message: congrats.body,
          itemId: completed.id,
        });
        await sendDeviceNotification({
          title: congrats.title,
          body: congrats.body,
          tag: `complete-${completed.id}`,
          sound: settings.soundEnabled,
          type: 'celebration',
        });
      };

      if (completed.googleSource && hasOAuthToken) {
        const target = completed.googleSource.kind === 'calendar' ? 'Google Calendar' : 'Google Tasks';
        const action = completed.googleSource.kind === 'calendar' ? 'upsert_event' : 'complete_task';
        setConfirmRequest({
          title: `Mark "${completed.title}" complete on ${target}?`,
          description: `Syncing completion will update your ${target} record as finished.`,
          confirmLabel: `Complete & Sync`,
          onLocalOnly: async () => {
            setConfirmBusy(true);
            try {
              await persistLocalItem(completed);
              await notifyCompletion();
              setConfirmRequest(null);
            } finally {
              setConfirmBusy(false);
            }
          },
          onConfirmSyncToGoogle: async () => {
            setConfirmBusy(true);
            try {
              await persistLocalItem(completed);
              await executeGoogleMutation(completed, action);
              await notifyCompletion();
              setConfirmRequest(null);
            } finally {
              setConfirmBusy(false);
            }
          },
        });
      } else {
        await persistLocalItem(completed);
        await notifyCompletion();
      }
    },
    [
      activeFocusItemId,
      executeGoogleMutation,
      hasOAuthToken,
      persistLocalItem,
      pushToast,
      settings.soundEnabled,
    ]
  );

  // Reschedule / Move slot (drag-drop or unmet recovery)
  const handleMoveItemSlot = useCallback(
    async (itemId: string, newDate: string, newStartTime: string) => {
      const target = items.find((i) => i.id === itemId);
      if (!target) return;

      const dur = getDurationMinutes(target);
      const newEndTime = minutesToTime(timeToMinutes(newStartTime) + dur);
      const nowIso = new Date().toISOString();

      const moved: TimetableItem = {
        ...target,
        date: newDate,
        startTime: newStartTime,
        endTime: newEndTime,
        status: target.status === 'unmet' ? 'scheduled' : target.status,
        updatedAt: nowIso,
        traces: [
          ...target.traces,
          {
            id: `tr-${Date.now()}`,
            timestamp: nowIso,
            event: 'rescheduled',
            detail: `Switched slot to ${newDate} ${newStartTime}–${newEndTime}`,
          },
        ],
      };

      if (moved.googleSource && hasOAuthToken) {
        const gTarget = moved.googleSource.kind === 'calendar' ? 'Google Calendar' : 'Google Tasks';
        setConfirmRequest({
          title: `Reschedule "${moved.title}" on ${gTarget}?`,
          description: `Move to ${newDate} (${newStartTime}–${newEndTime}) and update your ${gTarget}.`,
          confirmLabel: `Update ${gTarget}`,
          onLocalOnly: async () => {
            setConfirmBusy(true);
            try {
              await persistLocalItem(moved);
              setConfirmRequest(null);
            } finally {
              setConfirmBusy(false);
            }
          },
          onConfirmSyncToGoogle: async () => {
            setConfirmBusy(true);
            try {
              await persistLocalItem(moved);
              await executeGoogleMutation(
                moved,
                moved.googleSource?.kind === 'calendar' ? 'upsert_event' : 'upsert_task'
              );
              setConfirmRequest(null);
            } finally {
              setConfirmBusy(false);
            }
          },
        });
      } else {
        await persistLocalItem(moved);
        pushToast({
          type: 'info',
          title: 'Slot Switched',
          message: `"${moved.title}" moved to ${newDate} at ${newStartTime}.`,
        });
      }
    },
    [executeGoogleMutation, hasOAuthToken, items, persistLocalItem, pushToast]
  );

  // Swap two tasks' slots
  const handleSwapItems = useCallback(
    async (itemA: TimetableItem, itemB: TimetableItem) => {
      const nowIso = new Date().toISOString();
      const updatedA: TimetableItem = {
        ...itemA,
        date: itemB.date,
        startTime: itemB.startTime,
        endTime: minutesToTime(timeToMinutes(itemB.startTime) + getDurationMinutes(itemA)),
        status: itemA.status === 'unmet' ? 'scheduled' : itemA.status,
        updatedAt: nowIso,
        traces: [
          ...itemA.traces,
          {
            id: `tr-${Date.now()}-a`,
            timestamp: nowIso,
            event: 'rescheduled',
            detail: `Swapped slot with "${itemB.title}" (${itemB.date} ${itemB.startTime})`,
          },
        ],
      };
      const updatedB: TimetableItem = {
        ...itemB,
        date: itemA.date,
        startTime: itemA.startTime,
        endTime: minutesToTime(timeToMinutes(itemA.startTime) + getDurationMinutes(itemB)),
        status: itemB.status === 'unmet' ? 'scheduled' : itemB.status,
        updatedAt: nowIso,
        traces: [
          ...itemB.traces,
          {
            id: `tr-${Date.now()}-b`,
            timestamp: nowIso,
            event: 'rescheduled',
            detail: `Swapped slot with "${itemA.title}" (${itemA.date} ${itemA.startTime})`,
          },
        ],
      };

      const hasGoogle = (updatedA.googleSource || updatedB.googleSource) && hasOAuthToken;
      if (hasGoogle) {
        setConfirmRequest({
          title: `Swap "${itemA.title}" & "${itemB.title}" on Google?`,
          description: `This will exchange their dates/times locally and update any connected Google Calendar or Google Tasks items.`,
          confirmLabel: 'Confirm Swap & Sync',
          onLocalOnly: async () => {
            setConfirmBusy(true);
            try {
              await saveItemsBulk([updatedA, updatedB]);
              setItems((prev) =>
                prev.map((i) => (i.id === updatedA.id ? updatedA : i.id === updatedB.id ? updatedB : i))
              );
              setConfirmRequest(null);
            } finally {
              setConfirmBusy(false);
            }
          },
          onConfirmSyncToGoogle: async () => {
            setConfirmBusy(true);
            try {
              await saveItemsBulk([updatedA, updatedB]);
              setItems((prev) =>
                prev.map((i) => (i.id === updatedA.id ? updatedA : i.id === updatedB.id ? updatedB : i))
              );
              if (updatedA.googleSource) {
                await executeGoogleMutation(
                  updatedA,
                  updatedA.googleSource.kind === 'calendar' ? 'upsert_event' : 'upsert_task'
                );
              }
              if (updatedB.googleSource) {
                await executeGoogleMutation(
                  updatedB,
                  updatedB.googleSource.kind === 'calendar' ? 'upsert_event' : 'upsert_task'
                );
              }
              setConfirmRequest(null);
            } finally {
              setConfirmBusy(false);
            }
          },
        });
      } else {
        await saveItemsBulk([updatedA, updatedB]);
        setItems((prev) =>
          prev.map((i) => (i.id === updatedA.id ? updatedA : i.id === updatedB.id ? updatedB : i))
        );
        pushToast({
          type: 'info',
          title: 'Tasks Swapped',
          message: `Switched "${itemA.title}" and "${itemB.title}".`,
        });
      }
    },
    [executeGoogleMutation, hasOAuthToken, pushToast]
  );

  // 1-second Focus Timer ticker
  useEffect(() => {
    if (!activeFocusItemId) return;
    let tickCount = 0;

    const timer = window.setInterval(() => {
      tickCount += 1;
      setItems((prev) =>
        prev.map((it) => {
          if (it.id !== activeFocusItemId) return it;
          const nextSec = it.trackedSeconds + 1;
          const plannedSec = getDurationMinutes(it) * 60;
          const autoProgress = Math.max(
            it.progressPercent,
            Math.min(95, Math.round((nextSec / plannedSec) * 100))
          );
          const nextItem: TimetableItem = {
            ...it,
            trackedSeconds: nextSec,
            progressPercent: autoProgress,
          };
          if (tickCount % 10 === 0) {
            saveItem(nextItem);
          }
          return nextItem;
        })
      );
    }, 1000);

    return () => window.clearInterval(timer);
  }, [activeFocusItemId]);

  // External Window / App Focus Tracer (detects switching to WPS Office, Video Player, etc.)
  useEffect(() => {
    let leftAt: number | null = null;

    const handleLeave = () => {
      if (!activeFocusItemRef.current) return;
      if (!leftAt) {
        leftAt = Date.now();
        setExternalAppActiveSince(leftAt);
      }
    };

    const handleReturn = async () => {
      const activeId = activeFocusItemRef.current;
      if (!activeId || !leftAt) return;
      const elapsedSec = Math.round((Date.now() - leftAt) / 1000);
      leftAt = null;
      setExternalAppActiveSince(null);

      if (elapsedSec >= 4) {
        const currentItems = await getAllItems();
        const target = currentItems.find((i) => i.id === activeId);
        if (target) {
          const nowIso = new Date().toISOString();
          const updated: TimetableItem = {
            ...target,
            updatedAt: nowIso,
            traces: [
              ...target.traces,
              {
                id: `tr-${Date.now()}`,
                timestamp: nowIso,
                event: 'returned_to_app',
                durationSec: elapsedSec,
                detail: `Verified external window / app focus (${formatDuration(elapsedSec)} away)`,
              },
            ],
          };
          await persistLocalItem(updated);
        }
      }
    };

    const onVisChange = () => {
      if (document.hidden) handleLeave();
      else handleReturn();
    };

    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('blur', handleLeave);
    window.addEventListener('focus', handleReturn);

    return () => {
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('blur', handleLeave);
      window.removeEventListener('focus', handleReturn);
    };
  }, [persistLocalItem]);

  // Recurring Reminder & Unmet Task Watcher (runs every 30 seconds)
  useEffect(() => {
    const checkReminders = async () => {
      const now = new Date();
      const todayISO = formatDateISO(now);
      const nowMins = now.getHours() * 60 + now.getMinutes();

      for (const item of items) {
        if (item.status === 'completed' || item.status === 'in_progress') continue;
        if (!doesItemOccurOnDate(item, todayISO)) continue;

        const startMins = timeToMinutes(item.startTime);
        const endMins = timeToMinutes(item.endTime);
        const leadMins = startMins - item.reminderMinutesBefore;

        // 1. Pre-start / Start Reminder
        if (nowMins >= leadMins && nowMins <= startMins + 1) {
          const key = `start:${todayISO}:${item.id}`;
          if (!firedAlertsRef.current.has(key)) {
            firedAlertsRef.current.add(key);
            const title = `Upcoming ${item.kind === 'break' ? 'Break' : 'Goal'}: ${item.title}`;
            const body = `Scheduled at ${item.startTime} (${item.priority.toUpperCase()} priority).`;
            pushToast({ type: 'reminder', title, message: body, itemId: item.id });
            await sendDeviceNotification({
              title,
              body,
              tag: key,
              sound: settings.soundEnabled,
              type: 'reminder',
            });
          }
        }

        // 2. Recurring Nudge if unstarted inside active window
        if (item.nudgeEveryMinutes > 0 && nowMins > startMins && nowMins < endMins) {
          const elapsed = nowMins - startMins;
          if (elapsed % item.nudgeEveryMinutes === 0) {
            const nudgeKey = `nudge:${todayISO}:${item.id}:${nowMins}`;
            if (!firedAlertsRef.current.has(nudgeKey)) {
              firedAlertsRef.current.add(nudgeKey);
              const title = `Reminder: Start "${item.title}"`;
              const body = `You haven't started this block yet. Open your material or switch slots if needed.`;
              pushToast({ type: 'nudge', title, message: body, itemId: item.id });
              await sendDeviceNotification({
                title,
                body,
                tag: nudgeKey,
                sound: settings.soundEnabled,
                type: 'reminder',
              });
            }
          }
        }
      }
    };

    checkReminders();
    const interval = window.setInterval(checkReminders, 30000);
    return () => window.clearInterval(interval);
  }, [items, pushToast, settings.soundEnabled]);

  const handleRequestNotifications = async () => {
    const perm = await requestDeviceNotificationPermission();
    setNotificationPermission(perm);
    if (perm === 'granted') {
      await sendDeviceNotification({
        title: 'Cadence Alerts Enabled',
        body: 'You will receive timetable reminders and celebratory notifications when you complete tasks.',
        sound: settings.soundEnabled,
        type: 'celebration',
      });
    }
  };

  const handleResetStarterData = async () => {
    const starter = buildStarterRoutine(new Date());
    await saveItemsBulk(starter);
    setItems((prev) => {
      const remoteOnly = prev.filter((p) => p.googleSource);
      return [...remoteOnly, ...starter];
    });
    pushToast({
      type: 'info',
      title: 'Sample Routine Loaded',
      message: 'Added Data & AI PDF study, Bible reading, tutorial, and break blocks.',
    });
  };

  const unmetCount = useMemo(() => {
    const now = new Date();
    return items.filter((it) => isItemUnmetNow(it, now)).length;
  }, [items]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) || null,
    [items, selectedItemId]
  );

  const activeFocusItem = useMemo(
    () => items.find((i) => i.id === activeFocusItemId) || null,
    [items, activeFocusItemId]
  );

  const sectionTitleMap: Record<WorkspaceSection, string> = {
    timetable: 'Timetable Calendar',
    focus: 'Focus & Activity Trace',
    unmet: 'Unmet Task Recovery',
    reminders: 'Recurring Reminders & Alerts',
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            Cadence
          </span>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {(
            [
              { id: 'timetable', label: 'Timetable', icon: Calendar, count: items.length },
              {
                id: 'focus',
                label: 'Focus Tracker',
                icon: Activity,
                count: activeFocusItem ? 1 : 0,
                highlight: !!activeFocusItem,
              },
              {
                id: 'unmet',
                label: 'Unmet Queue',
                icon: AlertCircle,
                count: unmetCount,
                warn: unmetCount > 0,
              },
              {
                id: 'reminders',
                label: 'Reminders',
                icon: Bell,
                count: items.filter((i) => i.recurrence !== 'none').length,
              },
            ] as const
          ).map((nav) => {
            const Icon = nav.icon;
            const active = section === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => {
                  setSection(nav.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{nav.label}</span>
                </span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    'warn' in nav && nav.warn
                      ? 'text-red-600 dark:text-red-400 font-semibold'
                      : 'highlight' in nav && nav.highlight
                      ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {nav.count}
                </span>
              </button>
            );
          })}

          {/* Active Focus Mini-Widget */}
          {activeFocusItem && (
            <div className="mt-4 rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                <span className="flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5" />
                  Focusing Now
                </span>
                <span className="font-mono tabular-nums">
                  {formatDuration(activeFocusItem.trackedSeconds)}
                </span>
              </div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {activeFocusItem.title}
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => handlePauseFocus(activeFocusItem)}
                  className="flex-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Pause
                </button>
                <button
                  type="button"
                  onClick={() => handleCompleteItem(activeFocusItem)}
                  className="flex-1 rounded-md bg-emerald-600 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Finish
                </button>
              </div>
            </div>
          )}

          {/* Quick Templates */}
          <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 px-1">
            <button
              type="button"
              onClick={handleResetStarterData}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Sample Routine</span>
            </button>
          </div>
        </nav>

        {/* Google Account Sync Panel */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/50 dark:bg-slate-950/30">
          {user && hasOAuthToken ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Google User'}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-semibold shrink-0">
                    {(user.displayName || user.email || 'G')[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {user.displayName || 'Google Account'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {user.email}
                  </div>
                </div>
              </div>

              {lastSyncedAt && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  Synced {new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => syncWithGoogle()}
                  disabled={isSyncing}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isSyncing ? 'Syncing…' : 'Sync'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {user ? 'Reconnect Google Sync' : 'Sync Google Calendar & Tasks'}
              </div>
              <div className="flex justify-stretch">
                <GoogleSignInButton
                  onClick={handleGoogleLogin}
                  loading={isLoggingIn}
                  label={user ? 'Authorize Sync' : 'Sign in with Google'}
                />
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Top Header */}
        <header className="h-16 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white truncate">
              {sectionTitleMap[section]}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />

            {notificationPermission !== 'granted' && (
              <button
                type="button"
                onClick={handleRequestNotifications}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BellRing className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>Enable Alerts</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Toggle color theme"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setDefaultSlot({ date: formatDateISO(anchorDate), startTime: '09:00' });
                setEditorOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Block</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          {loading ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-500">
              Loading offline timetable…
            </div>
          ) : (
            <>
              {section === 'timetable' && (
                <CalendarView
                  items={items}
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                  anchorDate={anchorDate}
                  onAnchorDateChange={setAnchorDate}
                  selectedItemId={selectedItemId}
                  activeFocusItemId={activeFocusItemId}
                  onSelectItem={(item) => setSelectedItemId(item.id)}
                  onStartFocus={(item) => handleStartFocus(item)}
                  onCompleteItem={(item) => handleCompleteItem(item)}
                  onMoveItemSlot={handleMoveItemSlot}
                  onOpenSwapModal={(item) => setSwapTargetItem(item)}
                  onCreateAtSlot={(date, startTime) => {
                    setEditingItem(null);
                    setDefaultSlot({ date, startTime });
                    setEditorOpen(true);
                  }}
                  filterKind={filterKind}
                  onFilterKindChange={setFilterKind}
                  filterPriority={filterPriority}
                  onFilterPriorityChange={setFilterPriority}
                />
              )}

              {section === 'focus' && (
                <FocusTrackerView
                  items={items}
                  activeFocusItemId={activeFocusItemId}
                  externalAppActiveSince={externalAppActiveSince}
                  openedFilePreview={openedFilePreview}
                  onCloseFilePreview={() => setOpenedFilePreview(null)}
                  onStartFocus={handleStartFocus}
                  onPauseFocus={handlePauseFocus}
                  onUpdateProgress={handleUpdateProgress}
                  onCompleteItem={handleCompleteItem}
                  onAttachLocalFile={handleAttachLocalFile}
                  onSelectItem={(item) => setSelectedItemId(item.id)}
                />
              )}

              {section === 'unmet' && (
                <UnmetTasksView
                  items={items}
                  onStartNow={(item) => {
                    handleStartFocus(item);
                    setSection('focus');
                  }}
                  onReschedule={(item, newDate, newStartTime) =>
                    handleMoveItemSlot(item.id, newDate, newStartTime)
                  }
                  onOpenSwapModal={(item) => setSwapTargetItem(item)}
                />
              )}

              {section === 'reminders' && (
                <RemindersView
                  items={items}
                  settings={settings}
                  notificationPermission={notificationPermission}
                  onRequestPermission={handleRequestNotifications}
                  onTestNotification={async () => {
                    const msg = {
                      title: 'Congratulations! Goal Milestone Reached',
                      body: 'This is how Cadence celebrates your completed tasks on your device.',
                    };
                    pushToast({ type: 'celebration', title: msg.title, message: msg.body });
                    await sendDeviceNotification({
                      title: msg.title,
                      body: msg.body,
                      sound: settings.soundEnabled,
                      type: 'celebration',
                    });
                  }}
                  onUpdateSettings={updateSettings}
                  onEditItem={(item) => {
                    setEditingItem(item);
                    setEditorOpen(true);
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Drawers & Modals */}
      <ItemDetailDrawer
        item={selectedItem}
        isActiveFocus={!!selectedItem && activeFocusItemId === selectedItem.id}
        onClose={() => setSelectedItemId(null)}
        onStartFocus={handleStartFocus}
        onPauseFocus={handlePauseFocus}
        onUpdateProgress={handleUpdateProgress}
        onCompleteItem={handleCompleteItem}
        onEditItem={(item) => {
          setEditingItem(item);
          setEditorOpen(true);
        }}
        onOpenSwapModal={(item) => setSwapTargetItem(item)}
        onDeleteItem={handleDeleteItem}
        onAttachLocalFile={handleAttachLocalFile}
      />

      <ItemEditorModal
        isOpen={editorOpen}
        initialItem={editingItem}
        defaultSlot={defaultSlot}
        googleConnected={hasOAuthToken}
        onClose={() => {
          setEditorOpen(false);
          setEditingItem(null);
          setDefaultSlot(null);
        }}
        onSave={handleSaveItem}
      />

      <SwapRescheduleModal
        item={swapTargetItem}
        allItems={items}
        onClose={() => setSwapTargetItem(null)}
        onReschedule={(item, newDate, newStartTime) =>
          handleMoveItemSlot(item.id, newDate, newStartTime)
        }
        onSwapItems={handleSwapItems}
      />

      <ConfirmGoogleSyncModal
        request={confirmRequest}
        busy={confirmBusy}
        onCancel={() => {
          if (!confirmBusy) setConfirmRequest(null);
        }}
      />

      <OfflineIndicator pendingQueueCount={pendingQueueCount} />

      {/* In-App Notification & Celebration Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className={`pointer-events-auto rounded-xl border p-4 shadow-lg backdrop-blur-xs ${
                toast.type === 'celebration'
                  ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/95 dark:bg-emerald-950/95 text-emerald-950 dark:text-emerald-100'
                  : 'border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100'
              }`}
            >
              <div className="flex items-start gap-3">
                {toast.type === 'celebration' ? (
                  <Sparkles className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : toast.type === 'sync' ? (
                  <CheckCircle2 className="w-4.5 h-4.5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                ) : (
                  <Bell className="w-4.5 h-4.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold">{toast.title}</div>
                  <p className="mt-0.5 text-xs opacity-85 leading-relaxed">{toast.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                  className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
