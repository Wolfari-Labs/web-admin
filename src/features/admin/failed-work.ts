import type { AdminHealth } from './admin-repository';

/** Everything an operator should look at; null when any part could not be read. */
export function failedWork({ events, operations, jobs }: AdminHealth): number | null {
  if (!events.identity || !events.trip || !events.finance || !operations || !jobs) return null;
  return [
    events.identity.failed,
    events.trip.failed,
    events.finance.failed,
    operations.needs_review,
    jobs.EMAIL.failed,
    jobs.PUSH.failed,
    jobs.REMINDER.failed,
    jobs.PRICE.failed,
  ].reduce((sum, count) => sum + count, 0);
}
