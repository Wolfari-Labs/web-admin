import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Select, SelectOption } from '@/components/ui/select';
import type { TripFilter, TripStatus } from '../admin-repository';
import { PagedTable, PageHeader, Panel, SearchBox, TripBadge } from '../components';
import { useAdminTrips } from '../queries';
import { useUrlFilters } from '../use-url-filters';
import { useWhen } from '../use-when';

const STATUSES = ['ACTIVE', 'ARCHIVED', 'DELETED'] as const satisfies TripStatus[];

export function AdminTripsPage() {
  const { t } = useTranslation();
  const when = useWhen();
  const { params, q, text, setText, setFilter } = useUrlFilters();
  const status = STATUSES.find((value) => value === params.get('status'));
  const member = params.get('member');
  const filter: TripFilter = {
    ...(q ? { q } : {}),
    ...(status ? { status } : {}),
    ...(member ? { member_user_id: member } : {}),
  };
  const trips = useAdminTrips(filter);
  return (
    <>
      <PageHeader title={t('admin.trips.title')} body={t('admin.trips.body')} />
      <Panel>
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3">
          <SearchBox label={t('admin.trips.search')} value={text} onChange={setText} />
          <Select
            aria-label={t('admin.trips.filter')}
            value={status ?? ''}
            onValueChange={(value) => setFilter('status', value)}
            className="sm:w-48"
          >
            <SelectOption value="">{t('admin.users.anyStatus')}</SelectOption>
            {STATUSES.map((value) => (
              <SelectOption key={value} value={value}>
                {t(`admin.trips.status.${value}`)}
              </SelectOption>
            ))}
          </Select>
          {member && (
            <span className="flex flex-wrap items-center gap-2 text-sm">
              <Link to={`/users/${member}`} className="underline underline-offset-4">
                {t('admin.trips.ofMember')}
              </Link>
              <Button size="sm" variant="ghost" onClick={() => setFilter('member', '')}>
                {t('admin.clearFilters')}
              </Button>
            </span>
          )}
        </div>
        <PagedTable
          label={t('admin.trips.title')}
          columns={[
            {
              label: t('admin.trips.columns.name'),
              mobile: 'primary',
              render: (trip) => (
                <>
                  <Link
                    to={`/trips/${trip.id}`}
                    className="font-semibold text-ink underline-offset-4 hover:underline"
                  >
                    {trip.name}
                  </Link>
                  <span className="block text-muted-foreground tabular-nums">
                    {when(trip.start_at, false)} – {when(trip.end_at, false)}
                  </span>
                </>
              ),
            },
            {
              label: t('admin.users.columns.status'),
              mobile: 'status',
              render: (trip) => <TripBadge status={trip.status} />,
            },
            {
              label: t('admin.trips.owner'),
              render: (trip) =>
                trip.owner_user_id ? (
                  <Link
                    to={`/users/${trip.owner_user_id}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {trip.owner_name ?? trip.owner_user_id}
                  </Link>
                ) : (
                  t('admin.trips.noOwner')
                ),
            },
            {
              label: t('admin.trips.members'),
              className: 'tabular-nums',
              render: (trip) => trip.member_count,
            },
            {
              label: t('admin.trips.created'),
              className: 'tabular-nums @min-[44rem]:whitespace-nowrap',
              render: (trip) => when(trip.created_at, false),
            },
          ]}
          query={trips}
          empty={t('admin.trips.none')}
          rowKey={(trip) => trip.id}
        />
      </Panel>
    </>
  );
}
