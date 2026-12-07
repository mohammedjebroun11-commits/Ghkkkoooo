import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Daily workout reminder with quiet hours. Notifications are only scheduled
 * after the user explicitly enables them in Settings. Quiet hours (default
 * 23:00–07:00) suppress anything that would fire during sleep.
 */

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function ensurePermission(): Promise<boolean> {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

function hourFrom(now: Date, targetHour: number, quietFrom: number, quietTo: number): Date {
  const d = new Date();
  d.setHours(targetHour, 0, 0, 0);
  // If the reminder would land inside quiet hours, shift to just after they end.
  const inQuiet = quietFrom > quietTo
    ? targetHour >= quietFrom || targetHour < quietTo
    : targetHour >= quietFrom && targetHour < quietTo;
  if (inQuiet) d.setHours(quietTo, 0, 0, 0);
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
  return d;
}

export async function scheduleDailyReminder(opts: {
  hour: number; quietFrom: number; quietTo: number; lang: 'ar' | 'en' | 'fr';
}): Promise<{ ok: boolean; reason?: string }> {
  if (Platform.OS === 'web') {
    return { ok: false, reason: 'التنبيهات تعمل في تطبيق الهاتف فقط — على الويب استخدم التذكير عبر متصفحك.' };
  }
  const granted = await ensurePermission();
  if (!granted) return { ok: false, reason: 'لم تُمنح صلاحية الإشعارات.' };
  await cancelDailyReminder();
  const fire = hourFrom(new Date(), opts.hour, opts.quietFrom, opts.quietTo);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: opts.lang === 'ar' ? '🥊 وقت تمرينك' : '🥊 Workout time',
      body: opts.lang === 'ar'
        ? '10 دقائق فقط لتبدأ جلسة اليوم. إحماء ثم انطلق!'
        : 'Just 10 minutes to start today\'s session. Warm up, then go!',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: fire.getHours(),
      minute: 0,
    },
  });
  return { ok: true };
}

export async function cancelDailyReminder(): Promise<void> {
  if (Platform.OS === 'web') return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of scheduled) {
    await Notifications.cancelScheduledNotificationAsync(n.identifier);
  }
}
