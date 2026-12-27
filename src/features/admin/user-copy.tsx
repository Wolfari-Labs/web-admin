import { Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from '@/components/ui/toaster';

export function UserCopy({
  field,
  value,
  compact = false,
}: {
  field: 'email' | 'id';
  value: string;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const label = t(`admin.userCopy.${field}`);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast({
        title: t(field === 'email' ? 'admin.userCopy.emailDone' : 'admin.userCopy.idDone'),
        tone: 'success',
      });
    } catch {
      toast({ title: t('admin.userCopy.failed'), tone: 'error' });
    }
  }
  return (
    <button
      type="button"
      onClick={() => void copy()}
      title={label}
      aria-label={label + ' ' + value}
      className="inline-flex min-h-6 max-w-full cursor-pointer items-center gap-1.5 rounded-sm text-left text-muted-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:underline"
    >
      <span className="min-w-0 wrap-anywhere">{compact ? 'ID' : value}</span>
      <Copy aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
    </button>
  );
}
