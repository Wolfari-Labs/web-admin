import { useId } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Tooltip } from 'radix-ui';
import { toast } from '@/components/ui/toaster';
import type { AuditFilter } from './admin-repository';
import { PagedTable } from './components';
import { actionTone, TONE_TEXT } from './status';
import { useWhen } from './use-when';
import { useAdminAudit } from './queries';
import { useCodeName } from './use-code-name';

function AuditReason({
  reason,
  reference,
  hintId,
}: {
  reason: string;
  reference: string | null;
  hintId: string;
}) {
  const { t } = useTranslation();
  const text = reason.trim() ? reason : t('admin.audit.noReason');
  if (!reference) return <span className="block whitespace-pre-wrap">{text}</span>;

  const hint = t('admin.audit.copyReferenceHint');
  const preview =
    reference.length > 16 ? `${reference.slice(0, 8)}…${reference.slice(-8)}` : reference;
  async function copy(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      toast({ title: t('admin.audit.referenceCopied'), tone: 'success' });
    } catch {
      toast({ title: t('admin.audit.referenceCopyFailed'), tone: 'error' });
    }
  }

  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          aria-describedby={hintId}
          className="block w-fit max-w-full cursor-pointer rounded-sm text-left wrap-anywhere whitespace-pre-wrap underline-offset-4 hover:underline focus-visible:underline"
          onClick={() => void copy(reference)}
        >
          {text}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="z-50 max-w-[var(--radix-tooltip-content-available-width)] rounded-md border border-neutral-200 bg-white px-2.5 py-1.5 text-sm text-neutral-800 shadow-pop"
        >
          {hint}: <span className="font-mono whitespace-nowrap">{preview}</span>
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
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
  const hintId = useId();
  const when = useWhen();
  const codeName = useCodeName();
  const audit = useAdminAudit(filter, search);
  const unavailable = [...new Set(audit.data?.pages.flatMap((page) => page.unavailable))];
  const table = (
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
              <span className={`block font-semibold ${TONE_TEXT[actionTone(entry.action)]}`}>
                {t(`admin.audit.actions.${entry.action}`)}
              </span>
              {entry.detail && <span className="block">{codeName('types', entry.detail)}</span>}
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
            <AuditReason reason={entry.reason} reference={entry.correlation_id} hintId={hintId} />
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
  return (
    <Tooltip.Provider delayDuration={150}>
      <span id={hintId} hidden>
        {t('admin.audit.copyReferenceHint')}
      </span>
      {unavailable.length > 0 && (
        <p
          role="status"
          className="border-b border-border px-5 py-3 text-sm font-medium text-danger"
        >
          {t('admin.overview.activity.unread', {
            names: unavailable.map((name) => t(`admin.audit.logs.${name}`)).join(', '),
          })}
        </p>
      )}
      {table}
    </Tooltip.Provider>
  );
}
