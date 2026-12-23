import type { ComponentProps, ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Search, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge, Skeleton } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/states';
import { cn } from '@/lib/utils';
import type { AdminOverview, AdminUser, Page, TripStatus } from './admin-repository';
import { SERVICE_TONE, TRIP_TONE, USER_TONE } from './status';

export function PageHeader({
  title,
  body,
  back,
  children,
}: {
  back?: { to: string; label: string };
  title: string;
  body?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-5">
      {back && (
        <Link
          to={back.to}
          className="-mt-2 mb-1 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid min-w-0 gap-0.5">
          <h1 className="font-display text-2xl leading-tight font-bold break-words text-ink">
            {title}
          </h1>
          {body && <p className="break-words text-muted-foreground">{body}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}

export function Panel({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      className={cn(
        'overflow-hidden rounded-lg border border-border bg-surface shadow-card',
        className,
      )}
      {...props}
    />
  );
}

export function UserBadges({ user }: { user: Pick<AdminUser, 'status' | 'system_role'> }) {
  const { t } = useTranslation();
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      <Badge tone={USER_TONE[user.status]}>{t(`admin.users.status.${user.status}`)}</Badge>
      {user.system_role === 'ADMIN' && (
        <Badge tone="special">
          <ShieldCheck className="size-3" aria-hidden="true" />
          {t('admin.users.operator')}
        </Badge>
      )}
    </span>
  );
}

export function TripBadge({ status }: { status: TripStatus }) {
  const { t } = useTranslation();
  return <Badge tone={TRIP_TONE[status]}>{t(`admin.trips.status.${status}`)}</Badge>;
}

const SERVICES = ['identity', 'trip', 'finance', 'travel', 'automation'] as const;
const STATE_ORDER = { down: 0, unknown: 1, up: 2 } as const;

/** What each service does for users comes first; one that is down moves to the top. */
export function ServicesPanel({
  services,
  className,
}: {
  services: AdminOverview['services'];
  className?: string;
}) {
  const { t } = useTranslation();
  const sorted = [...SERVICES].sort((a, b) => STATE_ORDER[services[a]] - STATE_ORDER[services[b]]);
  return (
    <Section id="admin-services" title={t('admin.overview.services')} className={className}>
      <ul className="flex flex-1 flex-col divide-y divide-border">
        {sorted.map((name) => {
          const state = services[name];
          return (
            <li key={name} className="flex flex-1 items-center gap-3 px-5 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block text-ink">
                  {t(`admin.overview.service.${name}.purpose`)}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {t(`admin.overview.service.${name}.name`)}
                </span>
              </span>

              <Badge tone={SERVICE_TONE[state]}>{t(`admin.overview.state.${state}`)}</Badge>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/** A card with a title row. The body sets its own padding, so tables can reach the edges. */
export function Section({
  id,
  title,
  aside,
  className,
  children,
}: {
  id: string;
  title: ReactNode;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Panel aria-labelledby={id} className={cn('flex min-w-0 flex-col', className)}>
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border px-5 py-2">
        <h2 id={id} className="font-display text-base font-semibold text-ink">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </Panel>
  );
}

/** Label and value pairs. */
export function Facts({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-8 gap-y-4 p-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([label, value]) => (
        <div key={label} className="grid content-start gap-1">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-medium break-words tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SearchBox({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative w-full sm:w-80">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        type="search"
        maxLength={100}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        placeholder={label}
        className="pl-9 text-sm"
      />
    </div>
  );
}

export const cell = 'px-5 py-2.5 align-middle';

/** Table shell with loading, error, empty and "load more" states. Scrolls sideways on phones. */
export function PagedTable<T>({
  label,
  columns,
  query,
  empty,
  row,
}: {
  label: string;
  columns: string[];
  query: {
    data?: { pages: Page<T>[] };
    isPending: boolean;
    isError: boolean;
    error: unknown;
    refetch(): unknown;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    isPlaceholderData: boolean;
    fetchNextPage(): unknown;
  };
  empty: string;
  row: (item: T) => ReactNode;
}) {
  const { t } = useTranslation();
  if (query.isPending)
    return (
      <div className="grid gap-2 p-4" role="status" aria-label={t('common.loading')}>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-11" />
        ))}
      </div>
    );
  if (query.isError && !query.data)
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} className="m-4" />;
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  if (!items.length)
    return (
      <p role="status" className="px-4 py-10 text-center text-sm text-muted-foreground">
        {empty}
      </p>
    );
  return (
    <>
      <div
        role="region"
        aria-label={label}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Keyboard users need focus here for native horizontal scrolling.
        tabIndex={0}
        className={cn(
          'relative overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
          query.isPlaceholderData && 'opacity-60',
        )}
        aria-busy={query.isPlaceholderData || undefined}
      >
        <table aria-label={label} className="w-full min-w-[44rem] text-left text-sm">
          <thead className="border-b border-border bg-surface-muted/60 text-xs text-muted-foreground">
            <tr>
              {columns.map((column) => (
                <th key={column} scope="col" className="px-5 py-2 font-medium">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">{items.map(row)}</tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3">
        <span role="status" className="text-sm text-muted-foreground tabular-nums">
          {t('admin.table.shown', { count: items.length })}
        </span>
        {query.isError && (
          <span role="alert" className="text-sm text-danger">
            {t('admin.table.moreFailed')}
          </span>
        )}
        {query.hasNextPage && (
          <Button
            size="sm"
            variant="outline"
            loading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {t('admin.table.more')}
          </Button>
        )}
      </div>
    </>
  );
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'min-h-10 rounded-md border border-input bg-surface px-3 text-sm text-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/25 focus-visible:outline-none',
        className,
      )}
      {...props}
    />
  );
}
