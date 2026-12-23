import { describe, expect, it, vi } from 'vitest';
import { countPerDay, sum, weekChange } from './growth';

const NOW = Date.parse('2026-12-23T05:00:00.000Z');
const row = (created_at: string) => ({ created_at, status: 'ACTIVE' as const });

describe('growth per day', () => {
  it('counts by the day in Vietnam and stops once the month is covered', async () => {
    const read = vi
      .fn()
      .mockResolvedValueOnce({
        // 18:00 UTC is already the next day in Vietnam.
        items: [row('2026-12-22T18:00:00.000Z'), row('2026-12-22T10:00:00.000Z')],
        next_cursor: 'b',
      })
      .mockResolvedValueOnce({ items: [row('2026-10-01T00:00:00.000Z')], next_cursor: 'c' });
    const { days } = await countPerDay(read, NOW);
    expect(days).toHaveLength(30);
    expect(days.at(-1)).toEqual({ day: '2026-12-23', count: 1 });
    expect(days.at(-2)).toEqual({ day: '2026-12-22', count: 1 });
    expect(sum(days)).toBe(2);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('drops days it could not read in full', async () => {
    const read = vi.fn(async () => ({
      items: [row('2026-12-20T05:00:00.000Z')],
      next_cursor: 'x',
    }));
    const { days, previousWeek } = await countPerDay(read, NOW);
    expect(previousWeek).toBeNull();
    expect(read).toHaveBeenCalledTimes(10);
    expect(days.map(({ day }) => day)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23']);
  });

  it('matches the accounts and trips counted by the overview, including locked and archived rows', async () => {
    const created_at = new Date(NOW).toISOString();
    const { days } = await countPerDay(
      async () => ({
        items: [
          { created_at, status: 'ANONYMIZED' },
          { created_at, status: 'DELETED' },
          { created_at, status: 'ARCHIVED' },
          { created_at, status: 'LOCKED' },
          { created_at, status: 'DELETION_PENDING' },
        ],
        next_cursor: null,
      }),
      NOW,
    );
    expect(sum(days)).toBe(3);
  });

  it('compares the seven-day overview total with the preceding 168 hours, not calendar weeks', async () => {
    const { previousWeek } = await countPerDay(
      async () => ({
        items: [
          row('2026-12-16T05:00:00.001Z'),
          row('2026-12-16T05:00:00.000Z'),
          row('2026-12-09T05:00:00.001Z'),
          row('2026-12-09T05:00:00.000Z'),
        ],
        next_cursor: null,
      }),
      NOW,
    );
    expect(previousWeek).toBe(2);
    expect(weekChange(3, previousWeek)).toBeCloseTo(0.5);
    expect(weekChange(3, 0)).toBeNull();
    expect(weekChange(3, null)).toBeNull();
  });
});
