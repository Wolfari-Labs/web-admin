import { useTranslation } from 'react-i18next';

/** Words for a code from the server; a code without a translation is shown as it is. */
export function useCodeName() {
  const { t, i18n } = useTranslation();
  return (group: 'types' | 'errors' | 'payments', code: string | null) => {
    if (code === null) return null;
    const key = `admin.codes.${group}.${code}`;
    return i18n.exists(key) ? t(key as 'admin.codes.types.ACCOUNT_EMAIL') : code;
  };
}
