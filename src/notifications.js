import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { daysTo, today } from './lib.js';

const CHANNEL_ID = 'occasions';
const SCHEDULED_IDS_KEY = 'c2-scheduled-notif-ids';
const NOTIFIED_TODAY_KEY = 'c2-notified-today';

export const DEFAULT_NOTIF_SETTINGS = {
  enabled: true,
  hour: 9,
  minute: 0,
  dayBefore: true,
};

function hashId(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) % 1900000000) + 100000;
}

function getNotifiedMap() {
  try {
    return JSON.parse(localStorage.getItem(NOTIFIED_TODAY_KEY) || '{}');
  } catch {
    return {};
  }
}

function markNotified(key) {
  try {
    const map = getNotifiedMap();
    const todayStr = today();
    // Prune entries from previous days.
    const cleaned = {};
    Object.entries(map).forEach(([k, v]) => {
      if (v === todayStr) cleaned[k] = v;
    });
    cleaned[key] = todayStr;
    localStorage.setItem(NOTIFIED_TODAY_KEY, JSON.stringify(cleaned));
  } catch { }
}

function wasNotifiedToday(key) {
  return getNotifiedMap()[key] === today();
}

async function ensureChannel() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Birthdays & Anniversaries',
      description: 'Reminders for upcoming birthdays and anniversaries',
      importance: 4, // HIGH: sound + heads-up notification
      visibility: 1,
      vibration: true,
    });
  } catch { }
}

export async function getNotificationPermission() {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await LocalNotifications.checkPermissions();
      return res.display; // 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale'
    } catch {
      return 'prompt';
    }
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    return window.Notification.permission; // 'granted' , 'denied' , 'default'
  }
  return 'unsupported';
}

export async function requestNotificationPermission() {
  if (Capacitor.isNativePlatform()) {
    try {
      const check = await LocalNotifications.checkPermissions();
      if (check.display === 'granted') {
        await ensureChannel();
        return 'granted';
      }
      const res = await LocalNotifications.requestPermissions();
      if (res.display === 'granted') await ensureChannel();
      return res.display;
    } catch {
      return 'denied';
    }
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      return await window.Notification.requestPermission();
    } catch {
      return 'denied';
    }
  }
  return 'unsupported';
}

function buildMessage(item, isDayBefore) {
  const isAnniv = item.type === 'anniversary';
  const label = isAnniv ? 'Anniversary' : 'Birthday';
  const emoji = isAnniv ? '💐❤️' : '🎂🎉';
  if (isDayBefore) {
    return {
      title: `Tomorrow is ${item.name}'s ${label}! ${emoji}`,
      body: `Don't forget — ${item.name}'s ${label.toLowerCase()} is tomorrow. Tap to view or send wishes.`,
    };
  }
  return {
    title: `Today is ${item.name}'s ${label}! ${emoji}`,
    body: `Wish ${item.name} a Happy ${label}! Tap C2 to call or send wishes on WhatsApp.`,
  };
}

function nextOccurrenceAt(dateStr, offsetDays, hour, minute) {
  const [, m, d] = dateStr.split('-').map(Number);
  if (!m || !d) return null;
  const now = new Date();
  let year = now.getFullYear();

  const makeDate = y => {
    const dt = new Date(y, m - 1, d, hour, minute, 0, 0);
    if (offsetDays !== 0) dt.setDate(dt.getDate() + offsetDays);
    return dt;
  };

  let target = makeDate(year);
  if (target.getTime() <= now.getTime()) {
    target = makeDate(year + 1);
  }
  return target;
}

