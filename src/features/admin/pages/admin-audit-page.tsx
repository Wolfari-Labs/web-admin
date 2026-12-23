import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import type { AuditAction, AuditFilter } from '../admin-repository';
import { AuditTable } from '../audit-table';
import { PageHeader, Panel, Select } from '../components';

const ACTIONS = [
  'USER_LOCKED',
  'USER_UNLOCKED',
  'USER_SESSIONS_REVOKED',
  'ADMIN_GRANTED',
  'ADMIN_REVOKED',
  'ADMIN_EVENT_REPLAYED',
] as const satisfies AuditAction[];

const SERVICES = ['identity', 'trip', 'finance', 'travel', 'automation'] as const;

/** A day in Vietnam; `after` moves to the next midnight, because `to` is exclusive. */
function midnight(day: string | null, after = 0): string | undefined {
  if (!day || !/^\d{4}-\d\d-\d\d$/.test(day)) return undefined;
  const at = Date.parse(`${day}T00:00:00+07:00`);
  return Number.isNaN(at) ? undefined : new Date(at + after * 86_400_000).toISOString();
}

export function AdminAuditPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const service = SERVICES.find((value) => value === params.get('service')) ?? 'identity';
  const action =
    service === 'identity' ? ACTIONS.find((value) => value === params.get('action')) : undefined;
  const from = midnight(params.get('from'));
  const to = midnight(params.get('to'), 1);
  const target = params.get('target_id');
  const filter: AuditFilter = {
    service,
    ...(target ? { target_id: target } : {}),
    ...(action ? { action } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
  const set = (key: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (key === 'service') {
          next.delete('action');
          // Only the Trip and Finance logs share a target (the trip id).
          if (![service, value].every((log) => log === 'trip' || log === 'finance'))
            next.delete('target_id');
        }
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  return (
    <>
      <PageHeader title={t('admin.audit.title')} body={t('admin.audit.body')} />
      <Panel>
        <div className="flex flex-wrap items-end gap-3 border-b border-border px-5 py-3">
          <div className="grid w-full gap-1.5 sm:w-auto">
            <Label htmlFor="audit-service">{t('admin.audit.log')}</Label>
            <Select
              id="audit-service"
              value={service}
              onChange={(event) => set('service', event.target.value)}
            >
              {SERVICES.map((value) => (
                <option key={value} value={value}>
                  {t(`admin.audit.logs.${value}`)}
                </option>
              ))}
            </Select>
          </div>
          {service === 'identity' && (
            <div className="grid w-full gap-1.5 sm:w-auto">
              <Label htmlFor="audit-action">{t('admin.audit.columns.action')}</Label>
              <Select
                id="audit-action"
                value={action ?? ''}
                onChange={(event) => set('action', event.target.value)}
              >
                <option value="">{t('admin.audit.anyAction')}</option>
                {ACTIONS.map((value) => (
                  <option key={value} value={value}>
                    {t(`admin.audit.actions.${value}`)}
                  </option>
                ))}
              </Select>
            </div>
          )}
          {(['from', 'to'] as const).map((key) => (
            <div key={key} className="grid gap-1.5">
              <Label htmlFor={`audit-${key}`}>{t(`admin.audit.${key}`)}</Label>
              <Input
                id={`audit-${key}`}
                type="date"
                value={params.get(key) ?? ''}
                onChange={(event) => set(key, event.target.value)}
                className="w-40 text-sm"
              />
            </div>
          ))}
          {target && (
            <Button
              variant="outline"
              className="max-w-full break-all whitespace-normal"
              onClick={() => set('target_id', '')}
              aria-label={t('admin.audit.removeTarget', { target })}
            >
              {t('admin.audit.target', { target })} ×
            </Button>
          )}
          {params.size > 0 && (
            <Button variant="ghost" onClick={() => setParams({}, { replace: true })}>
              {t('admin.clearFilters')}
            </Button>
          )}
        </div>
        <AuditTable filter={filter} empty={t('admin.audit.none')} />
      </Panel>
    </>
  );
}
