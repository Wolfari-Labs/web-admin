import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useRepositories } from '@/app/repositories';
import { foldText } from '@/lib/format';
import { searchAuditPage } from './audit-search';
import { countPerDay } from './growth';
import type {
  AdminRepository,
  AuditFilter,
  EventFilter,
  JobFilter,
  OperationFilter,
  ProviderChange,
  RestartInput,
  SupportScope,
  TripFilter,
  Page,
  UserActionInput,
  UserFilter,
} from './admin-repository';

function useAdminRepository(): AdminRepository {
  const { admin } = useRepositories();
  if (!admin) throw new Error('Repositories.admin is not provided');
  return admin;
}

const all = ['admin'] as const;
export const adminKeys = {
  all,
  overview: () => [...all, 'overview'] as const,
  growth: (of: 'users' | 'trips') => [...all, 'growth', of] as const,
  users: (filter: UserFilter) => [...all, 'users', filter] as const,
  user: (id: string) => [...all, 'user', id] as const,
  impact: (id: string) => [...all, 'impact', id] as const,
  trips: (filter: TripFilter) => [...all, 'trips', filter] as const,
  trip: (id: string) => [...all, 'trip', id] as const,
  providers: () => [...all, 'providers'] as const,
  health: () => [...all, 'health'] as const,
  events: (filter: EventFilter) => [...all, 'events', filter] as const,
  operations: (filter: OperationFilter) => [...all, 'operations', filter] as const,
  jobs: (filter: JobFilter) => [...all, 'jobs', filter] as const,
  recentActions: () => [...all, 'audit', 'recent'] as const,
  audit: (filter: AuditFilter, search: string) => [...all, 'audit', filter, search] as const,
};
const paging = {
  initialPageParam: undefined as string | undefined,
  getNextPageParam: (last: Page<unknown>) => last.next_cursor ?? undefined,
  placeholderData: keepPreviousData,
};

/** Status is read again every minute while the tab is in view. */
const REFRESH_MS = 60_000;

export function useAdminOverview() {
  const admin = useAdminRepository();
  return useQuery({
    queryKey: adminKeys.overview(),
    queryFn: ({ signal }) => admin.overview(signal),
    refetchInterval: REFRESH_MS,
  });
}

/** New accounts or trips per day, counted from the list itself. */
export function useAdminGrowth(of: 'users' | 'trips') {
  const admin = useAdminRepository();
  return useQuery({
    queryKey: adminKeys.growth(of),
    queryFn: ({ signal }) => countPerDay((cursor) => admin[of]({ limit: 100 }, cursor, signal)),
    staleTime: 5 * 60_000,
  });
}

export function useAdminUsers(filter: UserFilter) {
  const admin = useAdminRepository();
  return useInfiniteQuery({
    queryKey: adminKeys.users(filter),
    queryFn: ({ pageParam, signal }) => admin.users(filter, pageParam, signal),
    ...paging,
  });
}

export function useAdminUser(id: string) {
  const admin = useAdminRepository();
  return useQuery({
    queryKey: adminKeys.user(id),
    queryFn: ({ signal }) => admin.user(id, signal),
  });
}

export function useAccountImpact(id: string, enabled: boolean) {
  const admin = useAdminRepository();
  return useQuery({
    queryKey: adminKeys.impact(id),
    queryFn: ({ signal }) => admin.impact(id, signal),
    enabled,
    // Asked right before a decision, so always fresh.
    staleTime: 0,
  });
}

export function useAdminTrips(filter: TripFilter) {
  const admin = useAdminRepository();
  return useInfiniteQuery({
    queryKey: adminKeys.trips(filter),
    queryFn: ({ pageParam, signal }) => admin.trips(filter, pageParam, signal),
    ...paging,
  });
}

export function useAdminTrip(id: string) {
  const admin = useAdminRepository();
  return useQuery({
    queryKey: adminKeys.trip(id),
    queryFn: ({ signal }) => admin.trip(id, signal),
  });
}

/** Not a query: a refetch would open the data, and write to the log, again. */
export function useSupportView(tripId: string) {
  const admin = useAdminRepository();
  const queryClient = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: ({ scope, reason }: { scope: SupportScope; reason: string }) =>
      admin.supportView(tripId, scope, reason),
    onSettled: () => queryClient.invalidateQueries({ queryKey: [...all, 'audit'] }),
  });
}

export function useAdminHealth() {
  const admin = useAdminRepository();
  return useQuery({
    queryKey: adminKeys.health(),
    queryFn: ({ signal }) => admin.health(signal),
    staleTime: 0,
    refetchInterval: REFRESH_MS,
  });
}

export function useAdminEvents(filter: EventFilter) {
  const admin = useAdminRepository();
  return useInfiniteQuery({
    queryKey: adminKeys.events(filter),
    queryFn: ({ pageParam, signal }) => admin.events(filter, pageParam, signal),
    ...paging,
  });
}

export function useAdminOperations(filter: OperationFilter) {
  const admin = useAdminRepository();
  return useInfiniteQuery({
    queryKey: adminKeys.operations(filter),
    queryFn: ({ pageParam, signal }) => admin.operations(filter, pageParam, signal),
    ...paging,
  });
}

export function useAdminJobs(filter: JobFilter) {
  const admin = useAdminRepository();
  return useInfiniteQuery({
    queryKey: adminKeys.jobs(filter),
    queryFn: ({ pageParam, signal }) => admin.jobs(filter, pageParam, signal),
    ...paging,
  });
}

export function useRestart() {
  const admin = useAdminRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RestartInput) => admin.restart(input),
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

export function useAdminProviders() {
  const admin = useAdminRepository();
  return useQuery({
    queryKey: adminKeys.providers(),
    queryFn: ({ signal }) => admin.providers(signal),
    staleTime: 0,
    refetchInterval: REFRESH_MS,
  });
}

export function useProviderChange() {
  const admin = useAdminRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (change: ProviderChange) => admin.setProvider(change),
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

export function useAdminAudit(filter: AuditFilter, search: string) {
  const admin = useAdminRepository();
  const term = foldText(search);
  return useInfiniteQuery({
    queryKey: adminKeys.audit(filter, term),
    queryFn: ({ pageParam, signal }) =>
      term
        ? searchAuditPage(admin, filter, term, pageParam, signal)
        : admin.audit(filter, pageParam, signal),
    ...paging,
  });
}

const LOGS = ['identity', 'trip', 'finance', 'travel', 'automation'] as const;
const RECENT = 6;

/** Newest actions of every log together; `unread` names the logs that did not answer. */
export function useRecentActions() {
  const admin = useAdminRepository();
  return useQuery({
    queryKey: adminKeys.recentActions(),
    queryFn: async ({ signal }) => {
      const logs = await Promise.allSettled(
        LOGS.map((service) => admin.audit({ service, limit: RECENT }, undefined, signal)),
      );
      return {
        items: logs
          .flatMap((log) => (log.status === 'fulfilled' ? log.value.items : []))
          .sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at))
          .slice(0, RECENT),
        unread: LOGS.filter((_, i) => logs[i]?.status === 'rejected'),
      };
    },
  });
}

/** Never optimistic. Success or not, everything the console shows is read again. */
export function useAdminUserAction() {
  const admin = useAdminRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UserActionInput) => admin.act(input),
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminKeys.all }),
  });
}
