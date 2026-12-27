import type { ReactNode } from 'react';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { Select as SelectPrimitive } from 'radix-ui';
import { cn } from '@/lib/utils';

// Radix reserves the empty string for no selection. Filters use it for their “all” option.
const valuePrefix = 'filter:';

export function Select({
  id,
  'aria-label': label,
  className,
  value,
  onValueChange,
  children,
}: {
  id?: string;
  'aria-label'?: string;
  className?: string;
  value: string;
  onValueChange: (value: string) => void;
  children: ReactNode;
}) {
  const scrollClass = 'grid h-6 shrink-0 place-items-center text-muted-foreground';
  return (
    <SelectPrimitive.Root
      value={valuePrefix + value}
      onValueChange={(next) => onValueChange(next.slice(valuePrefix.length))}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={label}
        className={cn(
          'flex min-h-10 w-full min-w-0 items-center justify-between gap-3 rounded-md border border-input bg-surface px-3.5 text-sm text-foreground transition-colors hover:bg-surface-muted focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/25 focus-visible:outline-none data-[state=open]:border-primary',
          className,
        )}
      >
        <span className="min-w-0 truncate text-left">
          <SelectPrimitive.Value />
        </span>
        <SelectPrimitive.Icon asChild>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="z-50 flex max-h-[var(--radix-select-content-available-height)] w-[var(--radix-select-trigger-width)] max-w-[var(--radix-select-content-available-width)] flex-col overflow-hidden rounded-lg border border-border bg-surface p-1.5 text-foreground shadow-pop"
        >
          <SelectPrimitive.ScrollUpButton className={scrollClass}>
            <ChevronUp className="size-4" aria-hidden="true" />
          </SelectPrimitive.ScrollUpButton>
          <SelectPrimitive.Viewport className="min-h-0 w-full">{children}</SelectPrimitive.Viewport>
          <SelectPrimitive.ScrollDownButton className={scrollClass}>
            <ChevronDown className="size-4" aria-hidden="true" />
          </SelectPrimitive.ScrollDownButton>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

export function SelectOption({ value, children }: { value: string; children: ReactNode }) {
  return (
    <SelectPrimitive.Item
      value={valuePrefix + value}
      className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-1.5 text-sm wrap-anywhere outline-none select-none data-[highlighted]:bg-surface-muted data-[state=checked]:font-medium data-[state=checked]:text-primary"
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator>
        <Check aria-hidden="true" className="size-4 shrink-0" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}
