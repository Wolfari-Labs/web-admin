import { Copy } from 'lucide-react';
import { toast } from '@/components/ui/toaster';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Label } from '@/components/ui/input';
import { Select, SelectOption } from '@/components/ui/select';
import { formatVnd } from '@/lib/format';
import type { AdminPayment } from '../admin-repository';
import { PagedTable, PageHeader, Panel } from '../components';
import { useAdminPayments } from '../queries';
import { useCodeName } from '../use-code-name';
import { useUrlFilters } from '../use-url-filters';
import { useWhen } from '../use-when';

const STATES = ['UNCLAIMED', 'WAITING_HOLDER'] as const satisfies AdminPayment['state'][];

/** Money that arrived and was not credited to a fund. It is settled outside the console. */
export function AdminPaymentsPage() {
  const { t, i18n } = useTranslation();
  async function copyReference(reference: string) {
    try {
      await navigator.clipboard.writeText(reference);
      toast({ title: t('admin.payments.copied'), tone: 'success' });
    } catch {
      toast({ title: t('admin.payments.copyFailed'), tone: 'error' });
    }
  }
  const when = useWhen();
  const codeName = useCodeName();
  const { params, setFilter } = useUrlFilters();
  const state = STATES.find((value) => value === params.get('state')) ?? 'UNCLAIMED';
  return (
    <>
      <PageHeader title={t('admin.payments.title')} body={t('admin.payments.body')} />
      <Panel>
        <div className="flex flex-wrap items-end gap-x-5 gap-y-3 border-b border-border px-5 py-3">
          <div className="grid w-full gap-1.5 sm:w-auto">
            <Label htmlFor="payment-state">{t('admin.payments.who')}</Label>
            <Select
              id="payment-state"
              value={state}
              onValueChange={(value) => setFilter('state', value)}
              className="sm:w-64"
            >
              {STATES.map((value) => (
                <SelectOption key={value} value={value}>
                  {t(`admin.payments.states.${value}`)}
                </SelectOption>
              ))}
            </Select>
          </div>
          <p className="min-w-0 flex-1 basis-80 text-sm text-pretty text-muted-foreground">
            {t(`admin.payments.next.${state}`)}
          </p>
        </div>
        <PagedTable
          label={t('admin.payments.title')}
          columns={[
            {
              label: t('admin.payments.columns.reason'),
              mobile: 'primary',
              render: (payment) => (
                <>
                  <span className="block font-semibold text-ink">
                    {codeName('payments', payment.reason) ?? t('admin.payments.noReason')}
                  </span>
                  <span className="block text-muted-foreground">
                    {t(`admin.payments.source.${payment.source}`)} · {payment.provider}
                  </span>
                </>
              ),
            },
            {
              label: t('admin.support.amount'),
              className: 'tabular-nums @min-[44rem]:whitespace-nowrap',
              render: (payment) =>
                payment.amount === null ? (
                  <span className="text-muted-foreground">{t('admin.payments.amountHidden')}</span>
                ) : (
                  <span className="font-semibold">{formatVnd(payment.amount, i18n.language)}</span>
                ),
            },
            {
              label: t('admin.payments.columns.reference'),
              className: 'break-all',
              render: ({ reference }) =>
                reference ? (
                  <button
                    type="button"
                    title={t('admin.payments.copyHint')}
                    className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-sm text-left text-primary underline-offset-4 hover:underline focus-visible:underline"
                    onClick={() => void copyReference(reference)}
                  >
                    <span className="min-w-0 break-all">{reference}</span>
                    <Copy aria-hidden="true" className="size-3.5 shrink-0" />
                  </button>
                ) : (
                  t('admin.payments.noReference')
                ),
            },
            {
              label: t('admin.support.holder'),
              render: (payment) => (
                <>
                  {payment.holder_user_id ? (
                    <Link
                      to={`/users/${payment.holder_user_id}`}
                      className="block underline-offset-4 hover:underline"
                    >
                      {payment.holder_name ?? payment.holder_user_id}
                    </Link>
                  ) : (
                    t('admin.payments.noFund')
                  )}
                  {payment.trip_id && (
                    <Link
                      to={`/trips/${payment.trip_id}`}
                      className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
                    >
                      {t('admin.work.openTrip')}
                    </Link>
                  )}
                </>
              ),
            },
            {
              label: t('admin.payments.columns.receivedAt'),
              className: 'tabular-nums @min-[44rem]:whitespace-nowrap',
              render: (payment) => when(payment.received_at),
            },
          ]}
          query={useAdminPayments({ state })}
          empty={t(`admin.payments.none.${state}`)}
          rowKey={(payment) => payment.id}
        />
      </Panel>
    </>
  );
}
