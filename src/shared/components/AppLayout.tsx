import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Home, Tv, Film, Clapperboard, Shield, Search, Users } from "lucide-react";
import { useProfileStore } from "../stores/profileStore";
import { useAccentColor } from "../hooks/useAccentColor";
import { Avatar } from "./Avatar";
import { cn } from "../utils/cn";


type HeaderSearchConfig = {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
};

const HeaderSearchContext = createContext<
  ((config: HeaderSearchConfig | null) => void) | null
>(null);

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
        "relative z-10 inline-flex h-8 items-center gap-2 rounded-full px-3 text-sm transition-colors duration-200",
        "[&:not(.active)]:text-text-muted [&:not(.active)]:hover:text-text-primary",
        "[&.active]:text-text-primary [&.active]:font-medium",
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

const PLAYER_ROUTE_PATTERNS = [
  /^\/live\/[^/]+$/,
  /^\/movies\/[^/]+\/play$/,
  /^\/series\/[^/]+\/[^/]+$/,
];

const HIDE_TOP_NAV_PATTERNS = [/^\/admin(?:\/|$)/, ...PLAYER_ROUTE_PATTERNS];
const PRIMARY_NAV_ITEMS = [
  { key: "home", to: "/home", icon: Home },
  { key: "live", to: "/live", icon: Tv },
  { key: "movies", to: "/movies", icon: Film },
  { key: "series", to: "/series", icon: Clapperboard },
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
  const { activeProfile, clearProfile } = useProfileStore();
  useAccentColor();
  const lastScrollTopRef = useRef(0);
  const navRef = useRef<HTMLElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const [isNavHidden, setIsNavHidden] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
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

  const hideTopNav = HIDE_TOP_NAV_PATTERNS.some((pattern) =>
    pattern.test(location.pathname),
  );
  const activeNavKey = useMemo(() => {
    if (location.pathname.startsWith("/series")) return "series";
    if (location.pathname.startsWith("/movies")) return "movies";
    if (location.pathname.startsWith("/live")) return "live";
    return "home";
  }, [location.pathname]);

  useEffect(() => {
    setIsNavHidden(false);
    lastScrollTopRef.current = 0;
    setIsProfileMenuOpen(false);
    setHeaderSearch(null);
  }, [location.pathname]);

  useEffect(() => {
    if (!isProfileMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;

      if (profileMenuRef.current?.contains(target)) return;
      setIsProfileMenuOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isProfileMenuOpen]);

  useEffect(() => {
    if (hideTopNav) return;

    const updateActivePill = () => {
      const navElement = navRef.current;
      if (!navElement) return;

      const activeItem = navElement.querySelector<HTMLElement>(
        `[data-nav-key="${activeNavKey}"]`,
      );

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

    window.addEventListener("resize", updateActivePill);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateActivePill);
    };
  }, [activeNavKey, hideTopNav]);

  const handleSwitchProfile = () => {
    setIsProfileMenuOpen(false);
    clearProfile();
    navigate({ to: "/profiles" });
  };

  const handleGoToAdmin = () => {
    setIsProfileMenuOpen(false);
    navigate({ to: "/admin/sources" });
  };

  const handleScrollCapture = (event: React.UIEvent<HTMLElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const currentScrollTop = target.scrollTop;
    const lastScrollTop = lastScrollTopRef.current;
    const delta = currentScrollTop - lastScrollTop;

    lastScrollTopRef.current = currentScrollTop;

    if (currentScrollTop <= 12) {
      setIsNavHidden(false);
      return;
    }

    if (Math.abs(delta) < 8) return;

    if (delta > 0 && currentScrollTop > 96) {
      setIsNavHidden(true);
      return;
    }

    if (delta < 0) {
      setIsNavHidden(false);
    }
  };

  return (
    <HeaderSearchContext.Provider value={setHeaderSearch}>
      <div className="flex h-screen flex-col bg-bg-primary">
        {/* Invisible drag region for window dragging */}
        <div
          data-tauri-drag-region
          className="fixed inset-x-0 top-0 z-30 h-12"
        />
        {!hideTopNav && (
          <div className="pointer-events-none fixed inset-x-0 top-0 z-40 px-4 pt-4">
            <header
              data-tauri-drag-region
              className={cn(
                "pointer-events-auto mx-auto flex h-14 max-w-[1200px] items-center gap-4 pl-20 pr-1 transition-all duration-300 ease-out",
                isNavHidden
                  ? "-translate-y-5 opacity-0"
                  : "translate-y-0 opacity-100",
              )}
            >
              <Link
                to="/home"
                className="mr-2 flex shrink-0 items-center gap-2 text-text-primary transition-opacity hover:opacity-90"
              >
                <Tv size={18} className="text-accent" />
                <span className="text-sm font-semibold tracking-[0.18em] uppercase">
                  Xtreamify
                </span>
              </Link>

              <nav
                ref={navRef}
                className="relative flex min-w-0 items-center gap-1 overflow-x-auto scrollbar-hide rounded-full border border-white/[0.05] bg-white/[0.025] p-1"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-1 left-1 rounded-full border border-white/[0.08] bg-white/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_10px_24px_rgba(0,0,0,0.2)] transition-[transform,width,opacity] duration-300 delay-75 ease-out"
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
                  <div className="relative w-80 max-w-[32vw] min-w-56">
                    <Search
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted"
                    />
                    <input
                      type="text"
                      placeholder={headerSearch.placeholder}
                      value={headerSearch.value}
                      onChange={(event) => headerSearch.onChange(event.target.value)}
                      className="h-10 w-full rounded-full border border-white/[0.08] bg-black/30 pl-10 pr-4 text-sm text-text-primary placeholder:text-text-muted outline-none transition-colors focus:border-accent/70 focus:bg-black/45"
                    />
                  </div>
                )}

                {activeProfile && (
                  <div ref={profileMenuRef} className="relative">
                    <button
                      onClick={() => setIsProfileMenuOpen((open) => !open)}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-black/25 text-text-primary transition-colors hover:bg-black/40 cursor-pointer"
                    >
                      <Avatar name={activeProfile.name} size="sm" className="h-8 w-8 text-xs" />
                    </button>

                    {isProfileMenuOpen && (
                      <div className="absolute right-0 top-12 w-56 rounded-2xl border border-white/[0.08] bg-bg-secondary/95 p-2 shadow-[0_20px_50px_rgba(0,0,0,0.45)] backdrop-blur-xl">
                        <div className="border-b border-white/[0.06] px-3 pb-2 pt-1">
                          <p className="text-sm font-medium text-text-primary">
                            {activeProfile.name}
                          </p>
                        </div>
                        <button
                          onClick={handleSwitchProfile}
                          className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-text-secondary transition-colors hover:bg-white/[0.06] hover:text-text-primary cursor-pointer"
                        >
                          <Users size={15} className="text-text-muted" />
                          <span>{t("nav.logout")}</span>
                        </button>
                        {activeProfile.is_admin && (
                          <button
                            onClick={handleGoToAdmin}
                            className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-text-secondary transition-colors hover:bg-white/[0.06] hover:text-text-primary cursor-pointer"
                          >
                            <Shield size={15} className="text-text-muted" />
                            <span>{t("nav.admin")}</span>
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
