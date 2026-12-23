import { ApiError } from '@/lib/api/client';
import type { AuthRepository, Profile } from './auth-repository';

export const MOCK_USER: Profile = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'ops@wolfari.local',
  full_name: 'Điều Hành Mẫu',
  avatar: null,
  email_verified_at: '2026-11-01T00:00:00.000Z',
  status: 'ACTIVE',
  system_role: 'ADMIN',
  version: 1,
};
export const MOCK_LOGIN = { email: MOCK_USER.email, password: 'wolfari123' } as const;

/** Offline operator account, signed in at the start unless told otherwise. */
export function createMockAuthRepository({ signedIn = true } = {}): AuthRepository {
  return {
    demo: MOCK_LOGIN,
    restore: async () => (signedIn ? MOCK_USER : null),
    async login(email, password) {
      if (email !== MOCK_LOGIN.email || password !== MOCK_LOGIN.password)
        throw new ApiError({ status: 401, code: 'UNAUTHENTICATED' });
      signedIn = true;
      return MOCK_USER;
    },
    async logout() {
      signedIn = false;
    },
  };
}
