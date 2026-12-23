import { useSyncExternalStore, type CSSProperties } from 'react';
import { Toast } from 'radix-ui';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BrandIcon } from '@/components/brand/brand-icon';
import { cn } from '@/lib/utils';

export type ToastTone = 'success' | 'error' | 'warning' | 'info' | 'loading';

export interface ToastMessage {
  id: number;
  title: string;
  description?: string;
  tone?: ToastTone;
  /** A one-tap fix shown in the toast, such as "Undo" or "Retry". */
  action?: { label: string; onClick: () => void };
}

let items: ToastMessage[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

/**
 * Shows a short, auto-dismissed message announced to screen readers. Errors stay 8 seconds,
 * `loading` stays until `dismissToast` is called with the returned id.
 */
export function toast(message: Omit<ToastMessage, 'id'>) {
  const id = nextId++;
  items = [...items, { ...message, id }].slice(-3);
  emit();
  return id;
}
export function dismissToast(id: number) {
  items = items.filter((item) => item.id !== id);
  emit();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const tones: Record<
  ToastTone,
  {
    color: string;
    deep: string;
    soft: string;
    icon: 'success' | 'error' | 'warning' | 'info' | 'sync';
  }
> = {
  success: {
    color: 'var(--success)',
    deep: 'var(--success)',
    soft: 'var(--success-soft)',
    icon: 'success',
  },
  error: {
    color: 'var(--danger)',
    deep: 'var(--danger)',
    soft: 'var(--danger-soft)',
    icon: 'error',
  },
  warning: {
    color: 'var(--sun)',
    deep: 'var(--sun-soft-foreground)',
    soft: 'var(--sun-soft)',
    icon: 'warning',
  },
  info: { color: 'var(--info)', deep: 'var(--info)', soft: 'var(--info-soft)', icon: 'info' },
  loading: { color: 'var(--info)', deep: 'var(--info)', soft: 'var(--info-soft)', icon: 'sync' },
};

function durationOf(message: ToastMessage) {
  if (message.tone === 'loading') return Infinity;
  return message.tone === 'error' ? 8000 : 5000;
}

/** Thin ring around the close button that empties as the toast runs out of time. */
function CountdownRing({ duration }: { duration: number }) {
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true" className="absolute inset-0 size-full -rotate-90">
      <circle cx="18" cy="18" r="15" fill="none" strokeWidth="2.5" className="stroke-border" />
      <circle
        cx="18"
        cy="18"
        r="15"
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        pathLength={100}
        className="toast-ring"
        style={{ stroke: 'var(--toast-tone)', animationDuration: `${duration}ms` }}
      />
    </svg>
  );
}

export function Toaster() {
  const { t } = useTranslation();
  const messages = useSyncExternalStore(subscribe, () => items);
  return (
    <Toast.Provider swipeDirection="right">
      {messages.map((message, index) => {
        const tone = tones[message.tone ?? 'info'];
        const duration = durationOf(message);
        const depth = messages.length - 1 - index;
        const style = {
          '--toast-tone': tone.color,
          '--toast-deep': tone.deep,
          '--toast-depth': depth,
        } as CSSProperties;
        const close = (
          <Toast.Close
            aria-label={t('common.close')}
            className="relative grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            {Number.isFinite(duration) && <CountdownRing duration={duration} />}
            <X className="size-3.5" aria-hidden="true" />
          </Toast.Close>
        );
        const action = message.action && (
          <Toast.Action
            altText={message.action.label}
            onClick={message.action.onClick}
            className="h-8 shrink-0 rounded-[10px] px-3 text-[13px] font-extrabold whitespace-nowrap text-[var(--toast-deep)] transition-colors [background:color-mix(in_srgb,var(--toast-tone)_10%,transparent)] hover:[background:color-mix(in_srgb,var(--toast-tone)_18%,transparent)]"
          >
            {message.action.label}
          </Toast.Action>
        );

        return (
          <Toast.Root
            key={message.id}
            duration={duration}
            type={message.tone === 'error' ? 'foreground' : 'background'}
            onOpenChange={(open) => !open && dismissToast(message.id)}
            style={style}
            className="toast-item relative flex items-center gap-3 rounded-[22px] border border-[color-mix(in_srgb,var(--toast-tone)_25%,var(--border))] p-3 shadow-[0_14px_36px_-12px_rgb(var(--shadow-color)/0.3),0_2px_6px_rgb(var(--shadow-color)/0.05)] [background:linear-gradient(90deg,color-mix(in_srgb,var(--toast-tone)_8%,var(--surface))_0%,var(--surface)_42%)]"
          >
            <span
              className="toast-icon grid size-11 shrink-0 place-items-center rounded-[15px] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--toast-tone)_15%,transparent)]"
              style={{ background: tone.soft }}
            >
              <BrandIcon
                name={tone.icon}
                className={cn(
                  'size-6',
                  message.tone === 'loading' && 'animate-spin [animation-duration:1.6s]',
                )}
              />
            </span>
            <div className="grid min-w-0 flex-1 gap-0.5">
              <Toast.Title className="text-[15px] font-extrabold text-ink">
                {message.title}
              </Toast.Title>
              {message.description && (
                <Toast.Description className="text-[13px] leading-snug text-muted-foreground">
                  {message.description}
                </Toast.Description>
              )}
            </div>
            {depth === 0 && messages.length > 1 && (
              <span className="toast-more absolute -top-2.5 right-12 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-extrabold text-muted-foreground shadow-sm">
                {t('common.moreCount', { count: messages.length - 1 })}
              </span>
            )}
            {action}
            {close}
          </Toast.Root>
        );
      })}
      <Toast.Viewport className="toast-stack fixed inset-x-3 bottom-3 z-[60] mx-auto grid max-w-[30rem] gap-2 outline-none sm:top-5 sm:right-5 sm:bottom-auto sm:left-auto sm:mx-0 sm:w-[30rem]" />
    </Toast.Provider>
  );
}
