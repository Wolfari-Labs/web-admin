import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/states';
import { intlLocale } from '@/lib/format';
import { PageHeader, ServicesPanel } from '../components';
import { failedWork } from '../failed-work';
import { useAdminHealth, useAdminOverview } from '../queries';

export function AdminOverviewPage() {
  const { t, i18n } = useTranslation();
  const overview = useAdminOverview();
  const health = useAdminHealth();
  const failed = health.data ? failedWork(health.data) : health.isError ? null : undefined;
  const format = new Intl.NumberFormat(intlLocale(i18n.language));
  const users = overview.data?.users;
  const trips = overview.data?.trips;
  const tiles = users
    ? [
        { id: 'total', value: users.total, to: '/users' },
        { id: 'active', value: users.active, to: '/users?status=ACTIVE' },
        { id: 'locked', value: users.locked, to: '/users?status=LOCKED' },
        { id: 'unverified', value: users.unverified },
        { id: 'new_last_7_days', value: users.new_last_7_days },
        { id: 'trips_active', value: trips?.active ?? null, to: '/trips?status=ACTIVE' },
        {
          id: 'trips_archived',
          value: trips?.archived ?? null,
          to: '/trips?status=ARCHIVED',
        },
        { id: 'trips_new', value: trips?.new_last_7_days ?? null },
        { id: 'failed_work', value: failed, to: '/health' },
      ]
    : [];
  return (
    <>
      <PageHeader title={t('admin.overview.title')} body={t('admin.overview.body')} />
      {overview.isPending ? (
        <div className="grid gap-4" role="status" aria-label={t('common.loading')}>
          <Skeleton className="h-28" />
          <Skeleton className="h-60" />
        </div>
      ) : overview.isError ? (
        <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />
      ) : (
        <div className="grid gap-6">
          <ul
            aria-label={t('admin.overview.users')}
            className="grid grid-cols-2 gap-3 sm:grid-cols-3"
          >
            {tiles.map(({ id, value, to }) => {
              const content = (
                <>
                  <span className="text-sm font-medium text-muted-foreground">
                    {t(`admin.overview.tiles.${id as 'total'}`)}
                  </span>
                  <span className="text-3xl font-extrabold tracking-[-0.02em] text-ink tabular-nums">
                    {value === null ? (
                      <span className="text-sm font-semibold tracking-normal text-danger">
                        {t('admin.overview.unread')}
                      </span>
                    ) : value === undefined ? (
                      '…'
                    ) : (
                      format.format(value)
                    )}
                  </span>
                </>
              );
              const box = 'grid gap-1 rounded-md border border-border bg-surface px-4 py-3.5';
              return (
                <li key={id} className="grid">
                  {to ? (
                    <Link to={to} className={`${box} hover:border-primary`}>
                      {content}
                    </Link>
                  ) : (
                    <div className={box}>{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
          <ServicesPanel services={overview.data.services} />
        </div>
      )}
    </>
  );
}
