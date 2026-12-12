import { useQueryClient } from '@tanstack/react-query';
import { Link, Outlet, useLocation, useNavigate } from '@tanstack/react-router';
import { Home, Tv, Film, Clapperboard, Shield, Search, Users } from 'lucide-react';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { leaveProfile } from '../api/profiles';
import { useAccentColor } from '../hooks/useAccentColor';
import { useProfileStore } from '../stores/profileStore';
import { UpdateButton } from '../updates/UpdateButton';
import { cn } from '../utils/cn';
import { DiceBearAvatar } from './DiceBearAvatar';
import { Logo } from './Logo';

type HeaderSearchConfig = {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
};

const HeaderSearchContext = createContext<((config: HeaderSearchConfig | null) => void) | null>(null);

function NavItem({
  to,
  navKey,
  icon: Icon,
  label,
}: {
  to: string;
  navKey: string;
  icon: React.ComponentType<{ size: number }>;
  label: string;
}) {
  return (
    <Link
      to={to}
      data-nav-key={navKey}
      className={cn(
        'relative z-10 inline-flex h-8 items-center gap-2 rounded-full px-3 text-sm transition-colors duration-200',
        '[&:not(.active)]:text-text-muted [&:not(.active)]:hover:text-text-primary',
        '[&.active]:font-medium [&.active]:text-text-primary',
      )}
    >
      <Icon size={16} />
      <span className="grid">
        <span aria-hidden="true" className="invisible col-start-1 row-start-1 font-medium">
          {label}
        </span>
        <span className="col-start-1 row-start-1">{label}</span>
      </span>
    </Link>
  );
}

const PLAYER_ROUTE_PATTERNS = [/^\/live\/[^/]+$/, /^\/movies\/[^/]+\/play$/, /^\/series\/[^/]+\/[^/]+$/];

const HIDE_TOP_NAV_PATTERNS = [/^\/admin(?:\/|$)/, ...PLAYER_ROUTE_PATTERNS];
const PRIMARY_NAV_ITEMS = [
  { key: 'home', to: '/home', icon: Home },
  { key: 'live', to: '/live', icon: Tv },
  { key: 'movies', to: '/movies', icon: Film },
  { key: 'series', to: '/series', icon: Clapperboard },
] as const;

export function useHeaderSearch(config: HeaderSearchConfig | null) {
  const setHeaderSearch = useContext(HeaderSearchContext);

  useEffect(() => {
    if (!setHeaderSearch) return;

    setHeaderSearch(config);
  }, [config, setHeaderSearch]);

  useEffect(() => {
    if (!setHeaderSearch) return;

    return () => setHeaderSearch(null);
  }, [setHeaderSearch]);
}

