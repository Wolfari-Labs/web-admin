import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  ChevronRight,
  CircleCheck,
  Info,
  Siren,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { findIssues, type Issue, type Level } from './attention';
import { Panel, Section } from './components';
import { useAdminHealth, useAdminProviders } from './queries';
import { useAgo } from './use-ago';
import { useNumber } from './use-number';
import { useWhen } from './use-when';

const LOOK = {
  critical: { icon: Siren, tone: 'text-danger', chip: 'bg-danger-soft text-danger' },
  warning: { icon: TriangleAlert, tone: 'text-warning', chip: 'bg-warning-soft text-warning' },
  notice: { icon: Info, tone: 'text-info', chip: 'bg-info-soft text-info' },
} as const satisfies Record<Level, { icon: LucideIcon; tone: string; chip: string }>;
const SHOWN = 5;

/** What happened, who feels it, and where to act. */
function useIssueText() {
  const { t } = useTranslation();
  const ago = useAgo();
  const { share } = useNumber();
  return (issue: Issue, now: string): { title: string; effect: string; to: string } => {
    switch (issue.kind) {
      case 'down':
      case 'unchecked': {
        const name = t(`admin.overview.service.${issue.service}.name`);
        const purpose = t(`admin.overview.service.${issue.service}.purpose`);
        return {
          title: t(`admin.attention.${issue.kind}.title`, { name }),
          effect: t(`admin.attention.${issue.kind}.effect`, { purpose }),
          to: '/health',
        };
      }
      case 'events':
        return {
          title: t(`admin.attention.events.${issue.source}`, { count: issue.count }),
          effect: t('admin.attention.events.effect'),
          to: `/work?service=${issue.source}`,
        };
      case 'late':
        return {
          title: t('admin.attention.late.title', {
            name: t(`admin.work.eventsOf.${issue.source}`),
            time: ago(issue.since, now),
          }),
          effect: t('admin.attention.late.effect'),
          to: `/work?service=${issue.source}&state=PENDING`,
        };
      case 'operations':
        return {
          title: t('admin.attention.operations.title', { count: issue.count }),
          effect: t('admin.attention.operations.effect'),
          to: '/work?view=operations',
        };
      case 'job':
        return {
          title: t(`admin.attention.job.${issue.job}.title`, { count: issue.count }),
          effect: t(`admin.attention.job.${issue.job}.effect`),
          to: `/work?view=jobs&kind=${issue.job}`,
        };
      case 'payments':
        return {
          title: t('admin.attention.payments.title', { count: issue.count }),
          effect: t('admin.attention.payments.effect'),
          to: '/payments',
        };
      case 'dead':
        return {
          title: t('admin.attention.dead.title', {
            count: issue.count,
            name: t(`admin.health.queues.${issue.queue}`),
          }),
          effect: t('admin.attention.dead.effect'),
          to: '/health',
        };
      case 'limit':
        return {
          title: t('admin.attention.limit.title', {
            name: t(`admin.providers.module.${issue.module}.name`),
            share: share(issue.used),
          }),
          effect: t(`admin.attention.limit.${issue.used >= 1 ? 'reached' : 'near'}`),
          to: '/providers',
        };
      case 'missing':
      case 'off':
        return {
          title: t(`admin.attention.${issue.kind}`, {
            name: t(`admin.providers.module.${issue.module}.name`),
          }),
          effect: t(`admin.providers.module.${issue.module}.effect`),
          to: '/providers',
        };
      case 'unread':
        return {
          title: t('admin.attention.unread.title'),
          effect: t('admin.attention.unread.effect', {
            names: issue.parts.map((part) => t(`admin.attention.unread.parts.${part}`)).join(', '),
          }),
          to: '/health',
        };
    }
  };
}

/** Undefined until both answers are in, so nothing shows a part of the picture or jumps around. */
function useIssues() {
  const health = useAdminHealth();
  const providers = useAdminProviders();
  if (health.isPending || providers.isPending) return undefined;
  // A failed refresh must not leave an old "all clear" standing.
  return findIssues(health.isError ? null : health.data, providers.isError ? null : providers.data);
}

function useNow() {
  const { data, dataUpdatedAt } = useAdminHealth();
  return data?.checked_at ?? new Date(dataUpdatedAt).toISOString();
}

