import type { Page, TripStatus, UserStatus } from './admin-repository';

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

interface Growth {
  days: DayCount[];
  /** The seven days immediately before the rolling 7-day total in /admin/overview. */
  previousWeek: number | null;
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
  read: (cursor?: string) => Promise<Page<{ created_at: string; status: UserStatus | TripStatus }>>,
  now = Date.now(),
): Promise<Growth> {
  const first = dayOf(now - (GROWTH_DAYS - 1) * DAY_MS);
  const days = Array.from({ length: GROWTH_DAYS }, (_, i) =>
    dayOf(now - (GROWTH_DAYS - 1 - i) * DAY_MS),
  );
  const counts = new Map(days.map((day) => [day, 0]));
  const list = (from: string[]) => from.map((day) => ({ day, count: counts.get(day) ?? 0 }));
  let cursor: string | undefined;
  let oldest = '';
  let oldestTime = Infinity;
  let previousWeek = 0;
  const previousStart = now - 14 * DAY_MS;
  const previousEnd = now - 7 * DAY_MS;
  for (let page = 0; page < MAX_PAGES; page++) {
    const { items, next_cursor } = await read(cursor);
    for (const { created_at, status } of items) {
      oldestTime = Date.parse(created_at);
      oldest = dayOf(oldestTime);
      // The console can search all records. The overview excludes erased records.
      if (status === 'ANONYMIZED' || status === 'DELETED') continue;
      if (oldestTime > previousStart && oldestTime <= previousEnd) previousWeek++;
      const count = counts.get(oldest);
      if (count !== undefined) counts.set(oldest, count + 1);
    }
    if (!next_cursor || oldest < first) return { days: list(days), previousWeek };
    cursor = next_cursor;
  }
  // The oldest day was only read in part.
  return {
    days: list(days.filter((day) => day > oldest)),
    previousWeek: oldestTime <= previousStart ? previousWeek : null,
  };
}

export const sum = (days: DayCount[]) => days.reduce((total, { count }) => total + count, 0);

/** Last seven days against the seven before; null when there is nothing to compare with. */
export function weekChange(current: number, before: number | null) {
  return before ? current / before - 1 : null;
}
