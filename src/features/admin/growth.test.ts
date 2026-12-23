import { describe, expect, it, vi } from 'vitest';
import { countPerDay, sum, weekChange } from './growth';

const NOW = Date.parse('2026-12-23T05:00:00.000Z');
const row = (created_at: string) => ({ created_at });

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
    const days = await countPerDay(read, NOW);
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
    const days = await countPerDay(read, NOW);
    expect(read).toHaveBeenCalledTimes(10);
    expect(days.map(({ day }) => day)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23']);
  });

  it('compares weeks only when there is something to compare with', () => {
    const days = (counts: number[]) => counts.map((count, i) => ({ day: String(i), count }));
    expect(weekChange(days([...Array(7).fill(2), ...Array(7).fill(3)]))).toBeCloseTo(0.5);
    expect(weekChange(days([...Array(7).fill(0), ...Array(7).fill(3)]))).toBeNull();
    expect(weekChange(days([1, 2]))).toBeNull();
  });
});