export function AppLayout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const activeProfile = useProfileStore((s) => s.activeProfile);
  useAccentColor();
  const lastScrollRef = useRef({ path: '', top: 0 });
  const navRef = useRef<HTMLElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  // Both are tied to the screen they were set on: a new screen starts clean.
  const [navHiddenOn, setNavHiddenOn] = useState<string | null>(null);
  const [profileMenuOn, setProfileMenuOn] = useState<string | null>(null);
  const isNavHidden = navHiddenOn === location.pathname;
  const isProfileMenuOpen = profileMenuOn === location.pathname;
  const setIsProfileMenuOpen = (open: boolean) => setProfileMenuOn(open ? location.pathname : null);
  const [headerSearch, setHeaderSearch] = useState<HeaderSearchConfig | null>(null);
  const [activePillStyle, setActivePillStyle] = useState<{
    width: number;
    x: number;
    opacity: number;
  }>({
    width: 0,
    x: 0,
    opacity: 0,
  });

  const hideTopNav = HIDE_TOP_NAV_PATTERNS.some((pattern) => pattern.test(location.pathname));
  const activeNavKey = useMemo(() => {
    if (location.pathname.startsWith('/series')) return 'series';
    if (location.pathname.startsWith('/movies')) return 'movies';
    if (location.pathname.startsWith('/live')) return 'live';
    return 'home';
  }, [location.pathname]);

  useEffect(() => {
    if (!isProfileMenuOpen) return;
    const menu = profileMenuRef.current;
    menu?.querySelector<HTMLElement>("[role='menuitem']")?.focus({ preventScroll: true });

    const close = () => {
      setProfileMenuOn(null);
      menu?.querySelector<HTMLElement>('[aria-haspopup]')?.focus({ preventScroll: true });
    };
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (menu?.contains(target)) return;
      setProfileMenuOn(null);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isProfileMenuOpen]);

  useEffect(() => {
    if (hideTopNav) return;

    const updateActivePill = () => {
      const navElement = navRef.current;
      if (!navElement) return;

      const activeItem = navElement.querySelector<HTMLElement>(`[data-nav-key="${activeNavKey}"]`);

      if (!activeItem) {
        setActivePillStyle((current) => ({ ...current, opacity: 0 }));
        return;
      }

      setActivePillStyle({
        width: activeItem.offsetWidth,
        x: activeItem.offsetLeft,
        opacity: 1,
      });
    };

    updateActivePill();

    const resizeObserver = new ResizeObserver(updateActivePill);
    if (navRef.current) {
      resizeObserver.observe(navRef.current);
    }

    window.addEventListener('resize', updateActivePill);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateActivePill);
    };
  }, [activeNavKey, hideTopNav]);

  const handleSwitchProfile = () => {
    setIsProfileMenuOpen(false);
    leaveProfile(queryClient);
    void navigate({ to: '/profiles' });
  };

  const handleGoToAdmin = () => {
    setIsProfileMenuOpen(false);
    void navigate({ to: '/admin' });
  };

  const handleScrollCapture = (event: React.UIEvent<HTMLElement>) => {
    const target = event.target;
    // Only the screen's vertical scroller drives the header, not carousels.
    if (!(target instanceof HTMLElement) || !target.hasAttribute('data-scroll-container')) return;

    const path = location.pathname;
    const currentScrollTop = target.scrollTop;
    const last = lastScrollRef.current;
    const lastScrollTop = last.path === path ? last.top : 0;
    const delta = currentScrollTop - lastScrollTop;

    lastScrollRef.current = { path, top: currentScrollTop };

    if (currentScrollTop <= 12) {
      setNavHiddenOn(null);
      return;
    }

    if (Math.abs(delta) < 8) return;

    if (delta > 0 && currentScrollTop > 96) {
      setNavHiddenOn(path);
      return;
    }

    if (delta < 0) {
      setNavHiddenOn(null);
    }
  };

  return (
    <HeaderSearchContext.Provider value={setHeaderSearch}>
      <div className="flex h-screen flex-col bg-bg-primary">
        {!hideTopNav && (
          <div className="pointer-events-none fixed inset-x-0 top-0 z-40 pt-4">
            {/* The header is the window's drag region (macOS overlay title bar):
                it never covers the content below it. */}
            <header
              data-tauri-drag-region
              className={cn(
                'pointer-events-auto mx-auto flex h-14 w-full max-w-[160rem] items-center gap-4 px-page transition-all duration-300 ease-out',
                'pl-[max(5rem,var(--page-gutter))]',
                isNavHidden
                  ? '-translate-y-5 opacity-0 focus-within:translate-y-0 focus-within:opacity-100'
                  : 'translate-y-0 opacity-100',
              )}
            >
              <Link
                to="/home"
                className="mr-2 flex shrink-0 items-center gap-2 rounded-full px-2 py-1 text-text-primary transition-opacity hover:opacity-90"
              >
                <Logo className="size-7" />
                <span className="text-sm font-semibold tracking-[0.18em] uppercase">Kanap</span>
              </Link>

              <nav
                ref={navRef}
                aria-label={t('nav.main')}
                className="relative flex min-w-0 items-center gap-1 rounded-full border border-white/[0.05] bg-white/[0.025] p-1"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-1 left-1 rounded-full border border-white/[0.08] bg-white/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_10px_24px_rgba(0,0,0,0.2)] transition-[transform,width,opacity] delay-75 duration-300 ease-out"
                  style={{
                    width: activePillStyle.width,
                    opacity: activePillStyle.opacity,
                    transform: `translateX(${activePillStyle.x}px)`,
                  }}
                />
                {PRIMARY_NAV_ITEMS.map((item) => (
                  <NavItem
                    key={item.key}
                    to={item.to}
                    navKey={item.key}
                    icon={item.icon}
                    label={t(`nav.${item.key}`)}
                  />
                ))}
              </nav>

              <div className="ml-auto flex items-center gap-3">
                {headerSearch && (
                  <div className="relative w-[clamp(14rem,24vw,26rem)]">
                    <Search
                      size={16}
                      className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-text-muted"
                    />
                    <input
                      type="search"
                      aria-label={headerSearch.placeholder}
                      placeholder={headerSearch.placeholder}
                      value={headerSearch.value}
                      onChange={(event) => headerSearch.onChange(event.target.value)}
                      className="h-10 w-full rounded-full border border-white/[0.08] bg-black/30 pr-4 pl-10 text-sm text-text-primary transition-colors outline-none placeholder:text-text-muted focus:border-white/70 focus:bg-black/45"
                    />
                  </div>
                )}

                <UpdateButton />

                {activeProfile && (
                  <div ref={profileMenuRef} className="relative">
                    <button
                      type="button"
                      aria-haspopup="menu"
                      aria-expanded={isProfileMenuOpen}
                      aria-label={t('nav.profile_menu', { name: activeProfile.name })}
                      onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                      className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/[0.08] bg-black/25 text-text-primary transition-colors hover:bg-black/40"
                    >
                      <DiceBearAvatar
                        style={activeProfile.avatar_style}
                        seed={activeProfile.avatar_seed}
                        size={32}
                        className="h-8 w-8"
                      />
                    </button>

                    {isProfileMenuOpen && (
                      <div
                        role="menu"
                        data-nav-scope
                        className="animate-page-in absolute top-12 right-0 w-60 rounded-2xl border border-white/[0.08] bg-bg-secondary/95 p-2 shadow-[0_20px_50px_rgba(0,0,0,0.45)] backdrop-blur-xl"
                      >
                        <div className="flex items-center gap-3 border-b border-white/[0.06] px-3 pt-1 pb-3">
                          <DiceBearAvatar
                            style={activeProfile.avatar_style}
                            seed={activeProfile.avatar_seed}
                            size={36}
                            className="h-9 w-9"
                          />
                          <p className="truncate text-sm font-medium text-text-primary">{activeProfile.name}</p>
                        </div>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleSwitchProfile}
                          className="mt-1 flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-text-secondary transition-colors hover:bg-white/[0.06] hover:text-text-primary"
                        >
                          <Users size={15} className="text-text-muted" />
                          <span>{t('nav.logout')}</span>
                        </button>
                        {activeProfile.is_admin && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleGoToAdmin}
                            className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-text-secondary transition-colors hover:bg-white/[0.06] hover:text-text-primary"
                          >
                            <Shield size={15} className="text-text-muted" />
                            <span>{t('nav.admin')}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </header>
          </div>
        )}

        <main className="min-h-0 flex-1 overflow-hidden" onScrollCapture={handleScrollCapture}>
          <Outlet />
        </main>
      </div>
    </HeaderSearchContext.Provider>
  );
}
