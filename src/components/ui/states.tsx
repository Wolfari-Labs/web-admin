import { useTranslation } from 'react-i18next';
import { AlertTriangle } from '@/components/brand/icons';
import { BrandLoader } from '@/components/brand/motion';
import { Button } from './button';
import { isApiError } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import type { vi } from '@/locales/vi';

type ErrorKey = `errors.${Exclude<keyof typeof vi.errors, 'reference' | 'title' | 'offlineTitle'>}`;

/** Maps any failure to a readable, translated message (never a raw server string). */
export function errorMessageKey(error: unknown): ErrorKey {
  if (!isApiError(error)) return 'errors.generic';
  if (error.code === 'NETWORK_ERROR') return 'errors.network';
  if (error.status === 404) return 'errors.notFound';
  if (error.status === 403) return 'errors.forbidden';
  if (error.status === 503 || error.status === 429) return 'errors.unavailable';
  return 'errors.generic';
}

export function LoadingState({ label, className }: { label?: string; className?: string }) {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      className={cn('flex flex-col items-center justify-center gap-3 py-16', className)}
    >
      <BrandLoader size={56} />
      <span className="text-sm font-medium text-muted-foreground">
        {label ?? t('common.loading')}
      </span>
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
  className,
}: {
  error: unknown;
  onRetry?: () => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const reference = isApiError(error) ? error.correlationId : null;
  const offline = isApiError(error, 'NETWORK_ERROR');
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center gap-3 border px-6 text-center',
        offline
          ? 'rounded-[26px] border-border bg-surface pt-7 pb-6'
          : 'rounded-xl border-danger/30 bg-danger-soft py-10',
        className,
      )}
    >
      <AlertTriangle className="size-8 text-danger" aria-hidden="true" />
      <h2 className="text-lg font-bold">{t(offline ? 'errors.offlineTitle' : 'errors.title')}</h2>
      <p className="max-w-md">{t(errorMessageKey(error))}</p>
      {reference && (
        <p className="text-xs text-muted-foreground">{t('errors.reference', { id: reference })}</p>
      )}
      {onRetry && (
        <Button variant="outline" onClick={onRetry} className="mt-1">
          {t('common.retry')}
        </Button>
      )}
    </div>
  );
}
