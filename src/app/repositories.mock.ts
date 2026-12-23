import { createMockAdminRepository } from '@/features/admin/admin-repository.mock';
import { createMockAuthRepository } from '@/features/auth/auth-repository.mock';
import type { Repositories } from './repositories';

export function createMockRepositories(): Repositories {
  return { auth: createMockAuthRepository(), admin: createMockAdminRepository(24, 190) };
}
