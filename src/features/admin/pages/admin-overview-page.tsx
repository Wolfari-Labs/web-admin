import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/states';
import { cn } from '@/lib/utils';
import { ActivityPanel } from '../activity-panel';
import type { AdminHealth, AdminOverview, AdminProvider } from '../admin-repository';
import { AttentionPanel, Hero } from '../attention-panel';
import { LimitRing, MiniBars } from '../charts';
import { Section } from '../components';
import { failedWork, waitingWork } from '../failed-work';
import { sum, weekChange } from '../growth';
import { GrowthChart } from '../growth-chart';
import { CustomizeMenu } from '../overview-blocks';
import { useAdminGrowth, useAdminHealth, useAdminOverview, useAdminProviders } from '../queries';
import { ServiceMap } from '../service-map';
import { useAgo } from '../use-ago';
import { useHiddenBlocks, type Block } from '../use-hidden-blocks';
import { useNumber } from '../use-number';
import { WorkTable } from '../work-table';

/** One figure with what it means below. Null: could not be read. Undefined: still loading. */
function Figure({
  kind,
  value,
  to,
  chart,
  note,
  children,
}: {
  kind: 'waiting' | 'locked' | 'users' | 'trips';
  value: number | null | undefined;
  to: string;
  chart?: ReactNode;
  /** A second figure with a list of its own. */
  note?: { to: string; text: string };
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const { count } = useNumber();
  return (
    <li className="flex flex-col border-border even:border-l max-xl:nth-[n+3]:border-t xl:not-first:border-l">
      <Link
        to={to}
        className={cn(
          'flex flex-col px-4 pt-4 text-sm hover:bg-surface-muted/60 focus-visible:-outline-offset-3 sm:px-5',
          !note && 'flex-1 pb-4',
        )}
      >
        <span className="text-muted-foreground">{t(`admin.overview.tiles.${kind}`)}</span>
        <span className="mt-1 mb-1.5 flex flex-wrap items-end justify-between gap-2">
          {value === null ? (
            <span className="font-medium text-danger">{t('admin.overview.unread')}</span>
          ) : (
            <span className="font-display text-3xl leading-10 font-bold text-ink">
              {value === undefined ? '…' : count(value)}
            </span>
          )}
          {chart && <span className="hidden sm:block">{chart}</span>}
        </span>
        {children && <span className="block text-muted-foreground">{children}</span>}
      </Link>
      {note && (
        <Link
          to={note.to}
          className="px-4 pb-4 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:-outline-offset-3 sm:px-5"
        >
          {note.text}
        </Link>
      )}
    </li>
  );
}

function DailyBars({ of }: { of: 'users' | 'trips' }) {
  const { data } = useAdminGrowth(of);
  return data ? <MiniBars values={data.slice(-14).map((day) => day.count)} /> : null;
}

/** How this week compares with the one before. */
function Trend({ of, note }: { of: 'users' | 'trips'; note: string }) {
  const { t } = useTranslation();
  const { share } = useNumber();
  const { data } = useAdminGrowth(of);
  const change = data ? weekChange(data) : null;
  return (
    <>
      {change !== null && (
        <span className="block">
          <span className="font-semibold">
            {change > 0 && '+'}
            {share(change)}
          </span>{' '}
          {t('admin.overview.growth.versus')}
        </span>
      )}
      <span className="block">{note}</span>
    </>
  );
}

/** The longest any event has waited; null when nothing waits. */
function oldest({ events }: AdminHealth) {
  return (
    [events.identity, events.trip, events.finance]
      .flatMap((queue) => queue?.oldest_pending_at ?? [])
      .sort()[0] ?? null
  );
}

function Tiles({ overview: { users, trips } }: { overview: AdminOverview }) {
  const { t } = useTranslation();
  const ago = useAgo();
  const health = useAdminHealth();
  const since = health.data ? oldest(health.data) : null;
  return (
    <ul
      aria-label={t('admin.overview.users')}
      className="grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-surface shadow-card xl:grid-cols-4"
    >
      <Figure
        kind="waiting"
        value={health.data ? waitingWork(health.data) : health.isError ? null : undefined}
        to="/health"
      >
        {health.data && (
          <>
            {failedWork(health.data) === null
              ? t('admin.overview.notes.partial')
              : since
                ? t('admin.overview.notes.oldest', { time: ago(since, health.data.checked_at) })
                : t('admin.overview.notes.onTime')}
          </>
        )}
      </Figure>
      <Figure
        kind="locked"
        value={users.locked}
        to="/users?status=LOCKED"
        note={{
          to: '/users?status=ACTIVE&verified=false',
          text: t('admin.overview.notes.unverified', { count: users.unverified }),
        }}
      />
      <Figure
        kind="users"
        value={users.new_last_7_days}
        to="/users"
        chart={<DailyBars of="users" />}
      >
        <Trend of="users" note={t('admin.overview.notes.total', { count: users.total })} />
      </Figure>
      <Figure
        kind="trips"
        value={trips && trips.new_last_7_days}
        to="/trips"
        chart={trips && <DailyBars of="trips" />}
      >
        {trips && (
          <Trend of="trips" note={t('admin.overview.notes.open', { count: trips.active })} />
        )}
      </Figure>
    </ul>
  );
}

function More({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-6 items-center text-sm text-primary underline-offset-4 hover:underline"
    >
      {children}
    </Link>
  );
}

function Unread() {
  const { t } = useTranslation();
  return <p className="px-5 py-4 text-sm font-medium text-danger">{t('admin.overview.unread')}</p>;
}

function Segments<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex rounded-md border border-input shadow-card"
    >
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          className={cn(
            'min-h-8 border-input px-3 text-sm text-muted-foreground not-first:border-l first:rounded-l-[5px] last:rounded-r-[5px] hover:text-foreground',
            value === option.id &&
              'bg-primary-soft font-medium text-primary-soft-foreground hover:text-primary-soft-foreground',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const SPANS = [7, 14, 30] as const;

function GrowthPanel() {
  const { t } = useTranslation();
  const { count } = useNumber();
  const [of, setOf] = useState<'users' | 'trips'>('users');
  const [span, setSpan] = useState<(typeof SPANS)[number]>(30);
  const growth = useAdminGrowth(of);
  const days = growth.data?.slice(-span);
  return (
    <Section
      id="overview-growth"
      title={t('admin.overview.growth.title')}
      aside={
        <div className="flex flex-wrap gap-2">
          <Segments
            label={t('admin.overview.growth.span')}
            value={span}
            options={SPANS.map((id) => ({
              id,
              label: t('admin.overview.growth.days', { count: id }),
            }))}
            onChange={setSpan}
          />
          <Segments
            label={t('admin.overview.growth.show')}
            value={of}
            options={(['users', 'trips'] as const).map((id) => ({
              id,
              label: t(`admin.overview.growth.tabs.${id}`),
            }))}
            onChange={setOf}
          />
        </div>
      }
      className="xl:flex-[2]"
    >
      <div className="px-5 pt-4 pb-5">
        {days && days.length > 1 ? (
          <>
            <p className="mb-1 flex flex-wrap items-baseline gap-x-2 text-base">
              <strong className="font-display text-3xl font-bold text-ink">
                {count(sum(days))}
              </strong>
              <strong className="font-semibold text-ink">
                {t(`admin.overview.growth.unit.${of}`)}
              </strong>
              {t('admin.overview.growth.period', { count: days.length })}
            </p>
            <GrowthChart
              key={`${of}-${span}`}
              days={days}
              label={t(`admin.overview.growth.unit.${of}`)}
            />
          </>
        ) : growth.isPending ? (
          <Skeleton className="h-64" />
        ) : (
          <Unread />
        )}
      </div>
    </Section>
  );
}

function WorkPanel() {
  const { t } = useTranslation();
  const health = useAdminHealth();
  return (
    <Section
      id="overview-work"
      title={t('admin.overview.work.title')}
      aside={<More to="/health">{t('admin.overview.work.more')}</More>}
      className="xl:flex-[2]"
    >
      {health.data ? (
        <WorkTable health={health.data} />
      ) : health.isError ? (
        <Unread />
      ) : (
        <Skeleton className="m-5 h-60" />
      )}
    </Section>
  );
}

function ProvidersPanel() {
  const { t } = useTranslation();
  const { count } = useNumber();
  const providers = useAdminProviders();
  const known = [...(providers.data?.travel ?? []), ...(providers.data?.automation ?? [])];
  const name = (module: AdminProvider['module']) => t(`admin.providers.module.${module}.name`);
  return (
    <Section
      id="overview-providers"
      title={t('admin.overview.providers.title')}
      aside={<More to="/providers">{t('admin.overview.providers.more')}</More>}
      className="xl:flex-1"
    >
      {providers.data ? (
        <>
          {(['travel', 'automation'] as const)
            .filter((service) => providers.data[service] === null)
            .map((service) => (
              <p key={service} className="px-5 pt-4 text-sm font-medium text-danger">
                {t('admin.providers.unread', { name: t(`admin.overview.service.${service}.name`) })}
              </p>
            ))}
          <ul className="flex flex-1 flex-wrap content-center justify-around gap-4 px-5 py-5">
            {known.map(
              ({ module, calls_today: calls, daily_limit: limit }) =>
                calls !== null &&
                limit !== null && (
                  <li key={module} className="grid justify-items-center gap-2 text-center text-sm">
                    <LimitRing label={name(module)} value={calls} max={limit} />
                    <span>
                      <span className="block font-semibold text-ink">{name(module)}</span>
                      <span className="block text-muted-foreground tabular-nums">
                        {count(calls)} / {count(limit)}
                      </span>
                    </span>
                  </li>
                ),
            )}
          </ul>
          <ul className="divide-y divide-border border-t border-border">
            {known.map(
              ({ module, calls_today: calls, daily_limit: limit }) =>
                (calls === null || limit === null) && (
                  <li
                    key={module}
                    className="flex flex-wrap justify-between gap-x-3 px-5 py-3 text-sm"
                  >
                    <span className="text-ink">{name(module)}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {calls === null
                        ? t('admin.providers.uncounted')
                        : t('admin.overview.providers.unlimited', { count: calls })}
                    </span>
                  </li>
                ),
            )}
          </ul>
        </>
      ) : providers.isError ? (
        <Unread />
      ) : (
        <Skeleton className="m-5 h-40" />
      )}
    </Section>
  );
}

export function AdminOverviewPage() {
  const { t } = useTranslation();
  const overview = useAdminOverview();
  const health = useAdminHealth();
  const [hidden, setHidden] = useHiddenBlocks();
  const show = (block: Block) => !hidden.includes(block);
  const services = health.data?.services ?? overview.data?.services;
  const row = 'flex flex-col gap-4 xl:flex-row';
  return (
    <>
      <Hero action={<CustomizeMenu hidden={hidden} onChange={setHidden} />}>
        {show('services') && services && <ServiceMap services={services} />}
      </Hero>
      <div className="relative grid grid-cols-[minmax(0,1fr)] gap-4">
        {overview.isPending ? (
          <div role="status" aria-label={t('common.loading')}>
            <Skeleton className="h-36" />
          </div>
        ) : overview.data ? (
          <Tiles overview={overview.data} />
        ) : (
          <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />
        )}
        <div className={row}>
          <AttentionPanel className="xl:flex-[2]" />
          {show('providers') && <ProvidersPanel />}
        </div>
        {(show('growth') || show('activity')) && (
          <div className={row}>
            {show('growth') && <GrowthPanel />}
            {show('activity') && <ActivityPanel className="xl:flex-1" />}
          </div>
        )}
        {show('work') && <WorkPanel />}
      </div>
    </>
  );
}
