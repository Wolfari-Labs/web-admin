import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/card';
import type { AdminEvent, AdminJob, AdminOperation } from './admin-repository';
import { WORK_TONE } from './status';
import { useWhen } from './use-when';

/** The state of one piece of work and what happens to it next. */
export function WorkStatus({
  state,
  nextAt,
  retrying = false,
  replaced = false,
}: {
  state: AdminEvent['status'] | AdminOperation['state'] | AdminJob['state'];
  nextAt: string | null;
  retrying?: boolean;
  /** Failed, but the next scheduled run does the same work again. */
  replaced?: boolean;
}) {
  const { t } = useTranslation();
  const when = useWhen();
  const manual = state === 'FAILED' || state === 'NEEDS_REVIEW';
  const schedule = retrying ? 'admin.work.schedule.retryAt' : 'admin.work.schedule.runAt';
  return (
    <div className="grid max-w-36 justify-items-start gap-1 @min-[44rem]:max-w-none">
      <Badge tone={WORK_TONE[state]}>{t(`admin.work.states.${state}`)}</Badge>
      {state !== 'SENT' && state !== 'SKIPPED' && (
        <span className="text-xs text-muted-foreground tabular-nums">
          {manual
            ? t(replaced ? 'admin.work.schedule.replaced' : 'admin.work.schedule.manual')
            : nextAt
              ? t(schedule, { time: when(nextAt) })
              : t('admin.work.schedule.automatic')}
        </span>
      )}
    </div>
  );
}
