import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Link, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router';
import { Dialog as DialogPrimitive, Tooltip as TooltipPrimitive } from 'radix-ui';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  ChevronLeft,
  History,
  LayoutDashboard,
  ListRestart,
  Menu,
  Plug,
  Route,
  UsersRound,
  X,
} from 'lucide-react';
import { Logo, WolfMark } from '@/components/brand/logo';
import { NavigationProgress } from '@/components/brand/motion';
import { AccountMenu } from '@/components/layout/account-menu';
import { LanguageSwitcher, ThemeToggle } from '@/components/layout/preferences';
import { MockModeBanner, SkipLink } from '@/components/layout/shell';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { failedWork } from './failed-work';
import { useAdminHealth } from './queries';

// Only sections with a real API appear here.
const GROUPS = [
  { id: 'home', items: [{ id: 'overview', to: '/', icon: LayoutDashboard }] },
  {
    id: 'manage',
    items: [
      { id: 'users', to: '/users', icon: UsersRound },
      { id: 'trips', to: '/trips', icon: Route },
    ],
  },
  {
    id: 'operate',
    items: [
      { id: 'health', to: '/health', icon: Activity },
      { id: 'work', to: '/work', icon: ListRestart },
      { id: 'providers', to: '/providers', icon: Plug },
      { id: 'audit', to: '/audit', icon: History },
    ],
  },
] as const;
const COLLAPSED_KEY = 'wolfari.admin.collapsed';
const DESKTOP_MEDIA_QUERY = '(min-width: 64rem)';
const CONTENT_CONTAINER = 'mx-auto w-full max-w-[1320px] px-4 sm:px-6';

