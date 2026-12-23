import { useTranslation } from 'react-i18next';
import { intlLocale } from '@/lib/format';

export function useNumber() {
  const { i18n } = useTranslation();
  const locale = intlLocale(i18n.language);
  return {
    count: (value: number) => new Intl.NumberFormat(locale).format(value),
    share: (value: number) =>
      new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(value),
  };
}