/** The state of the system as the title of the page, over the map of its services. */
export function Hero({ action, children }: { action: ReactNode; children?: ReactNode }) {
  const { t } = useTranslation();
  const when = useWhen();
  const text = useIssueText();
  const now = useNow();
  const { data } = useAdminHealth();
  const issues = useIssues();
  const first = issues?.[0];
  const urgent = issues?.filter((issue) => issue.level !== 'notice').length ?? 0;
  const StateIcon = first ? LOOK[first.level].icon : CircleCheck;
  const worst = first?.level === 'critical' ? text(first, now) : undefined;
  return (
    <Panel className="@container mb-4 px-5 py-6 sm:px-8" aria-label={t('admin.attention.system')}>
      <div className="grid items-center gap-x-10 gap-y-8 @4xl:grid-cols-[minmax(0,1fr)_34rem]">
        <div className="min-w-0">
          {issues && (
            <p
              className={cn(
                'mb-2 flex items-center gap-2 text-sm font-semibold',
                first ? LOOK[first.level].tone : 'text-success',
              )}
            >
              <StateIcon className="size-4.5" aria-hidden="true" />
              {first ? t(`admin.attention.levels.${first.level}`) : t('admin.overview.state.up')}
            </p>
          )}
          <h1 className="font-display text-3xl leading-[1.15] font-bold text-ink sm:text-4xl">
            {!issues
              ? t('admin.attention.headline.loading')
              : !first
                ? t('admin.attention.headline.clear')
                : worst
                  ? worst.title
                  : urgent
                    ? t('admin.attention.headline.issues', { count: urgent })
                    : t('admin.attention.headline.notices', { count: issues.length })}
          </h1>
          {worst && (
            <p className="mt-3 max-w-lg text-base text-pretty text-foreground">
              {worst.effect}{' '}
              {urgent > 1 && t('admin.attention.headline.others', { count: urgent - 1 })}
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            {worst && (
              <Button asChild>
                <Link to={worst.to}>
                  {t(
                    worst.to === '/health'
                      ? 'admin.attention.open.health'
                      : worst.to === '/providers'
                        ? 'admin.attention.open.providers'
                        : 'admin.attention.open.work',
                  )}
                  <ChevronRight aria-hidden="true" />
                </Link>
              </Button>
            )}
            {action}
          </div>
          <p className="mt-5 text-sm text-muted-foreground tabular-nums">
            {data && t('admin.attention.checkedAt', { time: when(data.checked_at) })}
          </p>
        </div>
        {children}
      </div>
    </Panel>
  );
}

export function AttentionPanel({ className }: { className?: string }) {
  const { t } = useTranslation();
  const text = useIssueText();
  const now = useNow();
  const issues = useIssues();
  const [all, setAll] = useState(false);
  const more = (issues?.length ?? 0) - SHOWN;
  return (
    <Section id="overview-attention" title={t('admin.attention.title')} className={className}>
      {!issues ? (
        <div className="grid gap-2 p-5" role="status" aria-label={t('common.loading')}>
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
        </div>
      ) : issues.length ? (
        <ul className="flex flex-1 flex-col divide-y divide-border">
          {(all ? issues : issues.slice(0, SHOWN)).map((issue) => {
            const { title, effect, to } = text(issue, now);
            const look = LOOK[issue.level];
            const page = to.startsWith('/work')
              ? 'work'
              : to === '/providers'
                ? 'providers'
                : to === '/payments'
                  ? 'payments'
                  : 'health';
            return (
              <li key={issue.id} className="flex flex-1">
                <Link
                  to={to}
                  className="grid flex-1 items-center gap-x-3 gap-y-1 px-5 py-3 text-sm hover:bg-surface-muted/60 sm:grid-cols-[7.5rem_minmax(0,1fr)_auto]"
                >
                  <span
                    className={cn(
                      'inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs leading-none font-semibold whitespace-nowrap',
                      look.chip,
                    )}
                  >
                    <look.icon className="size-3.5" aria-hidden="true" />
                    {t(`admin.attention.levels.${issue.level}`)}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[0.9375rem] font-semibold text-ink">{title}</span>
                    <span className="block text-muted-foreground">{effect}</span>
                  </span>
                  <span className="hidden items-center gap-1 text-primary sm:flex">
                    {t(`admin.attention.open.${page}`)}
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-5 py-4 text-sm text-muted-foreground">{t('admin.attention.clearBody')}</p>
      )}
      {more > 0 && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="min-h-11 border-t border-border text-sm text-primary hover:bg-surface-muted/60"
        >
          {all ? t('admin.attention.less') : t('admin.attention.more', { count: more })}
        </button>
      )}
    </Section>
  );
}