export async function syncOccasionNotifications(items = [], settings = DEFAULT_NOTIF_SETTINGS) {
  const cfg = { ...DEFAULT_NOTIF_SETTINGS, ...settings };
  const activeItems = (items || []).filter(b => b.date && b.notify !== false);

  if (Capacitor.isNativePlatform()) {
    try {
      // Cancel previously scheduled occasion notifications
      let prevIds = [];
      try {
        prevIds = JSON.parse(localStorage.getItem(SCHEDULED_IDS_KEY) || '[]');
      } catch { }
      if (prevIds.length > 0) {
        await LocalNotifications.cancel({
          notifications: prevIds.map(id => ({ id })),
        });
      }

      if (!cfg.enabled || activeItems.length === 0) {
        localStorage.setItem(SCHEDULED_IDS_KEY, '[]');
        return;
      }

      const perm = await getNotificationPermission();
      if (perm !== 'granted') return;

      await ensureChannel();

      const notifications = [];
      const now = Date.now();

      for (const item of activeItems) {
        const daysAway = daysTo(item.date);

        // If the event is TODAY and the configured reminder hour has already passed,
        // send a one-time notification right away if not already shown today.
        if (daysAway === 0) {
          const todayScheduled = new Date();
          todayScheduled.setHours(cfg.hour, cfg.minute, 0, 0);
          const todayKey = `${item.id}_today`;
          if (todayScheduled.getTime() <= now && !wasNotifiedToday(todayKey)) {
            const msg = buildMessage(item, false);
            notifications.push({
              id: hashId(`${item.id}_today_${today()}`),
              title: msg.title,
              body: msg.body,
              channelId: CHANNEL_ID,
              autoCancel: true,
              schedule: { at: new Date(now + 3000), allowWhileIdle: true },
              extra: { occasionId: item.id, tab: 'bday' },
            });
            markNotified(todayKey);
          }
        }

        // Schedule next on-the-day occurrence
        const onDayDate = nextOccurrenceAt(item.date, 0, cfg.hour, cfg.minute);
        if (onDayDate) {
          const msg = buildMessage(item, false);
          notifications.push({
            id: hashId(`${item.id}_day`),
            title: msg.title,
            body: msg.body,
            channelId: CHANNEL_ID,
            autoCancel: true,
            schedule: { at: onDayDate, allowWhileIdle: true },
            extra: { occasionId: item.id, tab: 'bday' },
          });
        }

        // Optional: 1 day before reminder
        if (cfg.dayBefore) {
          if (daysAway === 1) {
            const todayScheduled = new Date();
            todayScheduled.setHours(cfg.hour, cfg.minute, 0, 0);
            const tomorrowKey = `${item.id}_tomorrow`;
            if (todayScheduled.getTime() <= now && !wasNotifiedToday(tomorrowKey)) {
              const msg = buildMessage(item, true);
              notifications.push({
                id: hashId(`${item.id}_tomorrow_${today()}`),
                title: msg.title,
                body: msg.body,
                channelId: CHANNEL_ID,
                autoCancel: true,
                schedule: { at: new Date(now + 4000), allowWhileIdle: true },
                extra: { occasionId: item.id, tab: 'bday' },
              });
              markNotified(tomorrowKey);
            }
          }

          const beforeDate = nextOccurrenceAt(item.date, -1, cfg.hour, cfg.minute);
          if (beforeDate) {
            const msg = buildMessage(item, true);
            notifications.push({
              id: hashId(`${item.id}_before`),
              title: msg.title,
              body: msg.body,
              channelId: CHANNEL_ID,
              autoCancel: true,
              schedule: { at: beforeDate, allowWhileIdle: true },
              extra: { occasionId: item.id, tab: 'bday' },
            });
          }
        }
      }

      if (notifications.length > 0) {
        await LocalNotifications.schedule({ notifications });
      }
      localStorage.setItem(
        SCHEDULED_IDS_KEY,
        JSON.stringify(notifications.map(n => n.id))
      );
    } catch { }
    return;
  }

  // Web fallback: notify immediately for Today / Tomorrow when Browser Notification permission is granted
  if (
    cfg.enabled &&
    typeof window !== 'undefined' &&
    'Notification' in window &&
    window.Notification.permission === 'granted'
  ) {
    activeItems.forEach(item => {
      const d = daysTo(item.date);
      if (d === 0 && !wasNotifiedToday(`${item.id}_web_0`)) {
        const msg = buildMessage(item, false);
        new window.Notification(msg.title, { body: msg.body });
        markNotified(`${item.id}_web_0`);
      } else if (cfg.dayBefore && d === 1 && !wasNotifiedToday(`${item.id}_web_1`)) {
        const msg = buildMessage(item, true);
        new window.Notification(msg.title, { body: msg.body });
        markNotified(`${item.id}_web_1`);
      }
    });
  }
}

export async function sendTestNotification() {
  const perm = await requestNotificationPermission();
  if (perm !== 'granted') return { ok: false, perm };

  if (Capacitor.isNativePlatform()) {
    await ensureChannel();
    await LocalNotifications.schedule({
      notifications: [
        {
          id: hashId(`test_${Date.now()}`),
          title: 'C2 Reminders Active 🎉',
          body: 'You will be notified for upcoming birthdays and anniversaries!',
          channelId: CHANNEL_ID,
          autoCancel: true,
          schedule: { at: new Date(Date.now() + 2000), allowWhileIdle: true },
          extra: { tab: 'bday' },
        },
      ],
    });
    return { ok: true, perm };
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    new window.Notification('C2 Reminders Active 🎉', {
      body: 'You will be notified for upcoming birthdays and anniversaries!',
    });
    return { ok: true, perm };
  }

  return { ok: false, perm };
}

export function onNotificationTap(callback) {
  if (!Capacitor.isNativePlatform()) return () => { };
  let handlePromise = LocalNotifications.addListener(
    'localNotificationActionPerformed',
    action => {
      callback(action?.notification?.extra || {});
    }
  );
  return () => {
    handlePromise.then(h => h.remove()).catch(() => { });
  };
}
