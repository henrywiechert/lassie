import * as Notifications from 'expo-notifications';
import type { Settings } from '../db/settings.ts';
import type { Entry } from '../domain/model.ts';
import type { Texts } from '../i18n/index.ts';
import { mealReminderAt } from './meal.ts';

const CHANNEL = 'reminders';
const EVENING = 'evening';
const mealId = (entryId: string) => `meal-${entryId}`;

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

const channel = (t: Texts) => Notifications.setNotificationChannelAsync(CHANNEL, {
  name: t.reminders, importance: Notifications.AndroidImportance.DEFAULT,
  lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
});

// Der Text steht auf dem Sperrbildschirm, darum nichts über Beschwerden oder Essen.
const content = (t: Texts) => ({ title: 'Lassie', body: t.reminderText });

export const remindersAllowed = async () => (await Notifications.getPermissionsAsync()).granted;

/** Fragt bei Bedarf nach der Erlaubnis. */
export async function allowReminders(t: Texts): Promise<boolean> {
  await channel(t); // Android 13+ fragt erst, wenn es einen Kanal gibt
  return (await remindersAllowed()) || (await Notifications.requestPermissionsAsync()).granted;
}

export async function planEvening({ on, time }: Settings['evening'], t: Texts): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(EVENING);
  if (!on) return;
  await channel(t);
  const [hour, minute] = time.split(':').map(Number) as [number, number];
  await Notifications.scheduleNotificationAsync({
    identifier: EVENING, content: content(t),
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, channelId: CHANNEL, hour, minute },
  });
}

export async function planAfterMeal(entry: Entry, { on, minutes }: Settings['afterMeal'], t: Texts): Promise<void> {
  await cancelAfterMeal(entry.id);
  const date = on ? mealReminderAt(entry, minutes, new Date()) : null;
  if (!date) return;
  await channel(t);
  await Notifications.scheduleNotificationAsync({
    identifier: mealId(entry.id), content: content(t),
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, channelId: CHANNEL, date },
  });
}

export const cancelAfterMeal = (entryId: string) => Notifications.cancelScheduledNotificationAsync(mealId(entryId));

export async function cancelAllAfterMeal(): Promise<void> {
  for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
    if (identifier.startsWith(mealId(''))) await Notifications.cancelScheduledNotificationAsync(identifier);
  }
}
