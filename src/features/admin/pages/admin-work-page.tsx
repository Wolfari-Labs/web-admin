import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Badge, Skeleton } from '@/components/ui/card';
import { Label } from '@/components/ui/input';
import { Select, SelectOption } from '@/components/ui/select';
import { toast } from '@/components/ui/toaster';
import { isApiError } from '@/lib/api/client';
import type { AdminEvent, AdminHealth, AdminOperation, RestartInput } from '../admin-repository';
import { PagedTable, PageHeader, Panel } from '../components';
import {
  useAdminEvents,
  useAdminHealth,
  useAdminJobs,
  useAdminOperations,
  useRestart,
} from '../queries';
import { ReasonDialog } from '../reason-dialog';
import { WORK_TONE } from '../status';
import { useWhen } from '../use-when';

const VIEWS = ['events', 'operations', 'jobs'] as const;
const SERVICES = ['identity', 'trip', 'finance'] as const;
const KINDS = ['EMAIL', 'PUSH', 'REMINDER', 'PRICE'] as const;
/** The failed state of each view comes first: it is what an operator is here for. */
const STATES = {
  events: ['FAILED', 'PENDING'],
  operations: ['NEEDS_REVIEW', 'PENDING_RECOVERY'],
  jobs: ['FAILED', 'RETRYING', 'WAITING'],
} as const;

type Work = { name: string } & (
  | Omit<Extract<RestartInput, { kind: 'event' }>, 'reason'>
  | Omit<Extract<RestartInput, { kind: 'operation' }>, 'reason'>
);
type State<V extends keyof typeof STATES> = (typeof STATES)[V][number];

function WorkStatus({
  state,
  nextAt,
  retrying = false,
}: {
  state: State<keyof typeof STATES>;
  nextAt: string | null;
  retrying?: boolean;
}) {
  const { t } = useTranslation();
  const when = useWhen();
  const manual = state === 'FAILED' || state === 'NEEDS_REVIEW';
  const schedule = retrying ? 'admin.work.schedule.retryAt' : 'admin.work.schedule.runAt';
  return (
    <div className="grid max-w-36 justify-items-start gap-1 @min-[44rem]:max-w-none">
      <Badge tone={WORK_TONE[state]}>{t(`admin.work.states.${state}`)}</Badge>
      <span className="text-xs text-muted-foreground tabular-nums">
        {manual
          ? t('admin.work.schedule.manual')
          : nextAt
            ? t(schedule, { time: when(nextAt) })
            : t('admin.work.schedule.automatic')}
      </span>
    </div>
  );
}

function Events({
  service,
  state,
  onRestart,
}: {
  service: (typeof SERVICES)[number];
  state: State<'events'>;
  onRestart: (work: Work) => void;
}) {
  const { t } = useTranslation();
  const when = useWhen();
  return (
    <PagedTable
      label={t('admin.work.views.events')}
      columns={[
        {
          label: t('admin.work.event'),
          mobile: 'primary',
          render: (event) => (
            <>
              <span className="block font-semibold">{event.event_type}</span>
              {event.trip_id && (
                <Link
                  to={`/trips/${event.trip_id}`}
                  className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
                >
                  {t('admin.work.openTrip')}
                </Link>
              )}
            </>
          ),
        },
        {
          label: t('admin.users.columns.status'),
          mobile: 'status',
          render: (event) => (
            <WorkStatus
              state={event.status}
              nextAt={event.next_attempt_at}
              retrying={event.attempt_count > 0}
            />
          ),
        },
        {
          label: t('admin.work.error'),
          render: (event) => event.error ?? t('admin.work.noError'),
        },
        {
          label: t('admin.work.attempts'),
          className: 'tabular-nums',
          render: (event) => event.attempt_count,
        },
        {
          label: t('admin.audit.columns.at'),
          className: 'tabular-nums @min-[44rem]:whitespace-nowrap',
          render: (event) => when(event.created_at),
        },
        ...(state === 'FAILED'
          ? [
              {
                label: t('admin.work.action'),
                mobile: 'action' as const,
                render: (event: AdminEvent) =>
                  event.status === 'FAILED' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onRestart({
                          kind: 'event',
                          id: event.event_id,
                          service,
                          name: event.event_type,
                        })
                      }
                    >
                      {t('admin.work.restart.event.button')}
                    </Button>
                  ),
              },
            ]
          : []),
      ]}
      query={useAdminEvents({ service, status: state })}
      empty={t('admin.work.none')}
      rowKey={(event) => event.event_id}
    />
  );
}

