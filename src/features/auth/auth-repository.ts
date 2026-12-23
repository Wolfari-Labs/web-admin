import type { components } from '@/lib/api/generated/identity';
import {
  acceptLogin,
  apiRequest,
  logoutSession,
  restoreProfile,
  session,
  watchSessionChanges,
  withSessionLock,
} from '@/lib/api/client';

export type Profile = components['schemas']['Profile'];
type AuthData = components['schemas']['AuthResponse']['data'];

/** Signing in and out; the UI never talks to fetch directly. */
export interface AuthRepository {
  /** Present only on the offline sample repository. */
  readonly demo?: { email: string; password: string };
  /** Clears stale in-memory credentials when another tab replaces the browser cookie. */
  watchSessionChanges?(): (() => void) | undefined;
  /** Restores the session from the refresh cookie; null when signed out. */
  restore(signal?: AbortSignal): Promise<Profile | null>;
  login(email: string, password: string): Promise<Profile>;
  logout(): Promise<void>;
}

export function createApiAuthRepository(): AuthRepository {
  return {
    watchSessionChanges,
    async restore(signal) {
      signal?.throwIfAborted();
      if (!session.get()) return restoreProfile(signal);
      return (await apiRequest<Profile>('/me', { signal })).data;
    },
    login: (email, password) =>
      withSessionLock(async () => {
        const { data } = await apiRequest<AuthData>('/auth/login', {
          method: 'POST',
          body: { email, password },
          auth: false,
          signal: AbortSignal.timeout(15_000),
        });
        acceptLogin(data);
        return data.profile;
      }),
    logout: logoutSession,
  };
}
