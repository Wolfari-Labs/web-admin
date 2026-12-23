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

/** What is still queued, counting only the parts that answered. */
export function waitingWork({ events, operations, jobs }: AdminHealth): number {
  const queues = [events.identity, events.trip, events.finance].map((queue) => queue?.pending ?? 0);
  const kinds = jobs ? Object.values(jobs).map((job) => job.waiting + job.retrying) : [];
  return [...queues, operations?.recovering ?? 0, ...kinds].reduce((sum, n) => sum + n, 0);
}
