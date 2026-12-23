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
    <div className="flex items-center justify-center gap-2 bg-sun-soft px-4 py-1.5 text-center text-sm font-medium text-sun-soft-foreground">
      <FlaskConical className="size-4 shrink-0" aria-hidden="true" />
      {t('common.mockModeNotice')}
    </div>
  );
}
