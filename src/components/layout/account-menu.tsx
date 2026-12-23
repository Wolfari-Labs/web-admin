import { useTranslation } from 'react-i18next';
import { LogOut, Sun } from 'lucide-react';
import { Moon } from '@/components/brand/icons';
import { Avatar } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useSession } from '@/features/auth/session';
import { LANGUAGES, setLanguage, type Language } from '@/i18n';
import { setTheme, useTheme } from './preferences';

/** The signed-in operator's menu: who they are, language, light or dark, and sign out. */
export function AccountMenu() {
  const { t, i18n } = useTranslation();
  const { profile, logout } = useSession();
  const theme = useTheme();
  const name = profile?.full_name ?? '';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-full"
        aria-label={t('auth.account')}
      >
        <span aria-hidden="true">
          <Avatar name={name} />
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-60">
        <DropdownMenuLabel>
          <span className="block truncate text-sm font-semibold text-foreground">{name}</span>
          <span className="block truncate font-normal">{profile?.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{t('language.label')}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={i18n.language}
          onValueChange={(value) => setLanguage(value as Language)}
        >
          {LANGUAGES.map((language) => (
            <DropdownMenuRadioItem key={language} value={language}>
              {t(`language.${language}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuItem
          onSelect={(event) => {
            event.preventDefault();
            setTheme(theme === 'dark' ? 'light' : 'dark');
          }}
        >
          {theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          {t(theme === 'dark' ? 'theme.light' : 'theme.dark')}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void logout().catch(() => undefined)}>
          <LogOut aria-hidden="true" />
          {t('auth.logout')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
