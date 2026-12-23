import type { ReactNode } from 'react';
import { NoAccessPage } from '@/features/auth/no-access-page';
import { useSession } from '@/features/auth/session';

/** Convenience only: the Gateway and Identity check the role again on every request. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { profile } = useSession();
  return profile?.system_role === 'ADMIN' ? children : <NoAccessPage />;
}
