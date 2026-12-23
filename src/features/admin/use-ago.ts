import { useTranslation } from 'react-i18next';
import { intlLocale } from '@/lib/format';

/** "20 minutes ago", measured from the moment the figures were read. */
export function useAgo() {
  const { i18n } = useTranslation();
  return (iso: string, now: string) => {
    const minutes = Math.max(0, Math.round((Date.parse(now) - Date.parse(iso)) / 60_000));
    const [value, unit] =
      minutes < 60
        ? ([minutes, 'minute'] as const)
        : minutes < 48 * 60
          ? ([Math.round(minutes / 60), 'hour'] as const)
          : ([Math.round(minutes / 1440), 'day'] as const);
    return new Intl.RelativeTimeFormat(intlLocale(i18n.language)).format(-value, unit);
  };
}