function Operations({
  state,
  onRestart,
}: {
  state: State<'operations'>;
  onRestart: (work: Work) => void;
}) {
  const { t } = useTranslation();
  const when = useWhen();
  return (
    <PagedTable
      label={t('admin.work.views.operations')}
      columns={[
        {
          label: t('admin.work.operation'),
          mobile: 'primary',
          render: (operation) => (
            <>
              <span className="block font-semibold">{operation.type}</span>
              <Link
                to={`/trips/${operation.trip_id}`}
                className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                {operation.trip_name ?? t('admin.work.openTrip')}
              </Link>
            </>
          ),
        },
        {
          label: t('admin.users.columns.status'),
          mobile: 'status',
          render: (operation) => (
            <WorkStatus state={operation.state} nextAt={operation.next_retry_at} retrying />
          ),
        },
        {
          label: t('admin.audit.columns.actor'),
          render: (operation) =>
            operation.actor_name ?? operation.actor_user_id ?? t('admin.work.system'),
        },
        {
          label: t('admin.work.attempts'),
          className: 'tabular-nums',
          render: (operation) => operation.retry_count,
        },
        {
          label: t('admin.audit.columns.at'),
          className: 'tabular-nums @min-[44rem]:whitespace-nowrap',
          render: (operation) => when(operation.started_at),
        },
        ...(state === 'NEEDS_REVIEW'
          ? [
              {
                label: t('admin.work.action'),
                mobile: 'action' as const,
                render: (operation: AdminOperation) =>
                  operation.state === 'NEEDS_REVIEW' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onRestart({
                          kind: 'operation',
                          id: operation.operation_id,
                          name: operation.type,
                        })
                      }
                    >
                      {t('admin.work.restart.operation.button')}
                    </Button>
                  ),
              },
            ]
          : []),
      ]}
      query={useAdminOperations({ state })}
      empty={t('admin.work.none')}
      rowKey={(operation) => operation.operation_id}
    />
  );
}

function Jobs({ kind, state }: { kind?: (typeof KINDS)[number]; state: State<'jobs'> }) {
  const { t } = useTranslation();
  const when = useWhen();
  return (
    <PagedTable
      label={t('admin.work.views.jobs')}
      columns={[
        {
          label: t('admin.work.kind'),
          mobile: 'primary',
          className: 'font-semibold',
          render: (job) => t(`admin.work.kinds.${job.kind}`),
        },
        {
          label: t('admin.users.columns.status'),
          mobile: 'status',
          render: (job) => (
            <WorkStatus state={job.state} nextAt={job.due_at} retrying={job.state === 'RETRYING'} />
          ),
        },
        {
          label: t('admin.work.error'),
          render: (job) => job.error ?? t('admin.work.noError'),
        },
        {
          label: t('admin.work.attempts'),
          className: 'tabular-nums',
          render: (job) => job.attempt_count,
        },
        {
          label: t('admin.audit.columns.at'),
          className: 'tabular-nums @min-[44rem]:whitespace-nowrap',
          render: (job) => when(job.created_at),
        },
      ]}
      query={useAdminJobs({ state, ...(kind ? { kind } : {}) })}
      empty={t('admin.work.none')}
      rowKey={(job) => job.id}
    />
  );
}

function RestartDialog({ work, onClose }: { work: Work; onClose: () => void }) {
  const { t } = useTranslation();
  const restart = useRestart();
  const { name, ...target } = work;
  return (
    <ReasonDialog
      title={t(`admin.work.restart.${work.kind}.title`, { name })}
      confirm={t(`admin.work.restart.${work.kind}.button`)}
      pending={restart.isPending}
      done={restart.isSuccess}
      error={restart.error}
      onClose={onClose}
      onSubmit={(reason) =>
        restart.mutate(
          { ...target, reason },
          {
            onSuccess: () => {
              toast({ title: t(`admin.work.restart.${work.kind}.done`), tone: 'success' });
              onClose();
            },
            onError: (error) => {
              if (!isApiError(error) || error.status !== 409) return;
              toast({ title: t('admin.work.restart.conflict'), tone: 'error' });
              onClose();
            },
          },
        )
      }
    >
      <p className="text-sm">{t(`admin.work.restart.${work.kind}.effect`)}</p>
    </ReasonDialog>
  );
}

