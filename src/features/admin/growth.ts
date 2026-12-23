import type { Page } from './admin-repository';

const ZONE = 'Asia/Ho_Chi_Minh';
const DAY_MS = 86_400_000;
export const GROWTH_DAYS = 30;
/** Ten pages of 100 rows. A busier month shows fewer days instead of too low a figure. */
const MAX_PAGES = 10;

export interface DayCount {
  /** Calendar day in Vietnam, YYYY-MM-DD. */
  day: string;
  count: number;
}

const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const dayOf = (time: number) => dayFormat.format(new Date(time));

/** Rows created per day, read from a list that is sorted newest first. */
export async function countPerDay(
  read: (cursor?: string) => Promise<Page<{ created_at: string }>>,
  now = Date.now(),
): Promise<DayCount[]> {
  const first = dayOf(now - (GROWTH_DAYS - 1) * DAY_MS);
  const days = Array.from({ length: GROWTH_DAYS }, (_, i) =>
    dayOf(now - (GROWTH_DAYS - 1 - i) * DAY_MS),
  );
  const counts = new Map(days.map((day) => [day, 0]));
  const list = (from: string[]) => from.map((day) => ({ day, count: counts.get(day) ?? 0 }));
  let cursor: string | undefined;
  let oldest = '';
  for (let page = 0; page < MAX_PAGES; page++) {
    const { items, next_cursor } = await read(cursor);
    for (const { created_at } of items) {
      oldest = dayOf(Date.parse(created_at));
      const count = counts.get(oldest);
      if (count !== undefined) counts.set(oldest, count + 1);
    }
    if (!next_cursor || oldest < first) return list(days);
    cursor = next_cursor;
  }
  // The oldest day was only read in part.
  return list(days.filter((day) => day > oldest));
}

export const sum = (days: DayCount[]) => days.reduce((total, { count }) => total + count, 0);

/** Last seven days against the seven before; null when there is nothing to compare with. */
export function weekChange(days: DayCount[]) {
  if (days.length < 14) return null;
  const before = sum(days.slice(-14, -7));
  return before ? sum(days.slice(-7)) / before - 1 : null;
}
