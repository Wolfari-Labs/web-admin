import { useTranslation } from 'react-i18next';
import { intlLocale } from '@/lib/format';
import type { AdminHealth } from './admin-repository';
import { Section } from './components';

export function MetricsPanel({ metrics: m }: { metrics: AdminHealth['metrics'] }) {
  const { t, i18n } = useTranslation();
  const format = new Intl.NumberFormat(intlLocale(i18n.language), { maximumFractionDigits: 2 });
  function row(name: string, value: number | null | undefined, unit = '', meter = false) {
    const n = value != null && Number.isFinite(value) ? value : null;
    const severity = meter && n !== null && n >= 80 ? (n >= 90 ? 'critical' : 'warning') : null;
    const fill =
      severity === 'critical' ? 'bg-danger' : severity === 'warning' ? 'bg-sun' : 'bg-ink';
    return (
      <div className="px-5 py-3">
        <div className="flex items-center justify-between gap-3 text-sm">
          <dt className="text-muted-foreground">{name}</dt>
          <dd className="flex flex-wrap items-center justify-end gap-2 font-semibold tabular-nums">
            {severity && (
              <span
                className={
                  severity === 'critical'
                    ? 'rounded-md bg-danger-soft px-2 py-1 text-xs text-danger'
                    : 'rounded-md bg-warning-soft px-2 py-1 text-xs text-warning'
                }
              >
                {t(`admin.monitoring.${severity}`)}
              </span>
            )}
            {n === null
              ? t('admin.monitoring.missing')
              : format.format(unit === ' GiB' ? n / 2 ** 30 : n) + unit}
          </dd>
        </div>
        {meter && n !== null && (
          <div aria-hidden className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
            <div
              className={`h-full rounded-full ${fill}`}
              style={{ width: Math.min(100, Math.max(0, n)) + '%' }}
            />
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section id="resources" title={t('admin.monitoring.resources')}>
        <dl className="divide-y divide-border">
          {row('CPU', m?.cpu, '%', true)}
          {row('RAM', m?.ram, '%', true)}
          {row(t('admin.monitoring.disk'), m?.disk, '%', true)}
          {row('MinIO', m?.minio, ' GiB')}
          {row('PostgreSQL', m?.database?.bytes, ' GiB')}
        </dl>
        <p className="mt-auto px-5 pb-4 text-xs text-muted-foreground">
          {t('admin.monitoring.scope')}
        </p>
      </Section>
      <Section id="performance" title={t('admin.monitoring.performance')}>
        <dl className="divide-y divide-border">
          {row(t('admin.monitoring.latency'), m?.latency_ms, ' ms')}
          {row(t('admin.monitoring.errors'), m?.error_rate, '%')}
          {row(t('admin.monitoring.connections'), m?.database?.connections)}
          {row(t('admin.monitoring.queued'), m?.queued)}
        </dl>
        <p className="mt-auto px-5 pb-4 text-xs text-muted-foreground">
          {t('admin.monitoring.window')}
        </p>
      </Section>
    </div>
  );
}
