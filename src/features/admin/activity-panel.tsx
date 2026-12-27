import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Section } from './components';
import { useRecentActions } from './queries';
import { useCodeName } from './use-code-name';
import { actionTone, DOT } from './status';
import { useWhen } from './use-when';

/** The newest operator actions across every service's own log. */
export function ActivityPanel({ className }: { className?: string }) {
  const { t } = useTranslation();
  const when = useWhen();
  const codeName = useCodeName();
  const recent = useRecentActions();
  return (
    <Section
      id="overview-activity"
      title={t('admin.overview.activity.title')}
      aside={
        <Link
          to="/audit"
          className="inline-flex min-h-6 items-center text-sm text-primary underline-offset-4 hover:underline"
        >
          {t('admin.overview.activity.more')}
        </Link>
      }
      className={className}
    >
      {!recent.data ? (
        <Skeleton className="m-5 h-40" />
      ) : (
        <>
          {recent.data.unavailable.length > 0 && (
            <p className="px-5 pt-4 text-sm font-medium text-danger">
              {t('admin.overview.activity.unread', {
                names: recent.data.unavailable
                  .map((name) => t(`admin.audit.logs.${name}`))
                  .join(', '),
              })}
            </p>
          )}
          <ol className="px-5 pt-4">
            {recent.data.items.map((entry) => {
              const { type, id, name } = entry.target;
              return (
                <li
                  key={entry.id}
                  className="relative border-l border-border pb-4 pl-4 text-sm break-words last:border-transparent"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute top-1.5 -left-[5px] size-2.5 rounded-full ring-3 ring-surface',
                      DOT[actionTone(entry.action)],
                    )}
                  />
                  <span className="font-medium text-ink">
                    {t(`admin.audit.actions.${entry.action}`)}
                  </span>
                  {': '}
                  {type === 'USER' || type === 'TRIP' ? (
                    <Link
                      to={`/${type === 'TRIP' ? 'trips' : 'users'}/${id}`}
                      className="text-primary underline decoration-primary/40 underline-offset-4"
                    >
                      {name ?? id}
                    </Link>
                  ) : (
                    (codeName('types', entry.detail) ?? name)
                  )}
                  <span className="block text-muted-foreground">{entry.reason}</span>
                  <span className="block text-xs text-muted-foreground tabular-nums">
                    {when(entry.occurred_at)},{' '}
                    {entry.actor.type === 'SYSTEM'
                      ? t('admin.audit.server')
                      : (entry.actor.name ?? entry.actor.id)}
                  </span>
                </li>
              );
            })}
          </ol>
          {!recent.data.items.length && !recent.data.unavailable.length && (
            <p className="px-5 py-4 text-sm text-muted-foreground">
              {t('admin.overview.activity.none')}
            </p>
          )}
        </>
      )}
    </Section>
  );
}
