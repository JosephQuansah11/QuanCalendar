import { TimetableItem } from '../types';

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export function getNotificationPermission(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestDeviceNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  const perm = await Notification.requestPermission();
  return perm;
}

export function playChime(type: 'reminder' | 'celebration') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = type === 'celebration' ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.3);
    });
  } catch {
    // Ignore audio context restrictions if user hasn't interacted yet
  }
}

export async function sendDeviceNotification(options: {
  title: string;
  body: string;
  tag?: string;
  sound?: boolean;
  type?: 'reminder' | 'celebration';
}): Promise<boolean> {
  if (options.sound) {
    playChime(options.type || 'reminder');
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(options.title, {
          body: options.body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: options.tag || `cadence-${Date.now()}`,
        });
        return true;
      }
    }

    new Notification(options.title, {
      body: options.body,
      icon: '/pwa-192x192.png',
      tag: options.tag || `cadence-${Date.now()}`,
    });
    return true;
  } catch {
    return false;
  }
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) {
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }
  return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export function buildCompletionCongratsMessage(item: TimetableItem): {
  title: string;
  body: string;
} {
  const mins = Math.max(1, Math.round(item.trackedSeconds / 60));
  const durationLabel = item.trackedSeconds > 0 ? ` (${mins}m focused)` : '';
  return {
    title: `Congratulations! Task Completed`,
    body: `"${item.title}" is 100% done${durationLabel}. Keep your momentum going!`,
  };
}
