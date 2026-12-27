import { UserCopy } from '../user-copy';
import { SessionPanel } from '../session-panel';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { LockOpen, LogOut } from 'lucide-react';
import { Lock } from '@/components/brand/icons';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/states';
import type { UserAction } from '../admin-repository';
import { AuditTable } from '../audit-table';
import { Facts, PageHeader, Panel, UserBadges } from '../components';
import { JobsTable } from '../jobs-table';
import { RestartDialog, type Work } from '../restart-dialog';
import { useWhen } from '../use-when';
import { useAdminUser } from '../queries';
import { UserActionDialog } from '../user-action-dialog';

export function AdminUserPage() {
  const { userId = '' } = useParams();
  const { t } = useTranslation();
  const when = useWhen();
  const query = useAdminUser(userId);
  const [action, setAction] = useState<UserAction | null>(null);
  const [work, setWork] = useState<Work | null>(null);
  const user = query.data;
  const actionable = user?.system_role === 'USER';
  return (
    <>
      <PageHeader
        back={{ to: '/users', label: t('admin.user.back') }}
        title={user?.full_name ?? t('admin.users.title')}
        body={user && <UserCopy field="email" value={user.email} />}
      >
        {user && actionable && (
          <div className="flex flex-wrap gap-2">
            {user.active_sessions > 0 && (
              <Button size="sm" variant="outline" onClick={() => setAction('revoke-sessions')}>
                <LogOut aria-hidden="true" />
                {t('admin.actions.revoke-sessions.button')}
              </Button>
            )}
            {user.status === 'ACTIVE' && (
              <Button size="sm" variant="danger" onClick={() => setAction('lock')}>
                <Lock aria-hidden="true" />
                {t('admin.actions.lock.button')}
              </Button>
            )}
            {user.status === 'LOCKED' && (
              <Button size="sm" onClick={() => setAction('unlock')}>
                <LockOpen aria-hidden="true" />
                {t('admin.actions.unlock.button')}
              </Button>
            )}
          </div>
        )}
      </PageHeader>
      {query.isPending ? (
        <div className="grid gap-4" role="status" aria-label={t('common.loading')}>
          <Skeleton className="h-14" />
          <Skeleton className="h-52" />
        </div>
      ) : !user ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
            <Panel aria-labelledby="admin-user-account">
              <h2 id="admin-user-account" className="px-5 pt-4 text-base font-semibold text-ink">
                {t('admin.user.account')}
              </h2>
              {!actionable && (
                <p className="px-5 pt-1 text-sm text-muted-foreground">
                  {t('admin.user.adminNote')}
                </p>
              )}
              <Facts
                items={[
                  [t('admin.userCopy.idTitle'), <UserCopy key="id" field="id" value={user.id} />],
                  [t('admin.user.status'), <UserBadges key="status" user={user} />],
                  [
                    t('admin.user.email'),
                    user.email_verified_at
                      ? t('admin.user.verifiedAt', { time: when(user.email_verified_at) })
                      : t('admin.users.unverified'),
                  ],
                  [t('admin.user.google'), t(user.google_linked ? 'admin.yes' : 'admin.no')],
                  [t('admin.user.joined'), when(user.created_at)],
                  [t('admin.user.sessions'), user.active_sessions],
                  [
                    t('admin.user.lastActive'),
                    user.last_active_at ? when(user.last_active_at) : t('admin.user.never'),
                  ],
                  [
                    t('admin.nav_items.trips'),
                    <Link
                      key="trips"
                      to={`/trips?member=${user.id}`}
                      className="underline underline-offset-4"
                    >
                      {t('admin.user.trips')}
                    </Link>,
                  ],
                ]}
              />
            </Panel>
            {actionable && <SessionPanel key={user.id} user={user} />}
            <Panel aria-labelledby="admin-user-messages">
              <div className="grid gap-1 px-5 pt-4 pb-3">
                <h2 id="admin-user-messages" className="text-base font-semibold text-ink">
                  {t('admin.user.messages')}
                </h2>
                <p className="text-sm text-muted-foreground">{t('admin.user.messagesBody')}</p>
              </div>
              <JobsTable
                filter={{ user_id: user.id }}
                label={t('admin.user.messages')}
                empty={t('admin.user.noMessages')}
                onRestart={setWork}
              />
            </Panel>
            <Panel aria-labelledby="admin-user-history">
              <h2
                id="admin-user-history"
                className="px-5 pt-4 pb-3 text-base font-semibold text-ink"
              >
                {t('admin.user.history')}
              </h2>
              <AuditTable filter={{ target_id: user.id }} empty={t('admin.user.noHistory')} />
            </Panel>
          </div>
          {work && <RestartDialog work={work} onClose={() => setWork(null)} />}
          {action && (
            <UserActionDialog user={user} action={action} onClose={() => setAction(null)} />
          )}
        </>
      )}
    </>
  );
}
