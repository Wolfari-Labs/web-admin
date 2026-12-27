import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MonitorSmartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AdminUserDetail, LoginSession } from './admin-repository';
import { Section } from './components';
import { useAdminUserAction } from './queries';
import { ReasonDialog } from './reason-dialog';
import { useWhen } from './use-when';

export function SessionPanel({ user }: { user: AdminUserDetail }) {
  const { t } = useTranslation();
  const when = useWhen();
  const [selected, select] = useState<LoginSession | null>(null);
  const mutation = useAdminUserAction();
  const device = (s: LoginSession) => s.device || t('admin.monitoring.unknown');
  return (
    <Section id="active-sessions" title={t('admin.monitoring.sessions')}>
      {!user.sessions?.length && (
        <p className="px-5 py-4 text-sm text-muted-foreground">
          {t(user.active_sessions ? 'admin.monitoring.missing' : 'admin.monitoring.empty')}
        </p>
      )}
      <ul className="divide-y divide-border">
        {user.sessions?.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <MonitorSmartphone aria-hidden className="size-5 text-muted-foreground" />
            <div className="flex-1 text-sm">
              <strong>{device(s)}</strong>
              <p className="text-muted-foreground">
                {t('admin.monitoring.login')} {when(s.login_at)}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                mutation.reset();
                select(s);
              }}
            >
              {t('admin.monitoring.revoke')}
            </Button>
          </li>
        ))}
      </ul>
      {selected && (
        <ReasonDialog
          title={t('admin.monitoring.revoke')}
          description={t('admin.monitoring.confirm')}
          confirm={t('admin.monitoring.revoke')}
          variant="danger"
          pending={mutation.isPending}
          done={mutation.isSuccess}
          error={mutation.error}
          onClose={() => select(null)}
          onSubmit={(reason) =>
            mutation.mutate(
              { user, action: 'revoke-sessions', sessionId: selected.id, reason },
              { onSuccess: () => select(null) },
            )
          }
        >
          <p className="text-sm">
            {device(selected)} · {when(selected.login_at)}
          </p>
        </ReasonDialog>
      )}
    </Section>
  );
}
