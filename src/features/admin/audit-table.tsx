import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toaster';
import type { AuditFilter } from './admin-repository';
import { PagedTable } from './components';
import { actionTone, DOT } from './status';
import { useWhen } from './use-when';
import { useAdminAudit } from './queries';

function AuditReference({ id }: { id: string }) {
  const { t } = useTranslation();
  const label = t('admin.audit.copyReference');

  async function copy() {
    try {
      await navigator.clipboard.writeText(id);
      toast({ title: t('admin.audit.referenceCopied'), tone: 'success' });
    } catch {
      toast({ title: t('admin.audit.referenceCopyFailed'), tone: 'error' });
    }
  }

  return (
    <div className="flex items-start gap-1 text-xs text-muted-foreground">
      <span className="min-w-0 py-2 wrap-anywhere">{t('admin.audit.reference', { id })}</span>
      <Button
        variant="ghost"
        size="icon"
        className="size-8"
        aria-label={label}
        title={label}
        onClick={() => void copy()}
      >
        <Copy aria-hidden="true" />
      </Button>
    </div>
  );
}

export function AuditTable({
  filter,
  empty,
  search = '',
}: {
  filter: AuditFilter;
  empty: string;
  search?: string;
}) {
  const { t } = useTranslation();
  const when = useWhen();
  const audit = useAdminAudit(filter, search);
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
              {entry.correlation_id && <AuditReference id={entry.correlation_id} />}
            </>
          ),
        },
      ]}
      query={audit}
      empty={empty}
      emptyBeforeMore={search ? t('admin.audit.searchContinue') : undefined}
      moreLabel={search ? t('admin.audit.searchMore') : undefined}
      rowKey={(entry) => entry.id}
    />
  );
}
