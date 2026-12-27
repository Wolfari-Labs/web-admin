import { useTranslation } from 'react-i18next';
import { toast } from '@/components/ui/toaster';
import { isApiError } from '@/lib/api/client';
import type { RestartInput } from './admin-repository';
import { useRestart } from './queries';
import { ReasonDialog } from './reason-dialog';

/** What to run again, with the name shown to the operator. */
export type Work = { name: string } & (
  | Omit<Extract<RestartInput, { kind: 'event' }>, 'reason'>
  | Omit<Extract<RestartInput, { kind: 'operation' | 'job' }>, 'reason'>
);

export function RestartDialog({ work, onClose }: { work: Work; onClose: () => void }) {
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
