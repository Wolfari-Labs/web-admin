import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Select, SelectOption } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { AuditAction, AuditFilter } from '../admin-repository';
import { AuditTable } from '../audit-table';
import { PageHeader, Panel, SearchBox } from '../components';
import { useUrlFilters } from '../use-url-filters';

const SERVICES = ['identity', 'trip', 'finance', 'travel', 'automation'] as const;
/** What each service records. */
const ACTIONS_OF: Record<(typeof SERVICES)[number], AuditAction[]> = {
  identity: [
    'USER_LOCKED',
    'USER_UNLOCKED',
    'USER_SESSIONS_REVOKED',
    'ADMIN_GRANTED',
    'ADMIN_REVOKED',
    'ADMIN_EVENT_REPLAYED',
  ],
  trip: ['ADMIN_SUPPORT_VIEWED', 'ADMIN_EVENT_REPLAYED', 'ADMIN_OPERATION_RETRIED'],
  finance: ['ADMIN_SUPPORT_VIEWED', 'ADMIN_EVENT_REPLAYED'],
  travel: ['ADMIN_PROVIDER_UPDATED'],
  automation: ['ADMIN_JOB_RETRIED', 'ADMIN_PROVIDER_UPDATED'],
};
const ALL_ACTIONS = [...new Set(SERVICES.flatMap((service) => ACTIONS_OF[service]))];
const field = 'grid min-w-0 gap-1.5';

/** A day in Vietnam; `after` moves to the next midnight, because `to` is exclusive. */
function midnight(day: string | null, after = 0): string | undefined {
  if (!day || !/^\d{4}-\d\d-\d\d$/.test(day)) return undefined;
  const at = Date.parse(`${day}T00:00:00+07:00`);
  return Number.isNaN(at) ? undefined : new Date(at + after * 86_400_000).toISOString();
}

export function AdminAuditPage() {
  const { t } = useTranslation();
  const { params, q, text, setText, setFilter, clear } = useUrlFilters();
  const service = SERVICES.find((value) => value === params.get('service'));
  const actions = service ? ACTIONS_OF[service] : ALL_ACTIONS;
  const action = actions.find((value) => value === params.get('action'));
  const from = midnight(params.get('from'));
  const to = midnight(params.get('to'), 1);
  const filter: AuditFilter = {
    service: service ?? 'all',
    ...(action ? { action } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
  return (
    <>
      <PageHeader title={t('admin.audit.title')} body={t('admin.audit.body')} />
      <Panel>
        <div className="@container border-b border-border px-5 py-3">
          <div className="grid items-end gap-3 @min-[28rem]:grid-cols-2 @min-[58rem]:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.8fr)]">
            <div className={cn(field, '@min-[28rem]:col-span-2 @min-[40rem]:col-span-1')}>
              <Label htmlFor="audit-search">{t('admin.audit.searchLabel')}</Label>
              <SearchBox
                id="audit-search"
                label={t('admin.audit.searchLabel')}
                placeholder={t('admin.audit.search')}
                value={text}
                onChange={setText}
                className="sm:w-full"
              />
            </div>
            <div className={field}>
              <Label htmlFor="audit-service">{t('admin.audit.log')}</Label>
              <Select
                id="audit-service"
                value={service ?? ''}
                onValueChange={(value) => setFilter('service', value)}
              >
                <SelectOption value="">{t('admin.audit.anyLog')}</SelectOption>
                {SERVICES.map((value) => (
                  <SelectOption key={value} value={value}>
                    {t(`admin.audit.logs.${value}`)}
                  </SelectOption>
                ))}
              </Select>
            </div>
            <div className={field}>
              <Label htmlFor="audit-action">{t('admin.audit.columns.action')}</Label>
              <Select
                id="audit-action"
                value={action ?? ''}
                onValueChange={(value) => setFilter('action', value)}
              >
                <SelectOption value="">{t('admin.audit.anyAction')}</SelectOption>
                {actions.map((value) => (
                  <SelectOption key={value} value={value}>
                    {t(`admin.audit.actions.${value}`)}
                  </SelectOption>
                ))}
              </Select>
            </div>
            <div className="grid min-w-0 gap-3 @min-[19rem]:grid-cols-2 @min-[28rem]:col-span-2 @min-[40rem]:col-span-1">
              {(['from', 'to'] as const).map((key) => (
                <div key={key} className={field}>
                  <Label htmlFor={`audit-${key}`}>{t(`admin.audit.${key}`)}</Label>
                  <Input
                    id={`audit-${key}`}
                    type="date"
                    value={params.get(key) ?? ''}
                    onChange={(event) => setFilter(key, event.target.value)}
                    className="min-w-0 text-sm"
                  />
                </div>
              ))}
            </div>
          </div>
          {params.size > 0 && (
            <div className="mt-2 flex justify-end">
              <Button size="sm" variant="ghost" onClick={clear}>
                {t('admin.clearFilters')}
              </Button>
            </div>
          )}
        </div>
        <AuditTable filter={filter} search={q} empty={t('admin.audit.none')} />
      </Panel>
    </>
  );
}
