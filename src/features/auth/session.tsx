import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Navigate, useLocation } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useRepositories } from '@/app/repositories';
import { LoadingState } from '@/components/ui/states';
import { session as tokens } from '@/lib/api/client';
import type { Profile } from './auth-repository';

type Status = 'loading' | 'anonymous' | 'authenticated';
interface SessionValue {
  status: Status;
  profile: Profile | null;
  /** The session ended on its own (the refresh failed), not by signing out. */
  expired: boolean;
  login(email: string, password: string): Promise<void>;
  logout(): Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const { auth } = useRepositories();
  const queryClient = useQueryClient();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [expired, setExpired] = useState(false);
  const leaving = useRef(false);
  const restoring = useRef<AbortController | null>(null);

  useEffect(() => auth.watchSessionChanges?.(), [auth]);

  useEffect(() => {
    const controller = new AbortController();
    restoring.current = controller;
    auth
      .restore(controller.signal)
      .then((restored) => {
        if (controller.signal.aborted) return;
        setProfile(restored);
        setStatus(restored ? 'authenticated' : 'anonymous');
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('anonymous');
      });
    return () => controller.abort();
  }, [auth]);

  // A failed refresh elsewhere clears the in-memory token: reflect it as signed out.
  useEffect(
    () =>
      tokens.subscribe(() => {
        if (!tokens.get() && status === 'authenticated') {
          if (!leaving.current) setExpired(true);
          setProfile(null);
          setStatus('anonymous');
          queryClient.clear();
        }
      }),
    [queryClient, status],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      restoring.current?.abort();
      const next = await auth.login(email, password);
      queryClient.clear();
      setProfile(next);
      setStatus('authenticated');
      setExpired(false);
    },
    [auth, queryClient],
  );
  const logout = useCallback(async () => {
    // Signing out on purpose clears the token too; that is not an expired session.
    leaving.current = true;
    restoring.current?.abort();
    try {
      await auth.logout();
    } finally {
      setProfile(null);
      setStatus('anonymous');
      queryClient.clear();
      leaving.current = false;
    }
  }, [auth, queryClient]);

  const value = useMemo(
    () => ({ status, profile, expired, login, logout }),
    [status, profile, expired, login, logout],
  );
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}

/** Sends signed-out visitors to the login page and brings them back afterwards. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const { pathname, search } = useLocation();
  if (status === 'loading') return <LoadingState className="min-h-dvh" />;
  if (status === 'anonymous') {
    const next = pathname + search;
    return (
      <Navigate to={next === '/' ? '/login' : `/login?${new URLSearchParams({ next })}`} replace />
    );
  }
  return children;
}

/** Only allow paths of this site as post-login destinations. */
export function safeNext(value: string | null): string {
  if (
    !value?.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    /[\r\n\t]/.test(value)
  )
    return '/';
  return value;
}