function savedCollapsed() {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

/** How many pieces of work failed, and whether a service is down; shown beside the menu item. */
function useAlerts(): Partial<Record<string, { text: string; label: string }>> {
  const { t } = useTranslation();
  const { data } = useAdminHealth();
  if (!data) return {};
  const failed = failedWork(data);
  const down = Object.values(data.services).filter((state) => state === 'down').length;
  return {
    ...(failed && {
      work: { text: String(failed), label: t('admin.failedCount', { count: failed }) },
    }),
    ...(down && { health: { text: String(down), label: t('admin.serviceDown') } }),
  };
}

function AdminNav({ collapsed = false }: { collapsed?: boolean }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const alerts = useAlerts();
  return (
    <TooltipPrimitive.Provider delayDuration={100} skipDelayDuration={300}>
      <nav aria-label={t('admin.sections')} className="grid content-start gap-5">
        {GROUPS.map((group) => (
          <div key={group.id} className="grid gap-1">
            {group.id !== 'home' &&
              (collapsed ? (
                <hr className="mx-2 mb-2 border-white/15" />
              ) : (
                <span className="px-3 pb-1 text-xs font-medium whitespace-nowrap text-white/70">
                  {t(`admin.groups.${group.id}`)}
                </span>
              ))}
            {group.items.map((item) => {
              const name = t(`admin.nav_items.${item.id}`);
              const alert = alerts[item.id];
              const active =
                pathname === item.to || (item.to !== '/' && pathname.startsWith(`${item.to}/`));
              return (
                <TooltipPrimitive.Root key={item.id} open={collapsed ? undefined : false}>
                  <TooltipPrimitive.Trigger asChild>
                    {/* A plain class string: the tooltip trigger cannot merge NavLink's function. */}
                    <Link
                      to={item.to}
                      aria-current={active ? 'page' : undefined}
                      aria-description={alert?.label}
                      className={cn(
                        'relative flex min-h-11 items-center gap-3 rounded-md px-3 text-sm whitespace-nowrap transition-colors lg:min-h-10',
                        active
                          ? 'bg-white/16 font-semibold text-white'
                          : 'text-white/80 hover:bg-white/8 hover:text-white',
                      )}
                    >
                      <item.icon className="size-5 shrink-0" aria-hidden="true" />
                      <span className={cn('min-w-0 flex-1 truncate', collapsed && 'sr-only')}>
                        {name}
                      </span>
                      {alert && (
                        <span
                          aria-hidden="true"
                          title={alert.label}
                          className={cn(
                            'grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1.5 text-xs font-bold text-background tabular-nums',
                            collapsed &&
                              'absolute top-0.5 right-0.5 h-4 min-w-4 px-1 text-[0.625rem]',
                          )}
                        >
                          {alert.text}
                        </span>
                      )}
                    </Link>
                  </TooltipPrimitive.Trigger>
                  <TooltipPrimitive.Portal>
                    <TooltipPrimitive.Content
                      side="right"
                      sideOffset={10}
                      className="z-50 rounded-md bg-ink px-2.5 py-1.5 text-sm font-medium text-background shadow-pop"
                    >
                      {alert ? `${name} · ${alert.label}` : name}
                    </TooltipPrimitive.Content>
                  </TooltipPrimitive.Portal>
                </TooltipPrimitive.Root>
              );
            })}
          </div>
        ))}
      </nav>
    </TooltipPrimitive.Provider>
  );
}

/** The console's own shell: sidebar from 1024 px, a drawer below it. */
export function AdminLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(savedCollapsed);
  const [drawer, setDrawer] = useState(false);
  const sidebarToggle = useRef<HTMLButtonElement>(null);
  const section = GROUPS.flatMap((group) => [...group.items]).find(
    ({ to }) => pathname === to || (to !== '/' && pathname.startsWith(`${to}/`)),
  );
  const sectionName = section && t(`admin.nav_items.${section.id}`);
  const parent = section && section.to !== pathname ? section.to : '/';

  useEffect(() => {
    const previous = document.title;
    document.title = [sectionName, t('admin.title')].filter(Boolean).join(' · ');
    return () => {
      document.title = previous;
    };
  }, [sectionName, t]);

  useEffect(() => {
    const desktop = window.matchMedia?.(DESKTOP_MEDIA_QUERY);
    if (!desktop) return;

    function closeDrawerOnDesktop(event: MediaQueryListEvent) {
      if (event.matches) setDrawer(false);
    }

    desktop.addEventListener('change', closeDrawerOnDesktop);
    return () => desktop.removeEventListener('change', closeDrawerOnDesktop);
  }, []);

  function toggle() {
    setCollapsed(!collapsed);
    try {
      localStorage.setItem(COLLAPSED_KEY, collapsed ? '0' : '1');
    } catch {
      // Not persisted; still applied to this tab.
    }
  }

  function goBack(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;

    // Index zero is a direct visit, so let the link use its parent destination.
    const index = window.history.state?.idx;
    if (typeof index !== 'number' || index <= 0) return;

    event.preventDefault();
    void navigate(-1);
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollRestoration />
      <SkipLink />
      <NavigationProgress />
      <MockModeBanner />
      <div className="flex flex-1">
        <aside
          data-theme="dark"
          className={cn(
            'sticky top-0 z-50 hidden h-dvh shrink-0 bg-bar text-foreground transition-[width] duration-200 ease-out lg:block',
            collapsed ? 'w-17' : 'w-60',
          )}
        >
          <div className="flex h-full flex-col gap-6 overflow-x-hidden overflow-y-auto px-3 py-4">
            <Link to="/" className="flex h-10 w-fit shrink-0 items-center rounded-md px-1">
              {collapsed ? <WolfMark /> : <Logo />}
              <span className="sr-only">{t('admin.nav_items.overview')}</span>
            </Link>
            <AdminNav collapsed={collapsed} />
          </div>
          <button
            ref={sidebarToggle}
            type="button"
            onClick={toggle}
            aria-expanded={!collapsed}
            aria-label={t(collapsed ? 'admin.expand' : 'admin.collapse')}
            title={t(collapsed ? 'admin.expand' : 'admin.collapse')}
            className="absolute top-5.5 -right-3.5 grid size-7 place-items-center rounded-full border border-white/25 bg-bar text-white shadow-pop hover:bg-primary-soft"
          >
            <ChevronLeft
              className={cn('size-4 transition-transform', collapsed && 'rotate-180')}
              aria-hidden="true"
            />
          </button>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 h-14 border-b border-border bg-surface">
            <div className={cn(CONTENT_CONTAINER, 'flex h-full items-center gap-2')}>
              <DialogPrimitive.Root open={drawer} onOpenChange={setDrawer}>
                <DialogPrimitive.Trigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="lg:hidden"
                    aria-label={t('admin.openMenu')}
                  >
                    <Menu aria-hidden="true" />
                  </Button>
                </DialogPrimitive.Trigger>
                <DialogPrimitive.Portal>
                  <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/45 lg:hidden" />
                  <DialogPrimitive.Content
                    data-theme="dark"
                    aria-describedby={undefined}
                    onCloseAutoFocus={(event) => {
                      if (window.matchMedia?.(DESKTOP_MEDIA_QUERY).matches) {
                        event.preventDefault();
                        sidebarToggle.current?.focus({ preventScroll: true });
                      }
                    }}
                    onClick={(event) => {
                      if ((event.target as Element).closest('a')) setDrawer(false);
                    }}
                    className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col gap-6 overflow-y-auto bg-bar px-3 py-4 text-foreground shadow-pop lg:hidden"
                  >
                    <div className="flex items-center justify-between pl-3">
                      <DialogPrimitive.Title className="font-semibold text-white">
                        {t('admin.title')}
                      </DialogPrimitive.Title>
                      <DialogPrimitive.Close asChild>
                        <Button variant="ghost" size="icon" aria-label={t('common.close')}>
                          <X aria-hidden="true" />
                        </Button>
                      </DialogPrimitive.Close>
                    </div>
                    <AdminNav />
                  </DialogPrimitive.Content>
                </DialogPrimitive.Portal>
              </DialogPrimitive.Root>
              <span className="min-w-0 truncate text-sm">
                <span className="hidden text-muted-foreground sm:inline">
                  <Link
                    to={parent}
                    replace
                    onClick={goBack}
                    className="rounded-sm underline decoration-border underline-offset-4 hover:text-primary hover:decoration-current focus-visible:text-primary focus-visible:decoration-current"
                  >
                    {t('admin.title')}
                  </Link>
                  {sectionName && ' / '}
                </span>
                <span className="font-semibold">{sectionName}</span>
              </span>
              <div className="ml-auto flex items-center gap-1">
                <span className="hidden sm:contents">
                  <LanguageSwitcher />
                  <ThemeToggle />
                </span>
                <AccountMenu />
              </div>
            </div>
          </header>
          <main
            id="main"
            tabIndex={-1}
            className={cn(CONTENT_CONTAINER, 'flex-1 py-6 outline-none')}
          >
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