type Failed = ReturnType<typeof failedByGroup>;
/** Undefined where the figure could not be read. */
function failedByGroup(health: AdminHealth | undefined) {
  const events = SERVICES.map((id) => [id, health?.events[id]?.failed] as const);
  const jobs = KINDS.map((id) => [id, health?.jobs?.[id].failed] as const);
  const sum = (rows: readonly (readonly [string, number | undefined])[]) =>
    rows.some(([, count]) => count === undefined)
      ? undefined
      : rows.reduce((total, [, count]) => total + (count ?? 0), 0);
  return {
    service: Object.fromEntries(events) as Record<(typeof SERVICES)[number], number | undefined>,
    kind: Object.fromEntries(jobs) as Record<(typeof KINDS)[number], number | undefined>,
    view: { events: sum(events), operations: health?.operations?.needs_review, jobs: sum(jobs) },
  };
}
function firstFailed({ service, view }: Failed): Record<string, string> {
  const source = SERVICES.find((id) => service[id]);
  if (source) return { view: 'events', service: source };
  if (view.operations) return { view: 'operations' };
  return view.jobs ? { view: 'jobs' } : { view: 'events' };
}

export function AdminWorkPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [work, setWork] = useState<Work | null>(null);
  const health = useAdminHealth();
  // Opened from the menu: start where something failed instead of on an empty list. The choice
  // goes into the address, so running one item again does not move the operator elsewhere.
  const chosen = params.has('view') || params.has('service');
  const failed = failedByGroup(health.data);
  const first = health.isPending ? undefined : firstFailed(failed);
  const ready = chosen || first !== undefined;
  useEffect(() => {
    if (chosen || !first) return;
    setParams((current) => new URLSearchParams([...current, ...Object.entries(first)]), {
      replace: true,
    });
  }, [chosen, first, setParams]);
  const pick = <T extends string>(key: string, values: readonly T[]) =>
    values.find((value) => value === params.get(key));
  const view = pick('view', VIEWS) ?? 'events';
  const service = pick('service', SERVICES) ?? 'identity';
  const kind = pick('kind', KINDS);
  const states = {
    events: pick('state', STATES.events) ?? 'FAILED',
    operations: pick('state', STATES.operations) ?? 'NEEDS_REVIEW',
    jobs: pick('state', STATES.jobs) ?? 'FAILED',
  } as const;
  const set = (key: string, value: string) =>
    setParams(
      (current) => {
        // Another view has other filters, so it starts from its own defaults.
        const next = new URLSearchParams(key === 'view' ? undefined : current);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  const counted = (name: string, count: number | undefined) =>
    count ? t('admin.work.withFailed', { name, count }) : name;
  const field = (key: string, value: string, options: [string, string][], label: string) => (
    <div className="grid w-full gap-1.5 sm:w-auto">
      <Label htmlFor={`work-${key}`}>{label}</Label>
      <Select
        id={`work-${key}`}
        value={value}
        onValueChange={(next) => set(key, next)}
        className="sm:w-48"
      >
        {options.map(([option, text]) => (
          <SelectOption key={option} value={option}>
            {text}
          </SelectOption>
        ))}
      </Select>
    </div>
  );
  return (
    <>
      <PageHeader title={t('admin.work.title')} body={t('admin.work.body')} />
      <Panel>
        <div className="flex flex-wrap items-end gap-3 border-b border-border px-5 py-3">
          {field(
            'view',
            view,
            VIEWS.map((value) => [
              value,
              counted(t(`admin.work.views.${value}`), failed.view[value]),
            ]),
            t('admin.work.view'),
          )}
          {view === 'events' &&
            field(
              'service',
              service,
              SERVICES.map((value) => [
                value,
                counted(t(`admin.overview.service.${value}.name`), failed.service[value]),
              ]),
              t('admin.work.service'),
            )}
          {view === 'jobs' &&
            field(
              'kind',
              kind ?? '',
              [
                ['', t('admin.work.anyKind')],
                ...KINDS.map((value): [string, string] => [
                  value,
                  counted(t(`admin.work.kinds.${value}`), failed.kind[value]),
                ]),
              ],
              t('admin.work.kind'),
            )}
          {field(
            'state',
            states[view],
            STATES[view].map((value) => [value, t(`admin.work.states.${value}`)]),
            t('admin.users.columns.status'),
          )}
        </div>
        {!ready ? (
          <div className="grid gap-2 p-5" role="status" aria-label={t('common.loading')}>
            <Skeleton className="h-11" />
            <Skeleton className="h-11" />
          </div>
        ) : view === 'events' ? (
          <Events service={service} state={states.events} onRestart={setWork} />
        ) : view === 'operations' ? (
          <Operations state={states.operations} onRestart={setWork} />
        ) : (
          <Jobs kind={kind} state={states.jobs} />
        )}
      </Panel>
      {work && <RestartDialog work={work} onClose={() => setWork(null)} />}
    </>
  );
}
