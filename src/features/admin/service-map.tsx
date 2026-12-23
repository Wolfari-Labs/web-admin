import { useTranslation } from 'react-i18next';
import { BellRing, CloudSun, KeyRound, MapIcon, Wallet, type LucideIcon } from 'lucide-react';
import { WolfMark } from '@/components/brand/logo';
import { cn } from '@/lib/utils';
import type { AdminOverview } from './admin-repository';

type Service = keyof AdminOverview['services'];
type State = AdminOverview['services'][Service];

const WIDTH = 640;
const HEIGHT = 350;
const HUB = { x: 320, y: 128 };
const STOPS: { id: Service; icon: LucideIcon; x: number; y: number; route: string }[] = [
  { id: 'identity', icon: KeyRound, x: 104, y: 48, route: 'M320 128Q216 28 104 48' },
  { id: 'automation', icon: BellRing, x: 536, y: 48, route: 'M320 128Q424 28 536 48' },
  { id: 'trip', icon: MapIcon, x: 104, y: 218, route: 'M320 128Q196 128 104 218' },
  { id: 'travel', icon: CloudSun, x: 536, y: 218, route: 'M320 128Q444 128 536 218' },
  { id: 'finance', icon: Wallet, x: 320, y: 262, route: 'M320 128Q344 196 320 262' },
];
const NODE: Record<State, string> = {
  up: 'bg-success-soft text-success',
  down: 'bg-danger text-white ring-6 ring-danger-soft dark:text-background',
  unknown: 'border-2 border-dashed border-warning bg-warning-soft text-warning',
};
const TEXT: Record<State, string> = {
  up: 'text-success',
  down: 'font-semibold text-danger',
  unknown: 'text-warning',
};

/**
 * The five services as stops on Wolfari's route map. The route to one that is down is broken.
 * On phones the same stops are a plain list.
 */
export function ServiceMap({ services }: { services: AdminOverview['services'] }) {
  const { t } = useTranslation();
  return (
    <section
      aria-label={t('admin.overview.services')}
      className="relative mx-auto w-full max-w-160 sm:h-[350px]"
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="absolute inset-0 hidden size-full sm:block"
        preserveAspectRatio="none"
        fill="none"
      >
        {STOPS.map(({ id, route }) =>
          services[id] === 'up' ? (
            <path key={id} d={route} strokeWidth={2} className="stroke-success/60" />
          ) : services[id] === 'down' ? (
            <path
              key={id}
              d={route}
              pathLength={100}
              strokeWidth={4}
              strokeDasharray="40 22 38"
              className="stroke-danger"
            />
          ) : (
            <path
              key={id}
              d={route}
              strokeWidth={2}
              strokeDasharray="6 8"
              className="stroke-warning"
            />
          ),
        )}
      </svg>
      <span
        aria-hidden="true"
        className="absolute hidden size-20 -translate-1/2 place-items-center rounded-full bg-white ring-1 ring-input outline-10 outline-primary-soft sm:grid"
        style={{ left: `${(HUB.x / WIDTH) * 100}%`, top: HUB.y }}
      >
        <WolfMark className="size-16" />
      </span>
      <ul className="grid gap-3 sm:contents">
        {STOPS.map(({ id, icon: Icon, x, y }) => {
          const state = services[id];
          return (
            <li
              key={id}
              className="flex items-center gap-3 text-sm sm:absolute sm:w-44 sm:-translate-x-1/2 sm:-translate-y-6 sm:flex-col sm:gap-1.5 sm:text-center"
              style={{ left: `${(x / WIDTH) * 100}%`, top: y }}
            >
              <span
                className={cn('grid size-12 shrink-0 place-items-center rounded-full', NODE[state])}
              >
                <Icon className="size-5.5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block leading-snug font-medium text-balance text-ink">
                  {t(`admin.overview.service.${id}.purpose`)}
                </span>
                <span className={cn('block text-[0.8125rem]', TEXT[state])}>
                  {t(`admin.overview.service.${id}.name`)}: {t(`admin.overview.state.${state}`)}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
