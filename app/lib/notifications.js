import * as Notifications from 'expo-notifications';

// OS permission state is always queried live here, never cached in our own
// DB, since it can change outside the app (e.g. revoked in device Settings)
// and a stale cached value would lie to the toggle.
export async function getNotificationPermissionStatus() {
  const { status } = await Notifications.getPermissionsAsync();
  return status; // 'granted' | 'denied' | 'undetermined'
}

export async function requestNotificationPermission() {
  const { status } = await Notifications.requestPermissionsAsync();
  return status;
}

// The one notification Shelf sends: a local, weekly Sunday note that the
// recap is ready. Scheduled on the phone, so no server or push token. It
// never mentions missed days or logging.
const SUNDAY_RECAP_ID = 'shelf.sundayRecap';
export const SUNDAY_RECAP = {
  weekday: 1, // Sunday (1-7, Sunday first)
  hour: 18,
  minute: 0,
  title: 'Your week in the kitchen',
  body: 'A short look back at your week is ready.',
};

/** On sign-out: this phone stops sending the Sunday note. */
export async function cancelSundayRecap() {
  await Notifications.cancelScheduledNotificationAsync(SUNDAY_RECAP_ID).catch(() => {});
}

/** True when a Sunday recap should be scheduled for this profile. */
export function wantsSundayRecap(profile, permission) {
  return (
    permission === 'granted' &&
    !!profile?.notifications_enabled &&
    profile?.recap_enabled !== false &&
    !profile?.hide_rewards
  );
}

// Makes the schedule match the settings: one Sunday note, or none. Safe to
// call often (on Profile focus, after a settings change). Failures are
// swallowed: a missing reminder is never worth an error on screen.
export async function syncSundayRecap(profile) {
  try {
    const permission = await getNotificationPermissionStatus();
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const has = scheduled.some((n) => n.identifier === SUNDAY_RECAP_ID);
    if (!wantsSundayRecap(profile, permission)) {
      if (has) await Notifications.cancelScheduledNotificationAsync(SUNDAY_RECAP_ID);
      return;
    }
    if (has) return;
    await Notifications.scheduleNotificationAsync({
      identifier: SUNDAY_RECAP_ID,
      content: { title: SUNDAY_RECAP.title, body: SUNDAY_RECAP.body, data: { route: 'Recap' } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: SUNDAY_RECAP.weekday,
        hour: SUNDAY_RECAP.hour,
        minute: SUNDAY_RECAP.minute,
      },
    });
  } catch {
    // Ignored on purpose (see above).
  }
}
