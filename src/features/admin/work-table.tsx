import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { AdminHealth } from './admin-repository';
import { LegendDot, StackedBar } from './charts';
import { cell } from './components';

const EVENTS = ['identity', 'trip', 'finance'] as const;
const JOBS = ['EMAIL', 'PUSH', 'REMINDER', 'PRICE'] as const;

/** One line per kind of work. A part that could not be read says so instead of showing zero. */
export function WorkTable({ health }: { health: AdminHealth }) {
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
    {
      id: 'payments',
      name: t('admin.nav_items.payments'),
      waiting: health.payments?.waiting_holder,
      failed: health.payments?.unclaimed,
      to: '/payments',
    },
  ];
  const max = Math.max(1, ...rows.map((row) => (row.waiting ?? 0) + (row.failed ?? 0)));
  const bar = (row: (typeof rows)[number]) => (
    <StackedBar
      max={max}
      parts={[
        { tone: 'waiting', value: row.waiting ?? 0 },
        { tone: 'bad', value: row.failed ?? 0 },
      ]}
    />
  );
  return (
    <table aria-label={t('admin.health.work')} className="w-full text-left text-sm">
      <thead className="border-b border-border bg-surface-muted/60 text-xs text-muted-foreground">
        <tr>
          <th scope="col" className="px-5 py-2 font-medium">
            {t('admin.health.columns.name')}
          </th>
          <td aria-hidden="true" className="hidden w-2/5 sm:table-cell" />
          {(['waiting', 'failed'] as const).map((column) => (
            <th key={column} scope="col" className="px-5 py-2 font-medium whitespace-nowrap">
              <span className="inline-flex items-center gap-2">
                <LegendDot tone={column === 'failed' ? 'bad' : 'waiting'} />
                {t(`admin.health.columns.${column}`)}
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((row) => (
          <tr key={row.id} className="hover:bg-surface-muted/60">
            <th scope="row" className={`${cell} font-normal text-ink`}>
              {row.name}
              {row.failed !== undefined && (
                <span className="mt-1.5 block sm:hidden">{bar(row)}</span>
              )}
            </th>
            {row.failed === undefined ? (
              <>
                <td aria-hidden="true" className="hidden sm:table-cell" />
                <td colSpan={2} className={`${cell} font-semibold text-danger`}>
                  {t('admin.overview.unread')}
                </td>
              </>
            ) : (
              <>
                <td aria-hidden="true" className="hidden sm:table-cell">
                  {bar(row)}
                </td>
                <td className={`${cell} tabular-nums`}>{row.waiting}</td>
                <td className={`${cell} tabular-nums`}>
                  {row.failed ? (
                    <Link
                      to={row.to}
                      aria-label={t('admin.health.openFailed', {
                        name: row.name,
                        count: row.failed,
                      })}
                      className="inline-flex min-h-6 items-center font-medium text-danger underline underline-offset-4"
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
