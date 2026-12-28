import type { Entry } from '../domain/model.ts';
import { clockOf } from '../domain/time.ts';

/** Wann nach dem Essen erinnert wird; null bei Getränken, Nachträgen und nachts (22 bis 7 Uhr). */
export function mealReminderAt(e: Entry, minutes: number, now: Date): Date | null {
  if (e.type !== 'meal' || e.data.category === 'drink') return null;
  const at = new Date(Date.parse(e.occurredAt) + minutes * 60_000);
  const clock = clockOf(at.toISOString(), e.utcOffsetMinutes);
  return at > now && clock >= '07:00' && clock < '22:00' ? at : null;
}
