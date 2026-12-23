import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/states';
import type { AdminHealth } from '../admin-repository';
import { cell, PageHeader, Panel, ServicesPanel } from '../components';
import { useAdminHealth } from '../queries';
import { useWhen } from '../use-when';

const EVENTS = ['identity', 'trip', 'finance'] as const;
const QUEUES = ['ACCOUNT_EMAIL', 'INVITATION', 'PRICE_WATCH', 'DRESSCODE', 'FINANCE'] as const;
const JOBS = ['EMAIL', 'PUSH', 'REMINDER', 'PRICE'] as const;

/** One line per kind of work. A part that could not be read says so instead of showing zero. */
function WorkTable({ health }: { health: AdminHealth }) {
  const { t } = useTranslation();
  const rows = [
    ...EVENTS.map((service) => {
      const queue = health.events[service];
      return {
        id: service,
        name: t(`admin.work.eventsOf.${service}`),
        waiting: queue?.pending,
        failed: queue?.failed,
        to: `/work?service=${service}`,
      };
    }),
    {
      id: 'operations',
      name: t('admin.work.views.operations'),
      waiting: health.operations?.recovering,
      failed: health.operations?.needs_review,
      to: '/work?view=operations',
    },
    ...JOBS.map((kind) => {
      const jobs = health.jobs?.[kind];
      return {
        id: kind,
        name: t(`admin.work.kinds.${kind}`),
        waiting: jobs && jobs.waiting + jobs.retrying,
        failed: jobs?.failed,
        to: `/work?view=jobs&kind=${kind}`,
      };
    }),
  ];
  return (
    <table aria-label={t('admin.health.work')} className="w-full text-left text-sm">
      <thead className="bg-surface-muted text-xs text-muted-foreground">
        <tr>
          {(['name', 'waiting', 'failed'] as const).map((column) => (
            <th key={column} scope="col" className="px-4 py-2.5 font-semibold">
              {t(`admin.health.columns.${column}`)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((row) => (
          <tr key={row.id}>
            <th scope="row" className={`${cell} font-semibold`}>
              {row.name}
            </th>
            {row.failed === undefined ? (
              <td colSpan={2} className={`${cell} font-semibold text-danger`}>
                {t('admin.overview.unread')}
              </td>
            ) : (
              <>
                <td className={`${cell} tabular-nums`}>{row.waiting}</td>
                <td className={`${cell} tabular-nums`}>
                  {row.failed ? (
                    <Link
                      to={row.to}
                      aria-label={t('admin.health.openFailed', {
                        name: row.name,
                        count: row.failed,
                      })}
                      className="inline-flex min-h-6 items-center font-bold text-danger underline underline-offset-4"
                    >
                      {row.failed}
                    </Link>
                  ) : (
                    0
                  )}
                </td>
              </>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function AdminHealthPage() {
  const { t } = useTranslation();
  const when = useWhen();
  const health = useAdminHealth();
  return (
    <>
      <PageHeader title={t('admin.health.title')} body={t('admin.health.body')} />
      {health.isPending ? (
        <div className="grid gap-4" role="status" aria-label={t('common.loading')}>
          <Skeleton className="h-60" />
          <Skeleton className="h-60" />
        </div>
      ) : !health.data ? (
        <ErrorState error={health.error} onRetry={() => void health.refetch()} />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              size="sm"
              variant="outline"
              loading={health.isFetching}
              onClick={() => void health.refetch()}
            >
              {t('admin.health.refresh')}
            </Button>
            <span role="status" className="text-sm text-muted-foreground tabular-nums">
              {health.isRefetchError
                ? t('admin.table.moreFailed')
                : t('admin.health.checkedAt', { time: when(health.data.checked_at) })}
            </span>
          </div>
          <Panel aria-labelledby="admin-work">
            <h2 id="admin-work" className="px-4 pt-4 pb-2 text-base font-bold text-ink">
              {t('admin.health.work')}
            </h2>
            <WorkTable health={health.data} />
          </Panel>
          <Panel aria-labelledby="admin-dead">
            <h2 id="admin-dead" className="px-4 pt-4 text-base font-bold text-ink">
              {t('admin.health.dead')}
            </h2>
            <p className="px-4 pt-1 pb-2 text-sm text-muted-foreground">
              {t('admin.health.deadBody')}
            </p>
            <ul className="divide-y divide-border">
              {QUEUES.map((queue) => {
                const count = health.data.dead_letters?.[queue];
                return (
                  <li key={queue} className="flex justify-between gap-3 px-4 py-3 text-sm">
                    <span className="font-semibold">{t(`admin.health.queues.${queue}`)}</span>
                    <span
                      className={
                        count === 0 ? 'tabular-nums' : 'font-bold text-danger tabular-nums'
                      }
                    >
                      {count ?? t('admin.overview.unread')}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Panel>
          <ServicesPanel services={health.data.services} />
        </div>
      )}
    </>
  );
}
