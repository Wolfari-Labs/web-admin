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
  body?: ReactNode;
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
          {body && <div className="break-words text-muted-foreground">{body}</div>}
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
      <div className="section-heading flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border px-5 py-2">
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
  id,
  label,
  placeholder = label,
  value,
  onChange,
  className,
}: {
  id?: string;
  label: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className={cn('relative w-full sm:w-80', className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        id={id}
        type="search"
        maxLength={100}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        placeholder={placeholder}
        className="pl-9 text-sm"
      />
    </div>
  );
}

export const cell = 'px-5 py-2.5 align-middle';

type TableColumn<T> = {
  label: string;
  render: (item: T) => ReactNode;
  mobile?: 'primary' | 'status' | 'action';
  className?: string;
};

const mobileCell = {
  primary: 'col-start-1 row-start-1',
  status: 'col-start-2 row-start-1',
  action: 'col-span-full pt-1',
  detail: 'col-span-full grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-3',
};

/** Keeps the same rows and actions when the table becomes a stacked list. */
export function PagedTable<T>({
  label,
  columns,
  query,
  empty,
  emptyBeforeMore,
  moreLabel,
  rowKey,
}: {
  label: string;
  columns: TableColumn<T>[];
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
  emptyBeforeMore?: string;
  moreLabel?: string;
  rowKey: (item: T) => string;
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
  const moreFailed = query.isError && (
    <span role="alert" className="text-sm text-danger">
      {t('admin.table.moreFailed')}
    </span>
  );
  const more = query.hasNextPage && (
    <Button
      size="sm"
      variant="outline"
      disabled={query.isPlaceholderData}
      loading={query.isFetchingNextPage}
      onClick={() => void query.fetchNextPage()}
    >
      {moreLabel ?? t('admin.table.more')}
    </Button>
  );
  if (!items.length)
    return (
      <div className="grid justify-items-center gap-3 px-4 py-10 text-center text-sm text-muted-foreground">
        <p role="status">{query.hasNextPage ? (emptyBeforeMore ?? empty) : empty}</p>
        {moreFailed}
        {more}
      </div>
    );
  return (
    <>
      <div
        className={cn('@container', query.isPlaceholderData && 'opacity-60')}
        aria-busy={query.isPlaceholderData || undefined}
      >
        <table
          role="table"
          aria-label={label}
          className="block w-full text-left text-sm @min-[44rem]:table"
        >
          {/* eslint-disable-next-line jsx-a11y/no-redundant-roles -- Keep table semantics when CSS changes the display type. */}
          <thead
            role="rowgroup"
            className="sr-only border-b border-border bg-surface-muted/60 text-xs text-muted-foreground @min-[44rem]:not-sr-only @min-[44rem]:table-header-group"
          >
            <tr role="row">
              {columns.map(({ label }) => (
                <th key={label} role="columnheader" scope="col" className="px-5 py-2 font-medium">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          {/* eslint-disable-next-line jsx-a11y/no-redundant-roles -- Keep table semantics when CSS changes the display type. */}
          <tbody
            role="rowgroup"
            className="block divide-y divide-border @min-[44rem]:table-row-group"
          >
            {items.map((item) => (
              <tr
                key={rowKey(item)}
                role="row"
                className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 px-5 py-3 hover:bg-surface-muted/60 @min-[44rem]:table-row"
              >
                {columns.map(({ label, render, mobile, className }) => (
                  /* eslint-disable jsx-a11y/no-interactive-element-to-noninteractive-role -- A cell keeps its table role when displayed as a grid item. */
                  <td
                    key={label}
                    role="cell"
                    className={cn(
                      'min-w-0 wrap-anywhere @min-[44rem]:table-cell @min-[44rem]:px-5 @min-[44rem]:py-2.5 @min-[44rem]:align-middle',
                      mobileCell[mobile ?? 'detail'],
                      className,
                    )}
                  >
                    {!mobile && (
                      <span
                        aria-hidden="true"
                        className="text-muted-foreground @min-[44rem]:hidden"
                      >
                        {label}
                      </span>
                    )}
                    <div className="min-w-0">{render(item)}</div>
                  </td>
                  /* eslint-enable jsx-a11y/no-interactive-element-to-noninteractive-role */
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3">
        <span role="status" className="text-sm text-muted-foreground tabular-nums">
          {t('admin.table.shown', { count: items.length })}
        </span>
        {moreFailed}
        {more}
      </div>
    </>
  );
}
