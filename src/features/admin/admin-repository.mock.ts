import { ApiError } from '@/lib/api/client';
import { foldText } from '@/lib/format';
import type {
  AdminEvent,
  AdminJob,
  AdminOperation,
  AdminPayment,
  AdminProvider,
  AdminProviders,
  AdminRepository,
  AdminTripDetail,
  AdminUserDetail,
  AuditAction,
  AuditEntry,
  AuditPage,
  Page,
  UserStatus,
} from './admin-repository';

/** Made-up accounts; none is a real person. */
const USERS: [string, string, UserStatus, 'USER' | 'ADMIN', number, string][] = [
  ['Điều hành Wolfari', 'ops@wolfari.test', 'ACTIVE', 'ADMIN', 1, '2026-08-01'],
  ['Đỗ Gia Bảo', 'giabao@example.com', 'ACTIVE', 'USER', 2, '2026-09-05'],
  ['Vũ Ngọc Lan', 'ngoclan@example.com', 'ACTIVE', 'USER', 1, '2026-09-08'],
  ['Trịnh Quốc Việt', 'quocviet@example.com', 'LOCKED', 'USER', 0, '2026-09-10'],
  ['Hoàng Mai Chi', 'maichi@example.com', 'ACTIVE', 'USER', 3, '2026-10-02'],
  ['Lý Thanh Sơn', 'thanhson@example.com', 'ACTIVE', 'USER', 0, '2026-10-14'],
];
const TRIPS: [string, number, AdminTripDetail['status'], AdminTripDetail['fund_status']][] = [
  ['Đà Lạt cuối năm', 2, 'ACTIVE', 'OPEN'],
  ['Phú Quốc 4 ngày', 2, 'ACTIVE', 'UNAVAILABLE'],
  ['Hà Giang mùa hoa', 3, 'ARCHIVED', 'CLOSED'],
  ['Huế – Hội An', 5, 'DELETED', 'NONE'],
];
const PAGE = 20;
const mockId = (n: number) => `a0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const fail = (status: number, code: string, details?: unknown): never => {
  throw new ApiError({ status, code, details });
};
function page<T>(items: T[], cursor?: string, limit = PAGE): Page<T> {
  const start = Number(cursor ?? 0);
  const end = start + limit;
  return structuredClone({
    items: items.slice(start, end),
    next_cursor: end < items.length ? String(end) : null,
  });
}

/** In-memory accounts with the server's rules; every change is written to the audit log. */
const SAMPLE_TRIPS = [
  'Nha Trang',
  'Sa Pa',
  'Quy Nhơn',
  'Côn Đảo',
  'Mộc Châu',
  'Hạ Long',
  'Cần Thơ',
];
/** A slowly growing month with a weekly rhythm; the same on every load. */
const DAY_WEIGHTS = Array.from(
  { length: 30 },
  (_, ago) => 4 + (30 - ago) * 0.18 + 2 * Math.sin(ago * 0.9),
);
const sampleTime = (i: number, of: number) => {
  let left = ((i + 0.5) / of) * DAY_WEIGHTS.reduce((sum, weight) => sum + weight, 0);
  const ago = DAY_WEIGHTS.findIndex((weight) => (left -= weight) <= 0);
  return new Date(Date.now() - Math.max(ago, 0) * 86_400_000 - 60_000).toISOString();
};

/** `recent` adds sample accounts and trips spread over the last month, for the demo. */
export function createMockAdminRepository(extraUsers = 24, recent = 0): AdminRepository {
  const seeded: typeof USERS = [
    ...USERS,
    ...Array.from({ length: extraUsers }, (_, i): (typeof USERS)[number] => [
      `Tài khoản mẫu ${i + 1}`,
      `mau${i + 1}@example.com`,
      'ACTIVE',
      'USER',
      0,
      `2026-07-${String(28 - (i % 28)).padStart(2, '0')}`,
    ]),
  ];
  let users: AdminUserDetail[] = seeded
    .map(([full_name, email, status, system_role, active_sessions, joined], i) => ({
      id: mockId(i + 1),
      full_name,
      email,
      status,
      system_role,
      active_sessions,
      email_verified_at: i % 5 === 4 ? null : `${joined}T04:00:00.000Z`,
      created_at: `${joined}T03:00:00.000Z`,
      last_active_at: active_sessions ? '2026-12-20T02:00:00.000Z' : null,
      google_linked: i % 2 === 0,
      version: 1,
    }))
    .concat(
      Array.from({ length: recent }, (_, i): AdminUserDetail => {
        const created_at = sampleTime(i, recent);
        return {
          id: mockId(1000 + i),
          full_name: `Thành viên mới ${i + 1}`,
          email: `moi${i + 1}@example.com`,
          status: i % 41 === 7 ? 'LOCKED' : i % 29 === 5 ? 'DELETION_PENDING' : 'ACTIVE',
          system_role: 'USER',
          active_sessions: i % 3,
          email_verified_at: i % 6 === 4 ? null : created_at,
          created_at,
          last_active_at: i % 3 ? created_at : null,
          google_linked: i % 2 === 0,
          version: 1,
        };
      }),
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const operator = { type: 'USER' as const, id: mockId(1), name: 'Điều hành Wolfari' };
  let log: AuditEntry[] = [];
  const trips = TRIPS.map(([name, owner, status, fund_status], i): AdminTripDetail => ({
    id: `b0000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
    name,
    start_at: `2027-0${i + 1}-10T00:00:00.000Z`,
    end_at: `2027-0${i + 1}-14T00:00:00.000Z`,
    timezone: 'Asia/Ho_Chi_Minh',
    status,
    owner_user_id: mockId(owner),
    owner_name: USERS[owner - 1]?.[0] ?? null,
    member_count: 4,
    created_at: `2026-12-0${9 - i}T03:00:00.000Z`,
    plan_edit_policy: 'OWNER_ONLY',
    plan_version: 5,
    closing: false,
    activity_count: 2,
    pending_invitations: 1,
    updated_at: '2026-12-20T03:00:00.000Z',
    archived_at: status === 'ARCHIVED' ? '2026-12-20T03:00:00.000Z' : null,
    deleted_at: status === 'DELETED' ? '2026-12-20T03:00:00.000Z' : null,
    operation: null,
    fund_status,
  }));
  const [base] = trips;
  if (base)
    trips.unshift(
      ...Array.from({ length: Math.floor(recent / 3) }, (_, i): AdminTripDetail => {
        const owner = users.find((user) => user.id === mockId(1000 + i * 2));
        return {
          ...base,
          id: `b0000000-0000-4000-8000-${String(1000 + i).padStart(12, '0')}`,
          name: `${SAMPLE_TRIPS[i % SAMPLE_TRIPS.length]} – nhóm ${i + 1}`,
          status: i % 5 === 3 ? 'ARCHIVED' : 'ACTIVE',
          archived_at: i % 5 === 3 ? '2026-12-20T03:00:00.000Z' : null,
          owner_user_id: owner?.id ?? null,
          owner_name: owner?.full_name ?? null,
          member_count: 2 + (i % 7),
          created_at: sampleTime(i, Math.floor(recent / 3)),
        };
      }),
    );
  trips.sort((a, b) => b.created_at.localeCompare(a.created_at));
  let events: (AdminEvent & { service: string })[] = (
    [
      ['trip', 'TripUpdated', 'PUBLISH_FAILED'],
      ['finance', 'ContributionConfirmed', 'INVALID_EVENT'],
    ] as const
  ).map(([service, event_type, error], i) => ({
    service,
    event_id: mockId(700 + i),
    event_type,
    trip_id: trips[i]?.id ?? null,
    status: 'FAILED',
    attempt_count: 6,
    error,
    created_at: `2026-12-1${i}T03:00:00.000Z`,
    next_attempt_at: null,
  }));
  let operations: AdminOperation[] = trips.slice(0, 1).map((trip) => ({
    operation_id: mockId(800),
    type: 'CREATE_EXPENSE',
    state: 'NEEDS_REVIEW',
    trip_id: trip.id,
    trip_name: trip.name,
    actor_user_id: trip.owner_user_id,
    actor_name: trip.owner_name,
    retry_count: 5,
    started_at: '2026-12-19T03:00:00.000Z',
    updated_at: '2026-12-19T04:00:00.000Z',
    next_retry_at: null,
  }));
  /** `user` stays in the mock: the server filters by it and never returns it. */
  const job = (
    n: number,
    user: number | null,
    values: Pick<AdminJob, 'kind' | 'type' | 'state' | 'error'> & Partial<AdminJob>,
  ) => ({
    user: user && mockId(user),
    id: mockId(850 + n),
    attempt_count: 1,
    created_at: `2026-12-2${n}T03:00:00.000Z`,
    due_at: null,
    sent_at: null,
    retryable: values.state === 'FAILED' && values.kind !== 'PRICE',
    ...values,
  });
  let jobs = [
    job(3, 2, {
      kind: 'PUSH',
      type: 'CONTRIBUTION_REQUESTED',
      state: 'SKIPPED',
      error: 'SUPPRESSED',
    }),
    job(2, 2, {
      kind: 'EMAIL',
      type: 'TRIP_INVITATION',
      state: 'SENT',
      error: null,
      sent_at: '2026-12-22T03:00:04.000Z',
    }),
    job(0, 2, {
      kind: 'EMAIL',
      type: 'ACCOUNT_EMAIL',
      state: 'FAILED',
      error: 'DELIVERY_FAILED',
      attempt_count: 6,
    }),
  ];
  const payment = (n: number, values: Partial<AdminPayment>): AdminPayment => ({
    id: mockId(870 + n),
    source: 'BANK',
    provider: 'SEPAY',
    state: 'UNCLAIMED',
    reason: 'UNKNOWN_REFERENCE',
    reference: `FT2635${n}081442`,
    amount: null,
    trip_id: null,
    holder_user_id: null,
    holder_name: null,
    received_at: `2026-12-2${n}T03:00:00.000Z`,
    ...values,
  });
  const fund = {
    trip_id: trips[0]?.id ?? null,
    holder_user_id: trips[0]?.owner_user_id ?? null,
    holder_name: trips[0]?.owner_name ?? null,
  };
  const payments = [
    payment(4, { amount: '500000' }),
    payment(3, { state: 'WAITING_HOLDER', reason: 'AMOUNT_MISMATCH', ...fund }),
    payment(1, {
      source: 'GATEWAY',
      provider: 'PAYOS',
      reason: 'LATE_OR_CONFLICTING_SUCCESS',
      ...fund,
    }),
  ];
  if (recent > 0) {
    const now = Date.now();
    const sampleSchedule = (minutes: number) => new Date(now + minutes * 60_000).toISOString();
    events.push({
      service: 'trip',
      event_id: mockId(710),
      event_type: 'TripUpdated',
      trip_id: trips[0]?.id ?? null,
      status: 'PENDING',
      attempt_count: 2,
      error: 'PUBLISH_FAILED',
      created_at: sampleSchedule(-3),
      next_attempt_at: sampleSchedule(2),
    });
    const [operation] = operations;
    if (operation) {
      operations.push({
        ...operation,
        operation_id: mockId(801),
        state: 'PENDING_RECOVERY',
        retry_count: 1,
        started_at: sampleSchedule(-2),
        updated_at: sampleSchedule(-1),
        next_retry_at: sampleSchedule(1),
      });
    }
    jobs.push(
      job(1, 3, {
        kind: 'REMINDER',
        type: 'ACTIVITY',
        state: 'WAITING',
        attempt_count: 0,
        error: null,
        created_at: sampleSchedule(-5),
        due_at: sampleSchedule(15),
      }),
      job(4, null, {
        kind: 'PRICE',
        type: null,
        state: 'FAILED',
        error: 'PROVIDER_TIMEOUT',
        attempt_count: 3,
        created_at: sampleSchedule(-90),
      }),
      job(5, 3, {
        kind: 'PUSH',
        type: 'CONTRIBUTION_DUE_SOON',
        state: 'FAILED',
        error: 'ProviderError',
        attempt_count: 5,
        created_at: sampleSchedule(-40),
      }),
    );
  }
  const views: Record<'trip' | 'finance' | 'travel' | 'automation', AuditEntry[]> = {
    trip: [],
    finance: [],
    travel: [],
    automation: [],
  };
  const provider = (
    name: string,
    module: AdminProvider['module'],
    max: number | null,
    calls: number | null,
  ) => ({
    provider: name,
    module,
    enabled: true,
    daily_limit: max,
    max_daily_limit: max,
    version: 1,
    updated_at: '2026-12-01T03:00:00.000Z',
    source: name,
    configured: true,
    calls_today: calls,
    last_call_at: calls === null ? null : '2026-12-20T03:00:00.000Z',
    last_success_at: '2026-12-20T03:00:00.000Z',
  });
  const providers = {
    travel: [
      provider('OPEN_METEO', 'WEATHER', 9000, 412),
      provider('GEOAPIFY', 'PLACES', 1000, 960),
      provider('OSRM', 'ROUTE', null, null),
    ],
    automation: [provider('FLIGHT_PRICE', 'PRICE', null, 24)],
  } satisfies AdminProviders;
  const write = (action: AuditAction, user: AdminUserDetail, reason: string, at = new Date()) => {
    log = [
      {
        id: crypto.randomUUID(),
        service: 'identity',
        action,
        target: { type: 'USER', id: user.id, name: user.full_name },
        detail: null,
        actor: operator,
        reason,
        correlation_id: crypto.randomUUID(),
        occurred_at: at.toISOString(),
      },
      ...log,
    ];
  };
  const locked = users.find((user) => user.status === 'LOCKED');
  if (locked)
    write(
      'USER_LOCKED',
      locked,
      'Nhiều người báo cáo tài khoản mạo danh.',
      new Date('2026-12-18T02:30:00.000Z'),
    );
  if (recent) {
    const [first, second, third] = users.filter((user) => user.system_role === 'USER');
    const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000);
    if (first) write('USER_SESSIONS_REVOKED', first, 'Chủ tài khoản báo mất điện thoại.', ago(30));
    if (second) write('USER_UNLOCKED', second, 'Đã xác minh lại chủ tài khoản.', ago(9));
    if (third) write('USER_SESSIONS_REVOKED', third, 'Có đăng nhập lạ từ thiết bị mới.', ago(2));
  }
  users = users.map((user) => ({
    ...user,
    sessions: Array.from({ length: user.active_sessions }, (_, i) => ({
      id: user.id + '-' + i,
      device: ['Chrome / Windows', 'Safari / iOS', 'Mobile / Android'][i] ?? null,
      login_at: new Date(Date.now() - (i + 1) * 3600000).toISOString(),
    })),
  }));
  const find = (id: string) =>
    users.find((user) => user.id === id) ?? fail(404, 'RESOURCE_NOT_FOUND');

  return {
    async overview() {
      const count = (test: (user: AdminUserDetail) => boolean) => users.filter(test).length;
      return {
        users: {
          total: users.length,
          active: count((user) => user.status === 'ACTIVE'),
          locked: count((user) => user.status === 'LOCKED'),
          unverified: count((user) => user.status === 'ACTIVE' && !user.email_verified_at),
          new_last_7_days: count(
            (user) => Date.parse(user.created_at) > Date.now() - 7 * 86_400_000,
          ),
        },
        trips: {
          active: trips.filter((trip) => trip.status === 'ACTIVE').length,
          archived: trips.filter((trip) => trip.status === 'ARCHIVED').length,
          new_last_7_days: trips.filter(
            (trip) => Date.parse(trip.created_at) > Date.now() - 7 * 86_400_000,
          ).length,
        },
        services: {
          identity: 'up',
          trip: 'up',
          travel: 'unknown',
          finance: 'up',
          automation: 'down',
        },
      };
    },
    async users({ q = '', status, role, verified }, cursor) {
      const wanted = foldText(q.trim());
      const found = users.filter(
        (user) =>
          (!status || user.status === status) &&
          (!role || user.system_role === role) &&
          (verified === undefined || Boolean(user.email_verified_at) === verified) &&
          (foldText(user.full_name).includes(wanted) || foldText(user.email).includes(wanted)),
      );
      return page(found, cursor);
    },
    async user(id) {
      return structuredClone(find(id));
    },
    async act({ user, action, reason, sessionId }) {
      const current = find(user.id);
      if ([...reason.trim()].length < 10) return fail(400, 'VALIDATION_FAILED');
      if (current.system_role === 'ADMIN')
        return fail(403, 'PERMISSION_DENIED', { reason: 'TARGET_IS_ADMIN' });
      const sessions =
        sessionId === undefined ? [] : (current.sessions?.filter((s) => s.id !== sessionId) ?? []);
      if (sessionId !== undefined && sessions.length === current.active_sessions)
        return fail(404, 'RESOURCE_NOT_FOUND');
      let next: AdminUserDetail = { ...current, sessions, active_sessions: sessions.length };
      if (action !== 'revoke-sessions') {
        if (current.version !== user.version) return fail(409, 'VERSION_CONFLICT');
        if (current.status !== (action === 'lock' ? 'ACTIVE' : 'LOCKED'))
          return fail(409, 'STATE_CONFLICT');
        next = {
          ...next,
          status: action === 'lock' ? 'LOCKED' : 'ACTIVE',
          version: current.version + 1,
        };
      }
      users = users.map((item) => (item.id === next.id ? next : item));
      write(
        action === 'lock'
          ? 'USER_LOCKED'
          : action === 'unlock'
            ? 'USER_UNLOCKED'
            : 'USER_SESSIONS_REVOKED',
        next,
        reason.trim(),
      );
      return structuredClone(next);
    },
    async impact(userId) {
      const owned = trips.filter(
        (trip) => trip.owner_user_id === userId && trip.status === 'ACTIVE',
      );
      return {
        owned_trips: owned.length,
        held_funds: owned.filter((trip) => trip.fund_status === 'OPEN').length,
      };
    },
    async trips({ q = '', status, member_user_id }, cursor) {
      const wanted = foldText(q.trim());
      return page(
        trips.filter(
          (trip) =>
            (!status || trip.status === status) &&
            (!member_user_id || trip.owner_user_id === member_user_id) &&
            (foldText(trip.name).includes(wanted) || trip.id === wanted),
        ),
        cursor,
      );
    },
    async trip(id) {
      return structuredClone(
        trips.find((trip) => trip.id === id) ?? fail(404, 'RESOURCE_NOT_FOUND'),
      );
    },
    async supportView(tripId, scope, reason) {
      const trip = await this.trip(tripId);
      if ([...reason.trim()].length < 10) return fail(400, 'VALIDATION_FAILED');
      if (scope === 'FINANCE' && trip.fund_status === 'NONE')
        return fail(404, 'RESOURCE_NOT_FOUND');
      if (scope === 'FINANCE' && trip.fund_status === 'UNAVAILABLE')
        return fail(503, 'SERVICE_UNAVAILABLE');
      const service = scope === 'PLAN' ? 'trip' : 'finance';
      views[service].unshift({
        id: crypto.randomUUID(),
        service,
        action: 'ADMIN_SUPPORT_VIEWED',
        target: { type: 'TRIP', id: trip.id, name: service === 'trip' ? trip.name : null },
        detail: null,
        actor: operator,
        reason: reason.trim(),
        correlation_id: crypto.randomUUID(),
        occurred_at: new Date().toISOString(),
      });
      const owner = { user_id: trip.owner_user_id ?? '', name: trip.owner_name };
      if (scope === 'PLAN')
        return {
          scope,
          members: [{ ...owner, role: 'OWNER', joined_at: trip.created_at }],
          activities: ['Chợ đêm', 'Hồ Xuân Hương'].map((title, i) => ({
            id: mockId(900 + i),
            title,
            status: 'TODO',
            starts_at: `2027-01-1${i}T12:00:00.000Z`,
            ends_at: `2027-01-1${i}T14:00:00.000Z`,
            scheduled_date: null,
            location_name: null,
          })),
          truncated: false,
        };
      return {
        scope,
        fund: {
          status: 'OPEN',
          holder_user_id: owner.user_id,
          holder_name: owner.name,
          budget_amount: '8000000',
          current_balance: '1500000',
          created_at: trip.created_at,
          closed_at: null,
        },
        destinations: [
          {
            destination_type: 'VIETQR',
            bank_code: 'VCB',
            account_masked: '••••4556',
            is_default: true,
            active: true,
            confirmed: true,
          },
        ],
        contributions: [
          { status: 'CONFIRMED', count: 3, amount: '1500000' },
          { status: 'PENDING', count: 1, amount: '500000' },
        ],
        transactions: [
          {
            id: mockId(950),
            direction: 'IN',
            transaction_type: 'CONTRIBUTION',
            amount: '1500000',
            balance_after: '1500000',
            actor_user_id: owner.user_id,
            actor_name: owner.name,
            created_at: '2026-12-15T03:00:00.000Z',
          },
        ],
        truncated: false,
      };
    },
    async health() {
      const queue = (service: string) => ({
        pending: { identity: 1, trip: 6, finance: 3 }[service] ?? 0,
        failed: events.filter((row) => row.service === service && row.status === 'FAILED').length,
        oldest_pending_at:
          service === 'trip' ? new Date(Date.now() - 4 * 60_000).toISOString() : null,
      });
      const count = (kind: AdminJob['kind']) => ({
        waiting: { EMAIL: 4, PUSH: 9, REMINDER: 14, PRICE: 7 }[kind],
        retrying: 0,
        failed: jobs.filter((job) => job.kind === kind && job.state === 'FAILED').length,
      });
      return {
        metrics: {
          cpu: 34.6,
          ram: 82.3,
          disk: 91.8,
          minio: 14708295680,
          database: { bytes: 2456800000, connections: 26 },
          latency_ms: 128,
          error_rate: 0.4,
          queued: 17,
        },
        checked_at: new Date().toISOString(),
        services: (await this.overview()).services,
        events: { identity: queue('identity'), trip: queue('trip'), finance: queue('finance') },
        operations: {
          needs_review: operations.filter((row) => row.state === 'NEEDS_REVIEW').length,
          recovering: operations.filter((row) => row.state === 'PENDING_RECOVERY').length,
        },
        jobs: {
          EMAIL: count('EMAIL'),
          PUSH: count('PUSH'),
          REMINDER: count('REMINDER'),
          PRICE: count('PRICE'),
        },
        payments: {
          unclaimed: payments.filter((row) => row.state === 'UNCLAIMED').length,
          waiting_holder: payments.filter((row) => row.state === 'WAITING_HOLDER').length,
        },
        dead_letters: {
          ACCOUNT_EMAIL: 0,
          INVITATION: 2,
          PRICE_WATCH: 0,
          DRESSCODE: 0,
          FINANCE: null,
        },
      };
    },
    async events({ service = 'identity', status = 'FAILED' }, cursor) {
      return page(
        events.filter((row) => row.service === service && row.status === status),
        cursor,
      );
    },
    async operations({ state = 'NEEDS_REVIEW' }, cursor) {
      return page(
        operations.filter((row) => row.state === state),
        cursor,
      );
    },
    async jobs({ kind, user_id, state = user_id ? undefined : 'FAILED' }, cursor) {
      const found = jobs.filter(
        (row) =>
          (!state || row.state === state) &&
          (!kind || row.kind === kind) &&
          (!user_id || row.user === user_id),
      );
      return page(
        found
          .map(({ user: _user, ...row }) => row)
          .sort((a, b) => b.created_at.localeCompare(a.created_at)),
        cursor,
      );
    },
    async payments({ state = 'UNCLAIMED' }, cursor) {
      return page(
        payments.filter((row) => row.state === state),
        cursor,
      );
    },
    async restart(input) {
      const queuedAt = new Date().toISOString();
      const record = (
        service: 'trip' | 'finance' | 'automation',
        entry: Pick<AuditEntry, 'action' | 'target' | 'detail'>,
      ) =>
        views[service].unshift({
          id: crypto.randomUUID(),
          service,
          ...entry,
          actor: operator,
          reason: input.reason,
          correlation_id: crypto.randomUUID(),
          occurred_at: queuedAt,
        });
      if (input.kind === 'job') {
        const failed = jobs.find((row) => row.id === input.id);
        if (!failed) return fail(404, 'RESOURCE_NOT_FOUND');
        if (!failed.retryable) return fail(409, 'STATE_CONFLICT');
        jobs = jobs.map((row) =>
          row === failed
            ? {
                ...row,
                state: 'WAITING' as const,
                attempt_count: 0,
                error: null,
                due_at: queuedAt,
                retryable: false,
              }
            : row,
        );
        record('automation', {
          action: 'ADMIN_JOB_RETRIED',
          target: { type: 'JOB', id: failed.id, name: null },
          detail: failed.type,
        });
        return;
      }
      const event = events.find((row) => input.kind === 'event' && row.event_id === input.id);
      const operation = operations.find(
        (row) => input.kind === 'operation' && row.operation_id === input.id,
      );
      const work = event ?? operation;
      if (!work) return fail(404, 'RESOURCE_NOT_FOUND');
      if (event?.status === 'PENDING' || operation?.state === 'PENDING_RECOVERY')
        return fail(409, 'STATE_CONFLICT');
      events = events.map((row) =>
        row === event
          ? { ...row, status: 'PENDING', attempt_count: 0, next_attempt_at: queuedAt }
          : row,
      );
      operations = operations.map((row) =>
        row === operation
          ? {
              ...row,
              state: 'PENDING_RECOVERY',
              retry_count: 0,
              updated_at: queuedAt,
              next_retry_at: queuedAt,
            }
          : row,
      );
      record(event?.service === 'finance' ? 'finance' : 'trip', {
        action: event ? 'ADMIN_EVENT_REPLAYED' : 'ADMIN_OPERATION_RETRIED',
        target: { type: 'TRIP', id: work.trip_id ?? '', name: null },
        detail: event?.event_type ?? operation?.type ?? null,
      });
    },
    async providers() {
      return structuredClone(providers);
    },
    async setProvider({ service, provider: shown, enabled, dailyLimit, reason }) {
      const row = providers[service].find((item) => item.module === shown.module);
      if (!row) return fail(404, 'RESOURCE_NOT_FOUND');
      if (row.version !== shown.version) return fail(409, 'VERSION_CONFLICT');
      const detail = [
        ...(row.enabled === enabled ? [] : [`enabled=${enabled}`]),
        ...(row.daily_limit === dailyLimit ? [] : [`daily_limit=${dailyLimit}`]),
      ].join(', ');
      Object.assign(row, { enabled, daily_limit: dailyLimit, version: row.version + 1 });
      views[service].unshift({
        id: crypto.randomUUID(),
        service,
        action: 'ADMIN_PROVIDER_UPDATED',
        target: { type: 'PROVIDER', id: row.provider, name: null },
        detail,
        actor: operator,
        reason,
        correlation_id: crypto.randomUUID(),
        occurred_at: new Date().toISOString(),
      });
    },
    async audit({ service = 'identity', limit, ...filter }, cursor): Promise<AuditPage> {
      const logs = { identity: log, ...views };
      const found = (service === 'all' ? Object.values(logs).flat() : logs[service])
        .filter(
          (entry) =>
            (!filter.action || entry.action === filter.action) &&
            (!filter.target_id || entry.target.id === filter.target_id) &&
            (!filter.actor_user_id || entry.actor.id === filter.actor_user_id) &&
            (!filter.from || Date.parse(entry.occurred_at) >= Date.parse(filter.from)) &&
            (!filter.to || Date.parse(entry.occurred_at) < Date.parse(filter.to)),
        )
        .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
      return { ...page(found, cursor, limit), unavailable: [] };
    },
  };
}
