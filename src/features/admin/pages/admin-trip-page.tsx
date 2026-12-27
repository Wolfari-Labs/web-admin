import { useId, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { Tooltip } from 'radix-ui';
import { Button } from '@/components/ui/button';
import { Badge, Skeleton } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/states';
import { toast } from '@/components/ui/toaster';
import type { AdminTripDetail, SupportScope } from '../admin-repository';
import { Facts, PageHeader, Panel, TripBadge } from '../components';
import { useAdminTrip, useSupportView } from '../queries';
import { ReasonDialog } from '../reason-dialog';
import { FUND_TONE } from '../status';
import { SupportViewResult } from '../support-view';
import { useWhen } from '../use-when';

function CopyTripId({ tripId }: { tripId: string }) {
  const { t } = useTranslation();
  const hintId = useId();

  async function copy() {
    try {
      await navigator.clipboard.writeText(tripId);
      toast({ title: t('admin.trip.idCopied'), tone: 'success' });
    } catch {
      toast({ title: t('admin.trip.idCopyFailed'), tone: 'error' });
    }
  }

  return (
    <Tooltip.Provider delayDuration={150}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <button
            type="button"
            aria-describedby={hintId}
            className="relative top-[2px] block w-fit max-w-full cursor-pointer text-left text-xs leading-none break-all text-muted-foreground underline-offset-4 hover:underline focus-visible:underline"
            onClick={() => void copy()}
          >
            {tripId}
          </button>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            align="start"
            sideOffset={6}
            collisionPadding={12}
            className="z-50 max-w-[var(--radix-tooltip-content-available-width)] rounded-md border border-neutral-200 bg-white px-2.5 py-1.5 text-sm text-neutral-800 shadow-pop"
          >
            {t('admin.trip.copyIdHint')}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
      <span id={hintId} hidden>
        {t('admin.trip.copyIdHint')}
      </span>
    </Tooltip.Provider>
  );
}

function TripTechnicalDetails({ trip }: { trip: AdminTripDetail }) {
  const { t } = useTranslation();
  const when = useWhen();
  const items: [string, string | number][] = [
    [t('admin.trip.technical.timezone'), trip.timezone],
    [t('admin.trip.technical.planVersion'), trip.plan_version],
  ];
  if (trip.closing) items.push([t('admin.trip.technical.closing'), t('admin.yes')]);
  if (trip.archived_at) items.push([t('admin.trip.technical.archivedAt'), when(trip.archived_at)]);
  if (trip.deleted_at) items.push([t('admin.trip.technical.deletedAt'), when(trip.deleted_at)]);
  if (trip.operation) {
    items.push([t('admin.trip.technical.operationStartedAt'), when(trip.operation.started_at)]);
  }

  return (
    <details className="group border-t border-border">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 text-sm font-semibold text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        {t('admin.trip.technical.title')}
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground group-open:rotate-180 motion-safe:transition-transform"
        />
      </summary>
      <div className="border-t border-border">
        <Facts items={items} />
      </div>
    </details>
  );
}

function SupportPanel({ tripId, hasFund }: { tripId: string; hasFund: boolean }) {
  const { t } = useTranslation();
  const view = useSupportView(tripId);
  const [scope, setScope] = useState<SupportScope | null>(null);
  const open = (next: SupportScope) => {
    // The error of an earlier try does not belong to this one; data stays until it is replaced.
    if (view.isError) view.reset();
    setScope(next);
  };
  return (
    <Panel aria-labelledby="admin-support">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="grid gap-1">
          <h2 id="admin-support" className="text-base font-semibold text-ink">
            {view.data ? t(`admin.support.shown.${view.data.scope}`) : t('admin.support.title')}
          </h2>
          <p className="text-sm text-muted-foreground">{t('admin.support.body')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => open('PLAN')}>
            {t('admin.support.open.PLAN')}
          </Button>
          {hasFund && (
            <Button size="sm" variant="outline" onClick={() => open('FINANCE')}>
              {t('admin.support.open.FINANCE')}
            </Button>
          )}
          {view.data && (
            <Button size="sm" variant="ghost" onClick={() => view.reset()}>
              {t('admin.support.hide')}
            </Button>
          )}
        </div>
      </div>
      {view.data && <SupportViewResult view={view.data} />}
      {scope && (
        <ReasonDialog
          title={t(`admin.support.open.${scope}`)}
          confirm={t('admin.support.confirm')}
          pending={view.isPending}
          done={false}
          error={view.error}
          onClose={() => setScope(null)}
          onSubmit={(reason) => view.mutate({ scope, reason }, { onSuccess: () => setScope(null) })}
        >
          <p className="text-sm">{t(`admin.support.effect.${scope}`)}</p>
        </ReasonDialog>
      )}
    </Panel>
  );
}

export function AdminTripPage() {
  const { tripId = '' } = useParams();
  const { t } = useTranslation();
  const when = useWhen();
  const query = useAdminTrip(tripId);
  const trip = query.data;
  return (
    <>
      <PageHeader
        back={{ to: '/trips', label: t('admin.trip.back') }}
        title={trip?.name ?? t('admin.trips.title')}
        body={trip?.id ? <CopyTripId tripId={trip.id} /> : undefined}
      />
      {query.isPending ? (
        <div className="grid gap-4" role="status" aria-label={t('common.loading')}>
          <Skeleton className="h-14" />
          <Skeleton className="h-52" />
        </div>
      ) : !trip ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
            <Panel aria-label={t('admin.trip.info')}>
              <Facts
                items={[
                  [t('admin.user.status'), <TripBadge key="status" status={trip.status} />],
                  [
                    t('admin.trips.owner'),
                    trip.owner_user_id ? (
                      <Link
                        key="owner"
                        to={`/users/${trip.owner_user_id}`}
                        className="underline underline-offset-4"
                      >
                        {trip.owner_name ?? trip.owner_user_id}
                      </Link>
                    ) : (
                      t('admin.trips.noOwner')
                    ),
                  ],
                  [
                    t('admin.trip.fund'),
                    <Badge key="fund" tone={FUND_TONE[trip.fund_status]}>
                      {t(`admin.trip.funds.${trip.fund_status}`)}
                    </Badge>,
                  ],
                  [t('admin.trip.dates'), `${when(trip.start_at)} – ${when(trip.end_at)}`],
                  [t('admin.trips.members'), trip.member_count],
                  [t('admin.trip.invitations'), trip.pending_invitations],
                  [t('admin.trip.activities'), trip.activity_count],
                  [t('admin.trip.policy'), t(`admin.trip.policies.${trip.plan_edit_policy}`)],
                  [t('admin.trips.created'), when(trip.created_at)],
                  [t('admin.trip.updated'), when(trip.updated_at)],
                  ...(trip.operation
                    ? ([
                        [
                          t('admin.trip.operation'),
                          `${trip.operation.type}: ${t(`admin.trip.states.${trip.operation.state}`)}`,
                        ],
                      ] as [string, string][])
                    : []),
                ]}
              />
              <TripTechnicalDetails key={trip.id} trip={trip} />
            </Panel>
            {/* Another trip starts with nothing opened. */}
            <SupportPanel key={trip.id} tripId={trip.id} hasFund={trip.fund_status !== 'NONE'} />
          </div>
        </>
      )}
    </>
  );
}
