import type { AdminHealth, AdminOverview, AdminProvider, AdminProviders } from './admin-repository';

type Service = keyof AdminOverview['services'];
type EventSource = keyof AdminHealth['events'];
type Job = keyof NonNullable<AdminHealth['jobs']>;
type Queue = keyof NonNullable<AdminHealth['dead_letters']>;
type Module = AdminProvider['module'];
export type Level = 'critical' | 'warning' | 'notice';
/** A part of the picture that is missing. Never treated as "no problem". */
export type Part =
  'health' | EventSource | 'operations' | 'jobs' | 'payments' | 'dead' | 'travel' | 'automation';

export type Issue = { id: string; level: Level } & (
  | { kind: 'down' | 'unchecked'; service: Service }
  | { kind: 'events'; source: EventSource; count: number }
  | { kind: 'late'; source: EventSource; since: string }
  | { kind: 'operations'; count: number }
  | { kind: 'job'; job: Job; count: number }
  | { kind: 'payments'; count: number }
  | { kind: 'dead'; queue: Queue; count: number }
  | { kind: 'limit'; module: Module; used: number }
  | { kind: 'missing' | 'off'; module: Module }
  | { kind: 'unread'; parts: Part[] }
);

const SERVICES = ['identity', 'trip', 'finance', 'travel', 'automation'] as const;
const EVENTS = ['identity', 'trip', 'finance'] as const;
const JOBS = ['EMAIL', 'PUSH', 'REMINDER', 'PRICE'] as const;
const QUEUES = ['ACCOUNT_EMAIL', 'INVITATION', 'PRICE_WATCH', 'DRESSCODE', 'FINANCE'] as const;
/** Events normally leave within seconds. */
export const LATE_MS = 15 * 60_000;
export const NEAR_LIMIT = 0.9;
const ORDER: Record<Level, number> = { critical: 0, warning: 1, notice: 2 };

/**
 * Everything an operator should act on, most urgent first. `null` stands for an answer that could
 * not be read; `undefined` for one that is still on its way.
 */
export function findIssues(
  health: AdminHealth | null | undefined,
  providers: AdminProviders | null | undefined,
): Issue[] {
  const issues: Issue[] = [];
  const unread: Part[] = [];

  if (health === null) unread.push('health');
  else if (health) {
    for (const service of SERVICES) {
      const state = health.services[service];
      if (state === 'down')
        issues.push({ id: `down-${service}`, level: 'critical', kind: 'down', service });
      if (state === 'unknown')
        issues.push({ id: `unchecked-${service}`, level: 'notice', kind: 'unchecked', service });
    }
    const now = Date.parse(health.checked_at);
    for (const source of EVENTS) {
      const queue = health.events[source];
      if (!queue) unread.push(source);
      else if (queue.failed)
        issues.push({
          id: `events-${source}`,
          level: 'warning',
          kind: 'events',
          source,
          count: queue.failed,
        });
      const since = queue?.oldest_pending_at;
      if (since && now - Date.parse(since) > LATE_MS)
        issues.push({ id: `late-${source}`, level: 'warning', kind: 'late', source, since });
    }
    if (!health.operations) unread.push('operations');
    else if (health.operations.needs_review)
      issues.push({
        id: 'operations',
        level: 'warning',
        kind: 'operations',
        count: health.operations.needs_review,
      });
    if (!health.jobs) unread.push('jobs');
    else
      for (const job of JOBS) {
        const count = health.jobs[job].failed;
        if (count) issues.push({ id: `job-${job}`, level: 'warning', kind: 'job', job, count });
      }
    if (!health.payments) unread.push('payments');
    // Nothing in the console closes these, so they are a reminder and not an alarm that stays on.
    else if (health.payments.unclaimed)
      issues.push({
        id: 'payments',
        level: 'notice',
        kind: 'payments',
        count: health.payments.unclaimed,
      });
    if (QUEUES.some((queue) => health.dead_letters?.[queue] == null)) unread.push('dead');
    for (const queue of QUEUES) {
      const count = health.dead_letters?.[queue];
      if (count) issues.push({ id: `dead-${queue}`, level: 'warning', kind: 'dead', queue, count });
    }
  }

  for (const service of ['travel', 'automation'] as const) {
    if (providers === undefined) break;
    const list = providers?.[service];
    if (!list) {
      unread.push(service);
      continue;
    }
    for (const { module, enabled, configured, calls_today: calls, daily_limit: limit } of list) {
      if (!enabled) issues.push({ id: `off-${module}`, level: 'notice', kind: 'off', module });
      else if (!configured)
        issues.push({ id: `missing-${module}`, level: 'warning', kind: 'missing', module });
      else if (calls !== null && limit && calls / limit >= NEAR_LIMIT)
        issues.push({
          id: `limit-${module}`,
          level: calls >= limit ? 'critical' : 'warning',
          kind: 'limit',
          module,
          used: calls / limit,
        });
    }
  }

  if (unread.length) issues.push({ id: 'unread', level: 'warning', kind: 'unread', parts: unread });
  return issues.sort((a, b) => ORDER[a.level] - ORDER[b.level]);
}
