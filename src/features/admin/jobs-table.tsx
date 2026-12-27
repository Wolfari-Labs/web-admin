import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import type { AdminJob, JobFilter } from './admin-repository';
import { PagedTable } from './components';
import { useAdminJobs } from './queries';
import type { Work } from './restart-dialog';
import { useCodeName } from './use-code-name';
import { useWhen } from './use-when';
import { WorkStatus } from './work-status';

/** Emails, pushes, reminders and price checks. Recipients and content never reach the console. */
export function JobsTable({
  filter,
  label,
  empty,
  onRestart,
}: {
  filter: JobFilter;
  label: string;
  empty: string;
  onRestart: (work: Work) => void;
}) {
  const { t } = useTranslation();
  const when = useWhen();
  const codeName = useCodeName();
  const kindName = (job: AdminJob) => t(`admin.work.kinds.${job.kind}`);
  return (
    <PagedTable
      label={label}
      columns={[
        {
          label: t('admin.work.kind'),
          mobile: 'primary',
          render: (job) => (
            <>
              <span className="block font-semibold">
                {codeName('types', job.type) ?? kindName(job)}
              </span>
              {job.type && <span className="block text-muted-foreground">{kindName(job)}</span>}
            </>
          ),
        },
        {
          label: t('admin.users.columns.status'),
          mobile: 'status',
          render: (job) => (
            <WorkStatus
              state={job.state}
              nextAt={job.due_at}
              retrying={job.state === 'RETRYING'}
              replaced={!job.retryable}
            />
          ),
        },
        {
          label: t('admin.work.why'),
          render: (job) => codeName('errors', job.error) ?? t('admin.work.noError'),
        },
        {
          label: t('admin.work.attempts'),
          className: 'tabular-nums',
          render: (job) => job.attempt_count,
        },
        {
          label: t('admin.audit.columns.at'),
          className: 'tabular-nums @min-[44rem]:whitespace-nowrap',
          render: (job) => when(job.sent_at ?? job.created_at),
        },
        {
          label: t('admin.work.action'),
          mobile: 'action',
          render: (job) =>
            job.retryable && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  onRestart({
                    kind: 'job',
                    id: job.id,
                    name: codeName('types', job.type) ?? kindName(job),
                  })
                }
              >
                {t('admin.work.restart.job.button')}
              </Button>
            ),
        },
      ]}
      query={useAdminJobs(filter)}
      empty={empty}
      rowKey={(job) => job.id}
    />
  );
}
