import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { BLOCKS, type Block } from './use-hidden-blocks';

/** Which parts of the overview this browser shows. Hiding a part changes nothing on the server. */
export function CustomizeMenu({
  hidden,
  onChange,
}: {
  hidden: Block[];
  onChange: (hidden: Block[]) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="outline">
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          {t('admin.overview.customize.open')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-64">
        <DropdownMenuLabel>{t('admin.overview.customize.label')}</DropdownMenuLabel>
        {BLOCKS.map((block) => (
          <DropdownMenuCheckboxItem
            key={block}
            checked={!hidden.includes(block)}
            // Stay open, so several parts can be changed at once.
            onSelect={(event) => event.preventDefault()}
            onCheckedChange={(show) =>
              onChange(show ? hidden.filter((id) => id !== block) : [...hidden, block])
            }
          >
            {t(`admin.overview.customize.blocks.${block}`)}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={!hidden.length} onSelect={() => onChange([])}>
          {t('admin.overview.customize.reset')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
