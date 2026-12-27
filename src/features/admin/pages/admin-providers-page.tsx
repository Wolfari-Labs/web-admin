import { CloudSun, MapPin, Route, PlaneTakeoff, Pencil } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Skeleton } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/input';
import { ErrorState } from '@/components/ui/states';
import { toast } from '@/components/ui/toaster';
import { isApiError } from '@/lib/api/client';
import { intlLocale } from '@/lib/format';
import type { AdminProvider, AdminProviders } from '../admin-repository';
import { Meter } from '../charts';
import { PageHeader, Panel } from '../components';
import { useAdminProviders, useProviderChange } from '../queries';
import { ReasonDialog } from '../reason-dialog';
import { useWhen } from '../use-when';

const SERVICES = ['travel', 'automation'] as const;
interface Change {
  service: keyof AdminProviders;
  provider: AdminProvider;
  kind: 'on' | 'off' | 'limit';
}

function ProviderState({ provider }: { provider: AdminProvider }) {
  const { t } = useTranslation();
  const state = !provider.enabled
    ? 'off'
    : provider.source?.startsWith('MOCK')
      ? 'mock'
      : provider.configured
        ? 'on'
        : 'missing';
  const tone = { on: 'success', off: 'neutral', mock: 'special', missing: 'warning' } as const;
  return <Badge tone={tone[state]}>{t(`admin.providers.state.${state}`)}</Badge>;
}

