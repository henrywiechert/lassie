import type { Entry } from './model.ts';

export const isOngoing = (e: Entry): boolean => e.data.ongoing === true;

/** Setzt oder leert das Ende. Ein Eintrag mit Ende läuft nicht mehr. */
export const withEnd = (e: Entry, endedAt: string | null): Entry => ({ ...e, data: { ...e.data, ended_at: endedAt, ongoing: null } });

/** Nicht laufend ist leer statt „nein“: Das Ende ist dann nur nicht erfasst. */
export const withOngoing = (e: Entry, on: boolean): Entry => ({ ...e, data: { ...e.data, ended_at: null, ongoing: on || null } });

export const endAfter = (e: Entry, minutes: number): string => new Date(Date.parse(e.occurredAt) + minutes * 60_000).toISOString();

/** Schnellauswahl der Dauer ab Beginn; endedAt ist null, solange das Ende in der Zukunft läge. */
export const quickEnds = (e: Entry, now: Date): { hours: number; endedAt: string | null }[] =>
  [1, 2, 3, 5].map((hours) => {
    const endedAt = endAfter(e, hours * 60);
    return { hours, endedAt: endedAt <= now.toISOString() ? endedAt : null };
  });

/** Ein anderer laufender Eintrag mit demselben Symptom. */
export const sameOngoing = (e: Entry, ongoing: Entry[]): Entry | undefined =>
  ongoing.find((o) => o.id !== e.id && o.data.symptom === e.data.symptom);
