import type { ComponentType } from 'react';
import { createBrowserRouter } from 'react-router';
import { LoadingState } from '@/components/ui/states';
import { AdminLayout } from '@/features/admin/admin-layout';
import { RequireAdmin } from '@/features/admin/require-admin';
import { LoginPage } from '@/features/auth/login-page';
import { RequireAuth } from '@/features/auth/session';
import { NotFoundPage } from './not-found-page';
import { RouteError } from './route-error';

/** A page in its own chunk, loaded when its route is first opened. */
function lazyPage<Name extends string>(
  load: () => Promise<Record<Name, ComponentType>>,
  name: Name,
) {
  return { lazy: async () => ({ Component: (await load())[name] }) };
}

export const createAppRouter = () =>
  createBrowserRouter([
    {
      errorElement: <RouteError />,
      hydrateFallbackElement: <LoadingState className="min-h-dvh" />,
      children: [
        { path: 'login', element: <LoginPage /> },
        {
          element: (
            <RequireAuth>
              <RequireAdmin>
                <AdminLayout />
              </RequireAdmin>
            </RequireAuth>
          ),
          children: [
            {
              index: true,
              ...lazyPage(
                () => import('@/features/admin/pages/admin-overview-page'),
                'AdminOverviewPage',
              ),
            },
            {
              path: 'users',
              ...lazyPage(
                () => import('@/features/admin/pages/admin-users-page'),
                'AdminUsersPage',
              ),
            },
            {
              path: 'users/:userId',
              ...lazyPage(() => import('@/features/admin/pages/admin-user-page'), 'AdminUserPage'),
            },
            {
              path: 'trips',
              ...lazyPage(
                () => import('@/features/admin/pages/admin-trips-page'),
                'AdminTripsPage',
              ),
            },
            {
              path: 'trips/:tripId',
              ...lazyPage(() => import('@/features/admin/pages/admin-trip-page'), 'AdminTripPage'),
            },
            {
              path: 'health',
              ...lazyPage(
                () => import('@/features/admin/pages/admin-health-page'),
                'AdminHealthPage',
              ),
            },
            {
              path: 'work',
              ...lazyPage(() => import('@/features/admin/pages/admin-work-page'), 'AdminWorkPage'),
            },
            {
              path: 'payments',
              ...lazyPage(
                () => import('@/features/admin/pages/admin-payments-page'),
                'AdminPaymentsPage',
              ),
            },
            {
              path: 'providers',
              ...lazyPage(
                () => import('@/features/admin/pages/admin-providers-page'),
                'AdminProvidersPage',
              ),
            },
            {
              path: 'audit',
              ...lazyPage(
                () => import('@/features/admin/pages/admin-audit-page'),
                'AdminAuditPage',
              ),
            },
            { path: '*', element: <NotFoundPage /> },
          ],
        },
      ],
    },
  ]);
