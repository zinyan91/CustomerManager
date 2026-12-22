import { useCallback, memo } from 'react';
import { useNavigate } from 'react-router';
import { useTheme } from '../context/ThemeContext';
import { Sun, Moon, Menu, X, Search } from 'lucide-react';
import { HeaderAppSwitcher } from './header/HeaderAppSwitcher';
import { appLabel } from '../lib/appLabels';
import { Logo } from './Logo';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { useConfirm } from '../context/ConfirmContext';
import { HeaderAccountMenu } from './header/HeaderAccountMenu';

interface HeaderProps {
  appName?: string;
  clock?: React.ReactNode;
  notifications?: React.ReactNode;
  onToggleMobileMenu?: () => void;
  onOpenCommandPalette?: () => void;
  isMobileMenuOpen?: boolean;
  showUserScope?: boolean;
}

export const Header = memo<HeaderProps>(({ appName, clock, notifications, onToggleMobileMenu, onOpenCommandPalette, isMobileMenuOpen = false, showUserScope = true }) => {
  const { theme, toggleTheme } = useTheme();
  const { signOut } = useAuth();
  const { t } = useLang();
  const title = appName ? appLabel(appName, t) : t('header.title');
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
          <div className={clock ? "relative hidden sm:inline-flex shrink-0" : "relative inline-flex shrink-0"}>
            <Logo title={appName && title} className="w-8 h-8" />
          </div>
          <h1 className={(clock ? 'sr-only md:not-sr-only ' : '') + "text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-ink truncate hover:text-accent transition-colors"}>
            {title}
          </h1>
          {clock}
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
        <HeaderAppSwitcher current={appName} />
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
