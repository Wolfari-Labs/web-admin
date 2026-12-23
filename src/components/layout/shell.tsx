import { useTranslation } from 'react-i18next';
import { FlaskConical } from 'lucide-react';

export function SkipLink() {
  const { t } = useTranslation();
  return (
    <a
      href="#main"
      className="sr-only z-[70] rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
    >
      {t('common.skipToContent')}
    </a>
  );
}

export function MockModeBanner() {
  const { t } = useTranslation();
  if (!__WOLFARI_DEMO__) return null;
  return (
    <aside
      aria-label={t('common.mockModeNotice')}
      className="flex items-center justify-center gap-2 border-b border-border bg-surface-muted px-4 py-1 text-center text-xs text-muted-foreground"
    >
      <FlaskConical className="size-3.5 shrink-0" aria-hidden="true" />
      {t('common.mockModeNotice')}
    </aside>
  );
}
