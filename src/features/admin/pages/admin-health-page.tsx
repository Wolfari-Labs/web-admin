import { MetricsPanel } from '../metrics-panel';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/states';
import { PageHeader, Section, ServicesPanel } from '../components';
import { useAdminHealth } from '../queries';
import { useWhen } from '../use-when';
import { WorkTable } from '../work-table';

const QUEUES = ['ACCOUNT_EMAIL', 'INVITATION', 'PRICE_WATCH', 'DRESSCODE', 'FINANCE'] as const;

export function AdminHealthPage() {
  const { t } = useTranslation();
  const when = useWhen();
  const health = useAdminHealth();
  return (
    <>
      <PageHeader title={t('admin.health.title')} body={t('admin.health.body')}>
        {health.data && (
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
        )}
      </PageHeader>
      {health.isPending ? (
        <div className="grid gap-4" role="status" aria-label={t('common.loading')}>
          <Skeleton className="h-60" />
          <Skeleton className="h-60" />
        </div>
      ) : !health.data ? (
        <ErrorState error={health.error} onRetry={() => void health.refetch()} />
      ) : (
        <div className="health-panels grid grid-cols-[minmax(0,1fr)] gap-4">
          <MetricsPanel metrics={health.data.metrics} />
          <div className="grid gap-4 lg:grid-cols-2">
            <ServicesPanel services={health.data.services} />
            <Section id="admin-dead" title={t('admin.health.dead')}>
              <p className="px-5 pt-3 pb-1 text-sm text-muted-foreground">
                {t('admin.health.deadBody')}
              </p>
              <ul className="divide-y divide-border">
                {QUEUES.map((queue) => {
                  const count = health.data.dead_letters?.[queue];
                  return (
                    <li key={queue} className="flex justify-between gap-3 px-5 py-2.5 text-sm">
                      <span className="text-ink">{t(`admin.health.queues.${queue}`)}</span>
                      <span
                        className={
                          count === 0 ? 'tabular-nums' : 'font-medium text-danger tabular-nums'
                        }
                      >
                        {count ?? t('admin.overview.unread')}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Section>
          </div>
          <Section id="admin-work" title={t('admin.health.work')}>
            <WorkTable health={health.data} />
          </Section>
        </div>
      )}
    </>
  );
}
