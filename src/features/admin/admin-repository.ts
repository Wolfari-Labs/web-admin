import { apiRequest } from '@/lib/api/client';
import type { components, paths } from '@/lib/api/generated/admin';

type Schemas = components['schemas'];
export type AdminUser = Schemas['AdminUser'];
export type AdminUserDetail = Schemas['AdminUserDetail'];
export type LoginSession = NonNullable<AdminUserDetail['sessions']>[number];
export type AdminOverview = Schemas['Overview'];
export type AuditEntry = Schemas['AuditEntry'];
export type AdminTrip = Schemas['AdminTrip'];
export type AdminTripDetail = Schemas['AdminTripDetail'];
export type TripStatus = AdminTrip['status'];
export type AccountImpact = Schemas['AccountImpact'];
export type PlanSupportView = Schemas['PlanSupportView'];
export type FinanceSupportView = Schemas['FinanceSupportView'];
export type SupportView = PlanSupportView | FinanceSupportView;
export type SupportScope = SupportView['scope'];
export type AdminHealth = Schemas['AdminHealth'];
export type AdminEvent = Schemas['AdminEvent'];
export type AdminOperation = Schemas['AdminOperation'];
export type AdminProvider = Schemas['AdminProvider'];
/** Null where the owning service did not answer. */
export type AdminProviders = Record<'travel' | 'automation', AdminProvider[] | null>;
export type AdminJob = Schemas['AdminJob'];
export type AdminPayment = Schemas['AdminPayment'];
export type AuditAction = AuditEntry['action'];
export type UserStatus = AdminUser['status'];
type Query<P extends keyof paths> = paths[P] extends { get: { parameters: { query?: infer Q } } }
  ? NonNullable<Q>
  : never;
export type UserFilter = Pick<
  Query<'/admin/users'>,
  'q' | 'status' | 'role' | 'verified' | 'limit'
>;
export type TripFilter = Pick<Query<'/admin/trips'>, 'q' | 'status' | 'member_user_id' | 'limit'>;
export type EventFilter = Omit<Query<'/admin/events'>, 'limit' | 'cursor'>;
export type EventService = NonNullable<EventFilter['service']>;
export type OperationFilter = Omit<Query<'/admin/operations'>, 'limit' | 'cursor'>;
export type JobFilter = Omit<Query<'/admin/jobs'>, 'limit' | 'cursor'>;
export type PaymentFilter = Omit<Query<'/admin/payments'>, 'limit' | 'cursor'>;
export type AuditFilter = Omit<Query<'/admin/audit-logs'>, 'cursor'>;

export interface Page<T> {
  items: T[];
  next_cursor: string | null;
}
/** `unavailable`: logs that could not be read when all of them were asked for. */
export interface AuditPage extends Page<AuditEntry> {
  unavailable: AuditEntry['service'][];
}
/** Every account change needs a reason; lock and unlock also need the version that was shown. */
export type UserAction = 'lock' | 'unlock' | 'revoke-sessions';
export interface UserActionInput {
  user: Pick<AdminUser, 'id' | 'version'>;
  action: UserAction;
  sessionId?: string;
  reason: string;
}

/** Failed work an operator can start again. 409: someone already did, or it has moved on. */
export type RestartInput = { reason: string } & (
  { kind: 'event'; id: string; service: EventService } | { kind: 'operation' | 'job'; id: string }
);

export interface ProviderChange {
  service: keyof AdminProviders;
  provider: Pick<AdminProvider, 'provider' | 'module' | 'version'>;
  enabled: boolean;
  dailyLimit: number | null;
  reason: string;
}

/** Everything the console asks the Gateway for. */
export interface AdminRepository {
  overview(signal?: AbortSignal): Promise<AdminOverview>;
  users(filter: UserFilter, cursor?: string, signal?: AbortSignal): Promise<Page<AdminUser>>;
  user(id: string, signal?: AbortSignal): Promise<AdminUserDetail>;
  /** 403 for an administrator, 409 when the account changed since it was shown. */
  act(input: UserActionInput): Promise<AdminUserDetail>;
  /** What depends on the account; null where the owning service did not answer. */
  impact(userId: string, signal?: AbortSignal): Promise<AccountImpact>;
  trips(filter: TripFilter, cursor?: string, signal?: AbortSignal): Promise<Page<AdminTrip>>;
  trip(id: string, signal?: AbortSignal): Promise<AdminTripDetail>;
  /** Every answer leaves an audit row, so this is an action and never a cached read. */
  supportView(tripId: string, scope: SupportScope, reason: string): Promise<SupportView>;
  health(signal?: AbortSignal): Promise<AdminHealth>;
  events(filter: EventFilter, cursor?: string, signal?: AbortSignal): Promise<Page<AdminEvent>>;
  operations(
    filter: OperationFilter,
    cursor?: string,
    signal?: AbortSignal,
  ): Promise<Page<AdminOperation>>;
  jobs(filter: JobFilter, cursor?: string, signal?: AbortSignal): Promise<Page<AdminJob>>;
  payments(
    filter: PaymentFilter,
    cursor?: string,
    signal?: AbortSignal,
  ): Promise<Page<AdminPayment>>;
  restart(input: RestartInput): Promise<void>;
  providers(signal?: AbortSignal): Promise<AdminProviders>;
  /** 409 when someone changed the setting since it was shown. */
  setProvider(change: ProviderChange): Promise<void>;
  audit(filter: AuditFilter, cursor?: string, signal?: AbortSignal): Promise<AuditPage>;
}

