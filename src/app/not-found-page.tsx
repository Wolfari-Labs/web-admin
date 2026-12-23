import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="grid justify-items-start gap-3 py-12">
      <h1 className="font-display text-2xl font-bold text-ink">{t('errors.pageNotFoundTitle')}</h1>
      <p className="text-muted-foreground">{t('errors.pageNotFoundBody')}</p>
      <Button asChild className="mt-2">
        <Link to="/">{t('errors.home')}</Link>
      </Button>
    </div>
  );
}
