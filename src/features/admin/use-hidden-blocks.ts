import { useState } from 'react';

export const BLOCKS = ['services', 'work', 'providers', 'growth', 'activity'] as const;
export type Block = (typeof BLOCKS)[number];
const KEY = 'wolfari.admin.overview.hidden';

function saved(): Block[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(value) ? BLOCKS.filter((block) => value.includes(block)) : [];
  } catch {
    return [];
  }
}

export function useHiddenBlocks() {
  const [hidden, setHidden] = useState(saved);
  return [
    hidden,
    (next: Block[]) => {
      setHidden(next);
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // Not persisted; still applied to this tab.
      }
    },
  ] as const;
}
