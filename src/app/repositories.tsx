import { createContext, useContext, type ReactNode } from 'react';
import { createApiAdminRepository, type AdminRepository } from '@/features/admin/admin-repository';
import { createApiAuthRepository, type AuthRepository } from '@/features/auth/auth-repository';

/** Every data source the UI uses. Each has a real (Gateway) and a sample implementation. */
export interface Repositories {
  auth: AuthRepository;
  admin: AdminRepository;
}

export async function createRepositories(): Promise<Repositories> {
  if (__WOLFARI_DEMO__ && import.meta.env.MODE === 'mock') {
    const { createMockRepositories } = await import('./repositories.mock');
    return createMockRepositories();
  }
  return { auth: createApiAuthRepository(), admin: createApiAdminRepository() };
}

const RepositoriesContext = createContext<Repositories | null>(null);

export function RepositoriesProvider({
  repositories,
  children,
}: {
  repositories: Repositories;
  children: ReactNode;
}) {
  return <RepositoriesContext value={repositories}>{children}</RepositoriesContext>;
}

export function useRepositories(): Repositories {
  const value = useContext(RepositoriesContext);
  if (!value) throw new Error('useRepositories must be used inside RepositoriesProvider');
  return value;
}
