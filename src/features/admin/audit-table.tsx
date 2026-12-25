import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { AuditFilter } from './admin-repository';
import { PagedTable } from './components';
import { actionTone, DOT } from './status';
import { useWhen } from './use-when';
import { useAdminAudit } from './queries';

export function AuditTable({ filter, empty }: { filter: AuditFilter; empty: string }) {
  const { t } = useTranslation();
  const when = useWhen();
  const audit = useAdminAudit(filter);
  return (
    <PagedTable
      label={t('admin.audit.title')}
      columns={[
        {
          label: t('admin.audit.columns.at'),
          className: 'tabular-nums @min-[44rem]:align-top @min-[44rem]:whitespace-nowrap',
          render: (entry) => when(entry.occurred_at),
        },
        {
          label: t('admin.audit.columns.action'),
          mobile: 'primary',
          className: 'col-span-full @min-[44rem]:align-top',
          render: (entry) => (
            <>
              <span className="flex items-center gap-2 font-semibold">
                <span
                  aria-hidden="true"
                  className={`size-2 shrink-0 rounded-full ${DOT[actionTone(entry.action)]}`}
                />
                {t(`admin.audit.actions.${entry.action}`)}
              </span>
              {entry.detail && <span className="block">{entry.detail}</span>}
              {entry.target.type !== 'USER' && entry.target.type !== 'TRIP' ? (
                <span className="block text-xs break-all text-muted-foreground">
                  {entry.target.id}
                </span>
              ) : (
                <Link
                  to={`/${entry.target.type === 'TRIP' ? 'trips' : 'users'}/${entry.target.id}`}
                  className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
                >
                  {entry.target.name ?? entry.target.id}
                </Link>
              )}
            </>
          ),
        },
        {
          label: t('admin.audit.columns.actor'),
          className: '@min-[44rem]:align-top',
          render: (entry) =>
            entry.actor.type === 'SYSTEM'
              ? t('admin.audit.server')
              : (entry.actor.name ?? entry.actor.id),
        },
        {
          label: t('admin.audit.columns.reason'),
          className: '@min-[44rem]:max-w-md @min-[44rem]:align-top',
          render: (entry) => (
            <>
              <span className="block whitespace-pre-wrap">{entry.reason}</span>
              {entry.correlation_id && (
                <span className="block text-xs break-all text-muted-foreground">
                  {t('admin.audit.reference', { id: entry.correlation_id })}
                </span>
              )}
            </>
          ),
        },
      ]}
      query={audit}
      empty={empty}
      rowKey={(entry) => entry.id}
    />
  );
}
