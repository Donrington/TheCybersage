/**
 * The festive season, on Lagos time: 1 December to the end of New Year's Day. Snow, the Santa hat on the hero portrait
 * and the bridge greetings all hang off this. New Year's Eve (31 Dec from 18:00) to the end of 1 Jan adds fireworks.
 *
 * Overrides for checking the look out of season: `?festive=1` / `?festive=0`, `?nye=1`.
 * Pure date logic, safe on the server (the hero picks its portrait per request) and in the browser (lib/festive.ts).
 */

export type Festive = {
  on: boolean;
  nye: boolean;
  /** Lagos calendar date and hour. */
  month: number;
  day: number;
  hour: number;
  /** The year that starts at the next midnight of 31 December. */
  nextYear: number;
};

const LAGOS = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Lagos',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  hourCycle: 'h23',
});

export function lagosParts(date = new Date()) {
  const parts = Object.fromEntries(LAGOS.formatToParts(date).map((p) => [p.type, p.value]));
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day), hour: Number(parts.hour) };
}

/** Milliseconds until Lagos midnight that starts `year` (Lagos is UTC+1 with no daylight saving). */
export function msToNewYear(year: number, now = Date.now()) {
  return Date.UTC(year, 0, 1) - 3_600_000 - now;
}

type Query = string | URLSearchParams | Record<string, string | string[] | undefined>;

function param(q: Query, key: string): string | null {
  if (typeof q === 'string') return new URLSearchParams(q).get(key);
  if (q instanceof URLSearchParams) return q.get(key);
  const v = q[key];
  return Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
}

export function festiveState(date = new Date(), query: Query = ''): Festive {
  const { year, month, day, hour } = lagosParts(date);
  const force = param(query, 'festive');
  const forceNye = param(query, 'nye') === '1';
  const inSeason = month === 12 || (month === 1 && day === 1);
  const nyeWindow = (month === 12 && day === 31 && hour >= 18) || (month === 1 && day === 1);
  const on = force === '0' ? false : force === '1' || forceNye || inSeason;
  return { on, nye: on && (nyeWindow || forceNye), month, day, hour, nextYear: month === 12 ? year + 1 : year };
}
