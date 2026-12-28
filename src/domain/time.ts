// „Ortszeit“ heißt hier: ein Date, dessen UTC-Felder die Uhrzeit vor Ort zeigen.

export const localTime = (instant: string, offsetMinutes: number) => new Date(Date.parse(instant) + offsetMinutes * 60_000);

/** Abstand der Zeitzone zu UTC in Minuten, zum angegebenen Zeitpunkt. */
export function offsetAt(ms: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(ms);
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  const wall = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
  return Math.round((wall - Math.floor(ms / 60_000) * 60_000) / 60_000);
}

/** Zeitpunkt zu einer Ortszeit; berücksichtigt die Sommerzeit an diesem Tag. */
export function instantOf(wall: Date, timeZone: string): string {
  const guess = wall.getTime() - offsetAt(wall.getTime(), timeZone) * 60_000;
  return new Date(wall.getTime() - offsetAt(guess, timeZone) * 60_000).toISOString();
}

export const dayOf = (instant: string, offsetMinutes: number) => localTime(instant, offsetMinutes).toISOString().slice(0, 10);
export const clockOf = (instant: string, offsetMinutes: number) => localTime(instant, offsetMinutes).toISOString().slice(11, 16);

export function shiftDay(day: string, days: number): string {
  return new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Aufnahmezeit aus den Fotodaten (Ortszeit ohne Zone), oder null, wenn sie fehlt oder unsinnig ist. */
export function exifInstant(exif: Record<string, unknown> | null | undefined, timeZone: string, now: Date): string | null {
  const raw = exif?.DateTimeOriginal ?? exif?.DateTimeDigitized;
  const m = typeof raw === 'string' ? /^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d:\d\d)/.exec(raw) : null;
  const wall = m ? new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}.000Z`) : null;
  if (!wall || Number.isNaN(wall.getTime()) || wall.getUTCFullYear() < 1990) return null;
  const instant = instantOf(wall, timeZone);
  return instant <= now.toISOString() ? instant : null;
}
