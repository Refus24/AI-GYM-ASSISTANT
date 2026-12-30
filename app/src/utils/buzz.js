// A buzz after every 30 minutes of training.
// With the app open it vibrates itself. A phone also plans silent notifications that vibrate, so the
// buzz comes when the app is closed. Browsers: Android can vibrate while the page is open, iPhones
// and computers cannot, so there only the message on the screen appears.
import { Platform, Vibration } from 'react-native';

export const EVERY = 30 * 60; // seconds
const PATTERN = [0, 400, 200, 400]; // wait, buzz, wait, buzz (milliseconds)
const CHANNEL = 'training-time-buzz';
const onPhone = Platform.OS !== 'web';

export const canVibrate = () => onPhone || typeof globalThis.navigator?.vibrate === 'function';

export const buzz = () => {
  if (canVibrate()) Vibration.vibrate(PATTERN);
};

// 1800 -> "30 minutes", 3600 -> "1 hour", 5400 -> "1.5 hours"
export const markText = (seconds) => {
  if (seconds < 3600) return `${seconds / 60} minutes`;
  return seconds === 3600 ? '1 hour' : `${seconds / 3600} hours`;
};

// Loaded only when needed: Expo Go does not support every part of it.
const notifications = () => require('expo-notifications');

// Call this when the clock starts. `seconds` is what it shows, `until` is when it stops by itself.
export async function planBuzzes(seconds, until) {
  if (!onPhone) return;
  try {
    const N = notifications();
    // with the app open, the app itself buzzes and shows the message
    N.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: false,
        shouldShowBanner: false,
        shouldShowList: false,
        shouldSetBadge: false,
      }),
    });
    await N.setNotificationChannelAsync(CHANNEL, {
      name: 'Training time',
      importance: N.AndroidImportance.HIGH,
      sound: null,
      enableVibrate: true,
      vibrationPattern: PATTERN,
    });
    const { granted } = await N.requestPermissionsAsync();
    await N.cancelAllScheduledNotificationsAsync();
    if (!granted) return;
    for (let mark = EVERY; mark < until; mark += EVERY) {
      if (mark <= seconds) continue;
      await N.scheduleNotificationAsync({
        content: { title: 'AI Gym Assistant', body: `${markText(mark)} of training`, sound: false },
        trigger: {
          type: N.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: mark - seconds,
          channelId: CHANNEL,
        },
      });
    }
  } catch {
    /* no notifications here: the clock itself still works */
  }
}

// Call this when the clock is paused or reset.
export async function cancelBuzzes() {
  if (!onPhone) return;
  try {
    await notifications().cancelAllScheduledNotificationsAsync();
  } catch {
    /* nothing was planned */
  }
}