export function createApiAdminRepository(): AdminRepository {
  return {
    overview: async (signal) =>
      (await apiRequest<AdminOverview>('/admin/overview', { signal })).data,
    users: async (filter, cursor, signal) =>
      (await apiRequest<Page<AdminUser>>('/admin/users', { query: { ...filter, cursor }, signal }))
        .data,
    user: async (id, signal) =>
      (await apiRequest<AdminUserDetail>(`/admin/users/${encodeURIComponent(id)}`, { signal }))
        .data,
    act: async ({ user, action, reason, sessionId }) =>
      (
        await apiRequest<AdminUserDetail>(
          `/admin/users/${encodeURIComponent(user.id)}/${sessionId !== undefined ? 'revoke-session' : action}`,
          {
            method: 'POST',
            body: {
              reason,
              session_id: sessionId,
              ...(action === 'revoke-sessions' ? {} : { expected_version: user.version }),
            },
          },
        )
      ).data,
    impact: async (userId, signal) =>
      (
        await apiRequest<AccountImpact>(`/admin/users/${encodeURIComponent(userId)}/impact`, {
          signal,
        })
      ).data,
    trips: async (filter, cursor, signal) =>
      (await apiRequest<Page<AdminTrip>>('/admin/trips', { query: { ...filter, cursor }, signal }))
        .data,
    trip: async (id, signal) =>
      (await apiRequest<AdminTripDetail>(`/admin/trips/${encodeURIComponent(id)}`, { signal }))
        .data,
    supportView: async (tripId, scope, reason) =>
      (
        await apiRequest<SupportView>(`/admin/trips/${encodeURIComponent(tripId)}/support-view`, {
          method: 'POST',
          body: { scope, reason },
        })
      ).data,
    health: async (signal) => (await apiRequest<AdminHealth>('/admin/health', { signal })).data,
    events: async (filter, cursor, signal) =>
      (
        await apiRequest<Page<AdminEvent>>('/admin/events', {
          query: { ...filter, cursor },
          signal,
        })
      ).data,
    operations: async (filter, cursor, signal) =>
      (
        await apiRequest<Page<AdminOperation>>('/admin/operations', {
          query: { ...filter, cursor },
          signal,
        })
      ).data,
    jobs: async (filter, cursor, signal) =>
      (await apiRequest<Page<AdminJob>>('/admin/jobs', { query: { ...filter, cursor }, signal }))
        .data,
    payments: async (filter, cursor, signal) =>
      (
        await apiRequest<Page<AdminPayment>>('/admin/payments', {
          query: { ...filter, cursor },
          signal,
        })
      ).data,
    restart: async (input) => {
      const id = encodeURIComponent(input.id);
      await apiRequest(
        input.kind === 'event'
          ? `/admin/events/${id}/replay`
          : `/admin/${input.kind === 'job' ? 'jobs' : 'operations'}/${id}/retry`,
        {
          method: 'POST',
          body: {
            ...(input.kind === 'event' ? { service: input.service } : {}),
            reason: input.reason,
          },
        },
      );
    },
    providers: async (signal) =>
      (await apiRequest<AdminProviders>('/admin/providers', { signal })).data,
    setProvider: async ({ service, provider, enabled, dailyLimit, reason }) => {
      await apiRequest(`/admin/configs/${service}/${provider.module}`, {
        method: 'PUT',
        body: {
          config_key: provider.provider,
          enabled,
          config: dailyLimit === null ? {} : { daily_limit: dailyLimit },
          expected_version: provider.version,
          reason,
        },
      });
    },
    audit: async (filter, cursor, signal) =>
      (
        await apiRequest<AuditPage>('/admin/audit-logs', {
          query: { ...filter, cursor },
          signal,
        })
      ).data,
  };
}
