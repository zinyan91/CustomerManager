import { useCallback, memo } from 'react';
import { useNavigate } from 'react-router';
import { useTheme } from '../context/ThemeContext';
import { useOptionalModules } from '../context/ModulesContext';
import { canOpenOffice } from '../lib/workspaceNavigation';
import { Sun, Moon, Menu, X, Search, ExternalLink, LayoutGrid } from 'lucide-react';
import { Logo } from './Logo';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { LANGS, LANG_SWITCH_ENABLED } from '../lib/i18n';
import { useConfirm } from '../context/ConfirmContext';
import { HeaderAdminMenu } from './header/HeaderAdminMenu';
import { HeaderAccountMenu } from './header/HeaderAccountMenu';

interface HeaderProps {
  appName?: string;
  notifications?: React.ReactNode;
  onToggleMobileMenu?: () => void;
  onOpenCommandPalette?: () => void;
  isMobileMenuOpen?: boolean;
  showUserScope?: boolean;
}

export const Header = memo<HeaderProps>(({ appName, notifications, onToggleMobileMenu, onOpenCommandPalette, isMobileMenuOpen = false, showUserScope = true }) => {
  const { theme, toggleTheme } = useTheme();
  const { signOut } = useAuth();
  const modules = useOptionalModules();
  const showOffice = !appName && modules?.ready && canOpenOffice(modules.allowed, modules.disabledFeatures);
  const { lang, setLang, t } = useLang();
  const confirm = useConfirm();

  let navigate: (path: string) => void = () => {};
  try {
    const nav = useNavigate();
    navigate = nav;
  } catch {
    // Cho phép render ngoài Router trong unit test đơn lẻ
  }

  const handleSignOut = useCallback(async () => {
    const ok = await confirm({
      title: t('header.signOut'),
      message: t('header.signOutConfirm'),
      confirmText: t('header.signOut'),
      tone: 'danger',
    });
    if (ok) {
      signOut();
    }
  }, [confirm, t, signOut]);

  const iconButton =
    'p-2 rounded-xl border border-line/70 bg-surface/70 hover:bg-surface hover:border-accent/50 text-ink-muted hover:text-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent cursor-pointer';

  return (
    <header className="fixed top-0 left-0 right-0 z-40 h-[56px] px-4 md:px-6 flex items-center justify-between gap-3 bg-panel border-b border-line/70 shadow-xs">
      {/* Trái: Nút menu mobile + Thương hiệu */}
      <div className="flex items-center gap-3 min-w-0">
        {onToggleMobileMenu && <button
          type="button"
          onClick={onToggleMobileMenu}
          className={`md:hidden ${iconButton}`}
          aria-label={isMobileMenuOpen ? t('header.closeMenu') : t('header.openMenu')}
        >
          {isMobileMenuOpen ? <X className="w-4 h-4 text-accent" /> : <Menu className="w-4 h-4" />}
        </button>}

        <button
          type="button"
          onClick={() => navigate(appName ? '/' : '/dashboard')}
          className="flex min-w-0 items-center gap-2.5 cursor-pointer text-left focus-visible:outline-none"
          title={appName ? undefined : 'Trang chủ / Tổng quan CRM'}
        >
          <div className="relative inline-flex shrink-0">
            <Logo title={appName} className="w-8 h-8" />
          </div>
          <h1 className="text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-ink truncate hover:text-accent transition-colors">
            {appName ?? t('header.title')}
          </h1>
        </button>
      </div>

      {/* Giữa: Ô tìm kiếm nhanh */}
      {onOpenCommandPalette && (
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="hidden sm:flex min-w-0 flex-1 items-center gap-2.5 max-w-sm lg:max-w-md px-3.5 py-1.5 rounded-xl border border-line/70 bg-surface/70 hover:bg-surface text-ink-muted hover:text-ink hover:border-accent/50 text-xs transition-all cursor-pointer shadow-2xs group"
          title="Mở tìm kiếm nhanh (Ctrl + K)"
        >
          <Search className="w-3.5 h-3.5 text-ink-faint group-hover:text-accent transition-colors" />
          <span className="flex-1 text-left truncate text-ink-faint group-hover:text-ink-muted">
            Tìm kiếm nhanh tính năng, khách hàng...
          </span>
          <kbd className="hidden md:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono rounded-md bg-panel border border-line text-ink-faint shadow-2xs">
            Ctrl K
          </kbd>
        </button>
      )}

      {/* Phải: Quản trị + Ngôn ngữ + Sáng/Tối + Dropdown Tài khoản */}
      <div className="flex items-center gap-2 shrink-0">
        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className={`sm:hidden ${iconButton}`}
            title="Mở tìm kiếm nhanh (Ctrl + K)"
            aria-label="Tìm kiếm nhanh"
          >
            <Search className="w-4 h-4" />
          </button>
        )}

        {notifications}
        <a href="https://apps.felixhome.tech/" aria-label="Ứng dụng" className="p-2 text-ink-muted hover:text-accent">
          <LayoutGrid className="size-4" aria-hidden="true" />
        </a>
        {showOffice && (
          <a
            href="https://office.felixhome.tech/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Mở Office trong tab mới"
            className="inline-flex items-center gap-1.5 rounded-xl border border-accent/30 bg-accent-soft p-2 lg:px-3 text-xs font-semibold text-accent hover:border-accent focus-visible:outline-2 focus-visible:outline-accent"
          >
            <ExternalLink className="size-4" aria-hidden="true" />
            <span className="hidden lg:inline">Office</span>
          </a>
        )}
        {!appName && <HeaderAdminMenu />}

        {LANG_SWITCH_ENABLED && (
          <div
            className="hidden sm:inline-flex rounded-xl border border-line/60 bg-surface/60 p-0.5 overflow-hidden"
            role="group"
            aria-label={t('header.language')}
          >
            {LANGS.map(l => (
              <button
                key={l.key}
                type="button"
                onClick={() => setLang(l.key)}
                aria-pressed={lang === l.key}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold tracking-[0.08em] transition-all duration-150 cursor-pointer ${
                  lang === l.key ? 'bg-accent text-accent-ink shadow-2xs' : 'text-ink-faint hover:text-ink'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          className={iconButton}
          aria-label={t('header.toggleTheme')}
          title={theme === 'dark' ? t('header.lightMode') : t('header.darkMode')}
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-warn" /> : <Moon className="w-4 h-4 text-accent" />}
        </button>

        <HeaderAccountMenu showUserScope={showUserScope} onSignOut={handleSignOut} />
      </div>
    </header>
  );
});

Header.displayName = 'Header';
