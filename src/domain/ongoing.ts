import type { Entry } from './model.ts';

export const isOngoing = (e: Entry): boolean => e.data.ongoing === true;

/** Setzt oder leert das Ende. Ein Eintrag mit Ende läuft nicht mehr. */
export const withEnd = (e: Entry, endedAt: string | null): Entry => ({ ...e, data: { ...e.data, ended_at: endedAt, ongoing: null } });

/** Nicht laufend ist leer statt „nein“: Das Ende ist dann nur nicht erfasst. */
export const withOngoing = (e: Entry, on: boolean): Entry => ({ ...e, data: { ...e.data, ended_at: null, ongoing: on || null } });

export const endAfter = (e: Entry, minutes: number): string => new Date(Date.parse(e.occurredAt) + minutes * 60_000).toISOString();

/** Hält die Stärke zu einem Zeitpunkt fest. Ein zweiter Wert in derselben Minute ersetzt den ersten. */
export const withReading = (e: Entry, severity: number, at: string): Entry => ({
  ...e,
  readings: [...e.readings.filter((r) => r.at.slice(0, 16) !== at.slice(0, 16)), { at, severity }].sort((a, b) => a.at.localeCompare(b.at)),
});

/** Zuletzt angegebene Stärke, oder null. */
export const currentSeverity = (e: Entry): number | null => e.readings.at(-1)?.severity ?? (e.data.severity as number | null);

/** Schnellauswahl der Dauer ab Beginn; endedAt ist null, wenn das Ende in der Zukunft oder vor dem letzten Wert des Verlaufs läge. */
export const quickEnds = (e: Entry, now: Date): { hours: number; endedAt: string | null }[] =>
  [1, 2, 3, 5].map((hours) => {
    const endedAt = endAfter(e, hours * 60);
    return { hours, endedAt: endedAt <= now.toISOString() && endedAt >= (e.readings.at(-1)?.at ?? '') ? endedAt : null };
  });

/** Ein anderer laufender Eintrag mit demselben Symptom. */
export const sameOngoing = (e: Entry, ongoing: Entry[]): Entry | undefined =>
  ongoing.find((o) => o.id !== e.id && o.data.symptom === e.data.symptom);
