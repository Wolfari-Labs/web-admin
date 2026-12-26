import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { DayCount } from './growth';
import { useNumber } from './use-number';

const STEPS = [1, 2, 3, 4, 5, 10, 15, 20, 25, 50, 75, 100, 150, 200, 250];
/** A round axis top with four whole-number steps. */
function scale(max: number) {
  const step = STEPS.find((size) => size * 4 >= max) ?? Math.ceil(max / 4);
  return { top: step * 4, ticks: [4, 3, 2, 1, 0].map((n) => n * step) };
}

function formatCalendarDay(isoDay: string, withYear = false) {
  const [year, month, day] = isoDay.split('-');
  const date = `${day}/${month}`;
  return withYear ? `${date}/${year}` : date;
}

/**
 * New rows per day, one column each. Today is still running, so its column is hollow. The slider
 * over the plot serves mouse, touch, keyboard and screen readers.
 */
export function GrowthChart({ days, label }: { days: DayCount[]; label: string }) {
  const { t } = useTranslation();
  const { count } = useNumber();
  const [shown, setShown] = useState<number | null>(null);
  const last = days.length - 1;
  const { top, ticks } = scale(Math.max(...days.map((day) => day.count)));
  const at = Math.min(shown ?? last, last);
  const point = days[at];
  if (!point) return null;
  const read = `${formatCalendarDay(point.day, true)}${at === last ? ` (${t('admin.overview.growth.today')})` : ''}`;
  const every = days.length > 14 ? 7 : days.length > 7 ? 2 : 1;
  return (
    <div>
      <p aria-hidden="true" className="mb-4 text-sm text-muted-foreground">
        {read}: <strong className="text-foreground">{count(point.count)}</strong> {label}
      </p>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2">
        <div aria-hidden="true" className="relative w-6 text-right text-xs text-muted-foreground">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 -translate-y-1/2 tabular-nums"
              style={{ top: `${100 - (tick / top) * 100}%` }}
            >
              {count(tick)}
            </span>
          ))}
        </div>
        <div className="relative h-64">
          <div aria-hidden="true" className="absolute inset-0">
            {ticks.map((tick) => (
              <span
                key={tick}
                className={cn(
                  'absolute inset-x-0 border-t',
                  tick === 0 ? 'border-input' : 'border-dashed border-border',
                )}
                style={{ top: `${100 - (tick / top) * 100}%` }}
              />
            ))}
            <div className="absolute inset-0 flex items-end">
              {days.map((day, i) => (
                <span key={day.day} className="flex h-full flex-1 items-end justify-center">
                  <span
                    className={cn(
                      'w-[72%] max-w-10 rounded-t-[2px]',
                      i === last
                        ? 'border border-b-0 border-dashed border-chart-main'
                        : 'bg-chart-main',
                      days.length > 7 && i < days.length - 7 && 'opacity-45',
                      shown !== null && (shown === i ? 'opacity-100' : 'opacity-30'),
                    )}
                    style={{ height: `${(day.count / top) * 100}%` }}
                  />
                </span>
              ))}
            </div>
          </div>
          <input
            type="range"
            min={0}
            max={last}
            value={at}
            aria-label={t('admin.overview.growth.pick')}
            aria-valuetext={`${read}: ${count(point.count)} ${label}`}
            onChange={(event) => setShown(Number(event.target.value))}
            onFocus={(event) => {
              if (event.target.matches(':focus-visible')) setShown(at);
            }}
            onBlur={() => setShown(null)}
            onPointerMove={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              const part = (event.clientX - box.left) / box.width;
              setShown(Math.min(Math.max(Math.floor(part * days.length), 0), last));
            }}
            onPointerLeave={() => setShown(null)}
            className="peer absolute inset-0 z-10 m-0 size-full cursor-default touch-pan-y opacity-0"
          />
          <span className="pointer-events-none absolute -inset-1 outline-ring peer-focus-visible:outline-2" />
        </div>
        <span />
        <div
          aria-hidden="true"
          className="@container mt-1.5 flex h-4 text-xs text-muted-foreground tabular-nums"
        >
          {days.map((day, i) => (
            <span key={day.day} className="flex w-0 flex-1 justify-center whitespace-nowrap">
              {(last - i) % every === 0 && (
                <span
                  className={cn(
                    every < 7 && (last - i) % (every * 2) !== 0 && '@max-[16rem]:hidden',
                  )}
                >
                  {formatCalendarDay(day.day)}
                </span>
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
