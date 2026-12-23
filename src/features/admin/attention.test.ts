import { describe, expect, it } from 'vitest';
import { findIssues } from './attention';
import { createMockAdminRepository } from './admin-repository.mock';

async function calm() {
  const admin = createMockAdminRepository();
  const health = await admin.health();
  const jobs = { waiting: 3, retrying: 0, failed: 0 };
  const events = { pending: 2, failed: 0, oldest_pending_at: null };
  return {
    health: {
      ...health,
      checked_at: '2026-12-23T05:00:00.000Z',
      services: {
        identity: 'up',
        trip: 'up',
        travel: 'up',
        finance: 'up',
        automation: 'up',
      } as const,
      events: { identity: events, trip: events, finance: events },
      operations: { needs_review: 0, recovering: 1 },
      jobs: { EMAIL: jobs, PUSH: jobs, REMINDER: jobs, PRICE: jobs },
      dead_letters: { ACCOUNT_EMAIL: 0, INVITATION: 0, PRICE_WATCH: 0, DRESSCODE: 0, FINANCE: 0 },
    },
    providers: { travel: [], automation: [] },
    real: await admin.providers(),
  };
}
const ids = (...args: Parameters<typeof findIssues>) => findIssues(...args).map(({ id }) => id);

describe('what needs attention', () => {
  it('is empty when everything answers, and normal waiting work is no problem', async () => {
    const { health, providers } = await calm();
    expect(ids(health, providers)).toEqual([]);
  });

  it('puts a service that is down first and an unchecked one last', async () => {
    const { health, real } = await calm();
    const services = { ...health.services, automation: 'down', travel: 'unknown' } as const;
    expect(ids({ ...health, services }, real)).toEqual([
      'down-automation',
      'limit-PLACES',
      'unchecked-travel',
    ]);
  });

  it('reports events that wait too long, not ones that just arrived', async () => {
    const { health, providers } = await calm();
    const wait = (oldest_pending_at: string) => ({ pending: 1, failed: 0, oldest_pending_at });
    const events = {
      ...health.events,
      trip: wait('2026-12-23T04:59:00.000Z'),
      finance: wait('2026-12-23T04:40:00.000Z'),
    };
    expect(ids({ ...health, events }, providers)).toEqual(['late-finance']);
  });

  it('treats what could not be read as a problem, and what is loading as neither', async () => {
    const { health, providers } = await calm();
    expect(findIssues({ ...health, jobs: null }, { ...providers, travel: null })).toEqual([
      expect.objectContaining({ kind: 'unread', parts: ['jobs', 'travel'] }),
    ]);
    expect(findIssues(null, null)).toEqual([
      expect.objectContaining({ parts: ['health', 'travel', 'automation'] }),
    ]);
    expect(ids(undefined, undefined)).toEqual([]);
  });

  it('is urgent once a daily limit is used up', async () => {
    const { health, real, providers } = await calm();
    const travel = real.travel!.map((row) => ({ ...row, calls_today: row.daily_limit }));
    expect(findIssues(health, { ...providers, travel })[0]).toMatchObject({
      kind: 'limit',
      level: 'critical',
      used: 1,
    });
  });

  it('distinguishes sample weather and fares from missing provider credentials', async () => {
    const { health, real } = await calm();
    const weather = { ...real.travel![0]!, configured: false, source: 'MOCK' };
    const price = { ...real.automation![0]!, configured: true, source: 'MOCK_FLIGHT' };
    expect(ids(health, { travel: [weather], automation: [price] })).toEqual([
      'mock-WEATHER',
      'mock-PRICE',
    ]);
    expect(ids(health, { travel: [{ ...weather, enabled: false }], automation: [] })).toEqual([
      'off-WEATHER',
    ]);
  });
});
