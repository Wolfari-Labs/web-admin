import { UserCopy } from '../user-copy';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Avatar } from '@/components/ui/avatar';
import { Select, SelectOption } from '@/components/ui/select';
import type { UserFilter, UserStatus } from '../admin-repository';
import { PagedTable, PageHeader, Panel, SearchBox, UserBadges } from '../components';
import { useUrlFilters } from '../use-url-filters';
import { useWhen } from '../use-when';
import { useAdminUsers } from '../queries';

const STATUSES = [
  'ACTIVE',
  'LOCKED',
  'DELETION_PENDING',
  'ANONYMIZED',
] as const satisfies UserStatus[];

const ROLES = ['USER', 'ADMIN'] as const;
const VERIFIED = ['true', 'false'] as const;

export function AdminUsersPage() {
  const { t } = useTranslation();
  const when = useWhen();
  const { params, q, text, setText, setFilter } = useUrlFilters();
  const status = STATUSES.find((value) => value === params.get('status'));
  const role = ROLES.find((value) => value === params.get('role'));
  const verified = VERIFIED.find((value) => value === params.get('verified'));
  const filter: UserFilter = {
    ...(q ? { q } : {}),
    ...(status ? { status } : {}),
    ...(role ? { role } : {}),
    ...(verified ? { verified: verified === 'true' } : {}),
  };
  const users = useAdminUsers(filter);
  return (
    <>
      <PageHeader title={t('admin.users.title')} body={t('admin.users.body')} />
      <Panel>
        <div className="flex flex-wrap gap-3 border-b border-border px-5 py-3">
          <SearchBox label={t('admin.users.search')} value={text} onChange={setText} />
          <Select
            aria-label={t('admin.users.filter')}
            value={status ?? ''}
            onValueChange={(value) => setFilter('status', value)}
            className="sm:w-48"
          >
            <SelectOption value="">{t('admin.users.anyStatus')}</SelectOption>
            {STATUSES.map((value) => (
              <SelectOption key={value} value={value}>
                {t(`admin.users.status.${value}`)}
              </SelectOption>
            ))}
          </Select>
          <Select
            aria-label={t('admin.users.filterRole')}
            value={role ?? ''}
            onValueChange={(value) => setFilter('role', value)}
            className="sm:w-48"
          >
            <SelectOption value="">{t('admin.users.anyRole')}</SelectOption>
            {ROLES.map((value) => (
              <SelectOption key={value} value={value}>
                {t(`admin.users.role.${value}`)}
              </SelectOption>
            ))}
          </Select>
          <Select
            aria-label={t('admin.users.filterVerified')}
            value={verified ?? ''}
            onValueChange={(value) => setFilter('verified', value)}
            className="sm:w-48"
          >
            <SelectOption value="">{t('admin.users.anyVerified')}</SelectOption>
            {VERIFIED.map((value) => (
              <SelectOption key={value} value={value}>
                {t(value === 'true' ? 'admin.users.verifiedEmail' : 'admin.users.unverifiedEmail')}
              </SelectOption>
            ))}
          </Select>
        </div>
        <PagedTable
          label={t('admin.users.title')}
          columns={[
            {
              label: t('admin.users.columns.name'),
              mobile: 'primary',
              render: (user) => (
                <span className="flex items-center gap-3">
                  <span aria-hidden="true" className="shrink-0">
                    <Avatar name={user.full_name} size="sm" />
                  </span>
                  <span className="min-w-0">
                    <Link
                      to={`/users/${user.id}`}
                      className="font-medium text-ink underline-offset-4 hover:underline"
                    >
                      {user.full_name}
                    </Link>
                    <span className="flex flex-wrap items-center gap-x-3 text-sm">
                      <UserCopy field="email" value={user.email} />
                      <UserCopy field="id" value={user.id} compact />
                    </span>
                  </span>
                </span>
              ),
            },
            {
              label: t('admin.users.columns.status'),
              mobile: 'status',
              render: (user) => <UserBadges user={user} />,
            },
            {
              label: t('admin.users.columns.email'),
              render: (user) => (
                <span className={user.email_verified_at ? 'text-success' : 'text-warning'}>
                  {t(user.email_verified_at ? 'admin.users.verified' : 'admin.users.unverified')}
                </span>
              ),
            },
            {
              label: t('admin.users.columns.joined'),
              className: 'tabular-nums @min-[44rem]:whitespace-nowrap',
              render: (user) => when(user.created_at, false),
            },
          ]}
          query={users}
          empty={t('admin.users.none')}
          rowKey={(user) => user.id}
        />
      </Panel>
    </>
  );
}
