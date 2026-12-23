import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { useNumber } from './use-number';

/** Chart colours; checked for colour blindness in both themes. Values always stand beside them. */
const TONE = { waiting: 'bg-chart-waiting', bad: 'bg-chart-bad' } as const;
type Tone = keyof typeof TONE;

export function LegendDot({ tone }: { tone: Tone }) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-block size-2 shrink-0 rounded-full', TONE[tone])}
    />
  );
}

/** Horizontal stacked bar on a scale shared by its table. The numbers stand in the next columns. */
export function StackedBar({
  parts,
  max,
}: {
  parts: { tone: Tone; value: number }[];
  max: number;
}) {
  return (
    <span aria-hidden="true" className="flex h-2 w-full gap-0.5">
      {parts
        .filter((part) => part.value > 0)
        .map((part) => (
          <span
            key={part.tone}
            className={cn('min-w-1 rounded-[2px]', TONE[part.tone])}
            style={{ width: `${(part.value / max) * 100}%` }}
          />
        ))}
    </span>
  );
}

/** How much of a limit is used. Colour follows how close the limit is. */
export function Meter({
  label,
  value,
  max,
  text,
  watch = true,
}: {
  label: string;
  value: number;
  max: number;
  text: ReactNode;
  watch?: boolean;
}) {
  const { count } = useNumber();
  const used = max > 0 ? Math.min(value / max, 1) : 0;
  const fill =
    watch && used >= 0.9 ? 'bg-chart-bad' : watch && used >= 0.7 ? 'bg-sun' : 'bg-chart-main';
  return (
    <div className="grid gap-1.5 text-sm">
      <div className="flex flex-wrap justify-between gap-x-3">
        <span className="text-ink">{label}</span>
        <span className="text-muted-foreground tabular-nums">{text}</span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.min(value, max)}
        aria-valuetext={`${count(value)} / ${count(max)}`}
        className="h-1 overflow-hidden rounded-full bg-surface-sunken"
      >
        <div className={cn('h-full', fill)} style={{ width: `${used * 100}%` }} />
      </div>
    </div>
  );
}

/** Shape of the last 14 days; the last 7 stand out. */
export function MiniBars({ values }: { values: number[] }) {
  const top = Math.max(1, ...values);
  return (
    <span aria-hidden="true" className="flex h-9 w-24 items-end gap-[3px]">
      {values.map((value, i) => (
        <span
          key={i}
          className={cn(
            'min-h-0.5 flex-1 rounded-t-[1px] bg-chart-main',
            i < values.length - 7 && 'opacity-35',
          )}
          style={{ height: `${(value / top) * 100}%` }}
        />
      ))}
    </span>
  );
}

/** Used share of a daily limit as a ring; the share stands inside it. */
export function LimitRing({ label, value, max }: { label: string; value: number; max: number }) {
  const { count, share } = useNumber();
  const used = max > 0 ? Math.min(value / max, 1) : 0;
  const tone = used >= 0.9 ? 'stroke-chart-bad' : used >= 0.7 ? 'stroke-sun' : 'stroke-chart-main';
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      aria-valuetext={`${count(value)} / ${count(max)}`}
      className="relative size-30"
    >
      <svg viewBox="0 0 120 120" fill="none" className="size-full -rotate-90" aria-hidden="true">
        <circle cx={60} cy={60} r={51} strokeWidth={9} className="stroke-surface-sunken" />
        <circle
          cx={60}
          cy={60}
          r={51}
          strokeWidth={9}
          pathLength={100}
          strokeDasharray={`${used * 100} 100`}
          className={tone}
        />
      </svg>
      <span
        className={cn(
          'absolute inset-0 grid place-items-center font-display text-xl font-bold',
          used >= 0.9 ? 'text-danger' : 'text-ink',
        )}
      >
        {share(used)}
      </span>
    </div>
  );
}
