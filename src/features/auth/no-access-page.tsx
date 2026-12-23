import { useTranslation } from 'react-i18next';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { useSession } from './session';

/** Signed in, but not an administrator. Nothing about the console is shown or requested. */
export function NoAccessPage() {
  const { t } = useTranslation();
  const { profile, logout } = useSession();
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center justify-items-start gap-4 px-5 py-10">
      <Logo />
      <h1 className="mt-4 text-2xl font-extrabold text-ink">{t('auth.noAccess')}</h1>
      <p className="break-words text-muted-foreground">
        {t('auth.noAccessBody', { email: profile?.email })}
      </p>
      <Button onClick={() => void logout().catch(() => undefined)}>{t('auth.logout')}</Button>
    </main>
  );
}
