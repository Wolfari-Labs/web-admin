import { useState, type FormEvent } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useRepositories } from '@/app/repositories';
import { Logo } from '@/components/brand/logo';
import { LanguageSwitcher, ThemeToggle } from '@/components/layout/preferences';
import { MockModeBanner } from '@/components/layout/shell';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { errorMessageKey } from '@/components/ui/states';
import { isApiError } from '@/lib/api/client';
import { safeNext, useSession } from './session';

function messageKey(error: unknown) {
  if (!isApiError(error)) return errorMessageKey(error);
  if (error.status === 401 || error.status === 400) return 'auth.wrong';
  if (error.status === 403) return 'auth.refused';
  if (error.status === 429) return 'auth.tooMany';
  return errorMessageKey(error);
}

export function LoginPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const { status, expired, login } = useSession();
  const { auth } = useRepositories();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<ReturnType<typeof messageKey> | 'auth.required'>();

  if (status === 'authenticated') return <Navigate to={safeNext(params.get('next'))} replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!email.trim() || !password) return setProblem('auth.required');
    setPending(true);
    setProblem(undefined);
    try {
      await login(email.trim(), password);
    } catch (error) {
      setPassword('');
      setProblem(messageKey(error));
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <MockModeBanner />
      <div className="flex justify-end gap-1 p-3">
        <LanguageSwitcher />
        <ThemeToggle />
      </div>
      <main className="mx-auto grid w-full max-w-md flex-1 content-center gap-6 px-5 pt-4 pb-24">
        <Logo />
        <div className="grid gap-1">
          <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-ink">{t('auth.title')}</h1>
          <p className="text-muted-foreground">{t('auth.body')}</p>
        </div>
        {expired && (
          <p role="status" className="rounded-md bg-sun-soft px-4 py-3 text-sun-soft-foreground">
            {t('auth.expired')}
          </p>
        )}
        <form className="grid gap-4" onSubmit={(event) => void submit(event)} noValidate>
          <Field label={t('auth.email')}>
            {(control) => (
              <Input
                {...control}
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            )}
          </Field>
          <Field label={t('auth.password')}>
            {(control) => (
              <Input
                {...control}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            )}
          </Field>
          {problem && (
            <p role="alert" className="font-medium text-danger">
              {t(problem)}
            </p>
          )}
          <Button type="submit" loading={pending}>
            {t('auth.submit')}
          </Button>
        </form>
        <p className="text-sm text-muted-foreground">{t('auth.forgot')}</p>
        {auth.demo && (
          <p className="text-sm text-muted-foreground">{t('auth.demo', { ...auth.demo })}</p>
        )}
      </main>
    </div>
  );
}