function ChangeDialog({ change, onClose }: { change: Change; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useProviderChange();
  const { service, provider, kind } = change;
  const [limit, setLimit] = useState(String(provider.daily_limit ?? ''));
  const [refused, setRefused] = useState(false);
  const max = provider.max_daily_limit ?? 0;
  const invalid = kind === 'limit' && (!/^[1-9]\d*$/.test(limit) || Number(limit) > max);
  const name = t(`admin.providers.module.${provider.module}.name`);
  return (
    <ReasonDialog
      title={t(`admin.providers.${kind}.title`, { name })}
      confirm={t(`admin.providers.${kind}.button`)}
      variant={kind === 'off' ? 'danger' : undefined}
      pending={save.isPending}
      done={false}
      error={save.error}
      onClose={onClose}
      onSubmit={(reason) => {
        if (invalid) return setRefused(true);
        save.mutate(
          {
            service,
            provider,
            enabled: kind === 'limit' ? provider.enabled : kind === 'on',
            dailyLimit: kind === 'limit' ? Number(limit) : provider.daily_limit,
            reason,
          },
          {
            onSuccess: () => {
              toast({ title: t(`admin.providers.${kind}.done`, { name }), tone: 'success' });
              onClose();
            },
            onError: (error) => {
              if (!isApiError(error) || error.status !== 409) return;
              toast({ title: t('admin.providers.conflict'), tone: 'error' });
              onClose();
            },
          },
        );
      }}
    >
      {kind === 'limit' ? (
        <Field
          label={t('admin.providers.limit.label')}
          hint={t('admin.providers.limit.hint', { max })}
          error={refused && invalid && t('admin.providers.limit.error', { max })}
        >
          {(control) => (
            <Input
              {...control}
              inputMode="numeric"
              value={limit}
              onChange={(event) => setLimit(event.target.value)}
            />
          )}
        </Field>
      ) : (
        <p className="text-sm">
          {kind === 'off'
            ? t(`admin.providers.module.${provider.module}.effect`)
            : t('admin.providers.on.effect')}
        </p>
      )}
    </ReasonDialog>
  );
}

function ProviderPanel({
  provider,
  onChange,
}: {
  provider: AdminProvider;
  onChange: (kind: Change['kind']) => void;
}) {
  const { t, i18n } = useTranslation();
  const when = useWhen();
  const number = new Intl.NumberFormat(intlLocale(i18n.language));
  const id = `provider-${provider.module}`;
  const name = t(`admin.providers.module.${provider.module}.name`);
  const Icon = { WEATHER: CloudSun, PLACES: MapPin, ROUTE: Route, PRICE: PlaneTakeoff }[
    provider.module
  ];
  const toggleLabel = t(`admin.providers.${provider.enabled ? 'off' : 'on'}.button`);
  const facts = [
    ['source', provider.source ?? t('admin.providers.none')],
    [
      'calls',
      provider.calls_today === null
        ? t('admin.providers.uncounted')
        : provider.daily_limit === null
          ? number.format(provider.calls_today)
          : `${number.format(provider.calls_today)} / ${number.format(provider.daily_limit)}`,
    ],
  ] as const;
  const timestamps = [
    ['lastCall', provider.last_call_at],
    ['lastSuccess', provider.last_success_at],
  ] as const;
  return (
    <Panel aria-labelledby={id} className="@container flex min-w-0 flex-col">
      <div
        data-enabled={provider.enabled}
        className="section-heading flex items-center gap-3 border-b px-4 py-3"
      >
        <Icon aria-hidden="true" className="size-5 shrink-0" />
        <h2 id={id} className="min-w-0 flex-1 text-base font-semibold">
          {name}
        </h2>
        <button
          type="button"
          aria-label={toggleLabel + ': ' + name}
          title={toggleLabel}
          aria-pressed={provider.enabled}
          onClick={() => onChange(provider.enabled ? 'off' : 'on')}
          className="group inline-flex h-9 shrink-0 cursor-pointer items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <span className="flex h-6 w-11 items-center rounded-full bg-slate-500 p-1 group-aria-pressed:bg-emerald-700">
            <span className="size-4 rounded-full bg-white shadow-sm transition-transform group-aria-pressed:translate-x-5 motion-reduce:transition-none" />
          </span>
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-3 px-4 py-4">
        <dl className="grid gap-2 text-sm">
          {facts.map(([key, value]) => (
            <div key={key} className="flex flex-wrap justify-between gap-x-3">
              <dt className="text-muted-foreground">{t(`admin.providers.facts.${key}`)}</dt>
              <dd className="flex min-w-0 flex-wrap items-center justify-end gap-2 font-semibold tabular-nums">
                {key === 'source' &&
                  provider.enabled &&
                  (!provider.configured || provider.source?.startsWith('MOCK')) && (
                    <ProviderState provider={provider} />
                  )}
                <span className="wrap-anywhere">{value}</span>
                {key === 'calls' && provider.max_daily_limit !== null && (
                  <button
                    type="button"
                    className="inline-grid size-7 cursor-pointer place-items-center rounded-md text-primary hover:bg-primary-soft focus-visible:outline-2"
                    aria-label={t('admin.providers.limit.open') + ': ' + name}
                    title={t('admin.providers.limit.open')}
                    onClick={() => onChange('limit')}
                  >
                    <Pencil aria-hidden="true" className="size-4" />
                  </button>
                )}
              </dd>
            </div>
          ))}
        </dl>
        {provider.calls_today !== null && provider.daily_limit !== null && (
          <Meter
            label={t('admin.providers.used')}
            value={provider.calls_today}
            max={provider.daily_limit}
            text={new Intl.NumberFormat(intlLocale(i18n.language), {
              style: 'percent',
              maximumFractionDigits: 1,
            }).format(provider.daily_limit ? provider.calls_today / provider.daily_limit : 0)}
          />
        )}
        <dl className="mt-auto grid gap-x-4 gap-y-2 border-t border-border pt-3 text-sm @min-[22rem]:grid-cols-2">
          {timestamps.map(([key, timestamp]) => (
            <div key={key} className="grid gap-0.5">
              <dt className="text-muted-foreground">{t(`admin.providers.facts.${key}`)}</dt>
              <dd>
                {timestamp ? (
                  <time dateTime={timestamp} className="font-semibold tabular-nums">
                    {when(timestamp)}
                  </time>
                ) : (
                  <span className="text-muted-foreground">{t('admin.providers.never')}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Panel>
  );
}

export function AdminProvidersPage() {
  const { t } = useTranslation();
  const providers = useAdminProviders();
  const [change, setChange] = useState<Change | null>(null);
  return (
    <>
      <PageHeader title={t('admin.providers.title')} body={t('admin.providers.body')} />
      {providers.isPending ? (
        <div className="grid gap-4 md:grid-cols-2" role="status" aria-label={t('common.loading')}>
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      ) : !providers.data ? (
        <ErrorState error={providers.error} onRetry={() => void providers.refetch()} />
      ) : (
        <div className="provider-panels grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,max(25rem,45%)),1fr))] gap-4">
          {SERVICES.map((service) =>
            providers.data[service] === null ? (
              <Panel key={service} className="p-4 text-sm font-semibold text-danger">
                {t('admin.providers.unread', {
                  name: t(`admin.overview.service.${service}.name`),
                })}
              </Panel>
            ) : (
              providers.data[service].map((provider) => (
                <ProviderPanel
                  key={provider.module}
                  provider={provider}
                  onChange={(kind) => setChange({ service, provider, kind })}
                />
              ))
            ),
          )}
        </div>
      )}
      {change && <ChangeDialog change={change} onClose={() => setChange(null)} />}
    </>
  );
}
