import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { invoke } from "@tauri-apps/api/core";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ChevronLeft, Wifi, Users, Settings } from "lucide-react";
import { profilesQueryOptions } from "@/shared/api/profiles";
import { usePrimaryFocus } from "@/shared/hooks/useScreenFocus";
import type { Source } from "@/shared/types/profile";

export function AdminDashboard() {
  const { t, i18n } = useTranslation();
  // ["profile", …] is refreshed by invalidateSources after any source change.
  const sourcesQuery = useQuery({
    queryKey: ["profile", "admin", "sources"],
    queryFn: () => invoke<Source[]>("get_sources"),
    staleTime: 0,
  });
  const profilesQuery = useQuery({ ...profilesQueryOptions(), staleTime: 0 });
  usePrimaryFocus(true);

  const profiles = profilesQuery.data ?? [];
  const adminCount = profiles.filter((p) => p.is_admin).length;
  const failed = sourcesQuery.isError || profilesQuery.isError;
  const pending = (query: { isPending: boolean; isError: boolean }, text: string) =>
    query.isPending ? "…" : query.isError ? "—" : text;

  const cards = [
    {
      to: "/admin/sources",
      icon: Wifi,
      iconBg: "bg-accent/15",
      iconColor: "text-accent",
      title: t("admin.sources"),
      description: t("admin.dashboard_sources_desc"),
      stats: pending(
        sourcesQuery,
        t("admin.dashboard_sources_count", { count: sourcesQuery.data?.length ?? 0 }),
      ),
    },
    {
      to: "/admin/profiles",
      icon: Users,
      iconBg: "bg-indigo-500/15",
      iconColor: "text-indigo-400",
      title: t("admin.profiles"),
      description: t("admin.dashboard_profiles_desc"),
      stats: pending(
        profilesQuery,
        t("admin.dashboard_profiles_count", {
          admin: adminCount,
          members: profiles.length - adminCount,
        }),
      ),
    },
    {
      to: "/admin/settings",
      icon: Settings,
      iconBg: "bg-amber-500/15",
      iconColor: "text-amber-400",
      title: t("nav.settings"),
      description: t("admin.dashboard_settings_desc"),
      stats: i18n.language.toUpperCase(),
    },
  ] as const;

  return (
    <div className="mx-auto max-w-[72rem] px-6 pb-12 pt-4">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link
          to="/home"
          aria-label={t("admin.back_to_app")}
          className="flex items-center justify-center w-9 h-9 rounded-lg border border-border text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors"
        >
          <ChevronLeft size={18} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t("admin.title")}</h1>
          <p className="text-sm text-text-muted">{t("admin.dashboard_subtitle")}</p>
        </div>
      </div>

      {failed && (
        <div
          role="alert"
          className="mb-6 flex items-center gap-3 rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
        >
          <AlertTriangle size={16} className="shrink-0" />
          <span className="flex-1">{t("admin.dashboard_load_error")}</span>
          <button
            type="button"
            onClick={() => {
              void sourcesQuery.refetch();
              void profilesQuery.refetch();
            }}
            className="rounded-md px-2 py-1 font-medium underline-offset-2 hover:underline cursor-pointer"
          >
            {t("common.retry")}
          </button>
        </div>
      )}

      {/* Cards grid */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(16rem,1fr))] gap-5">
        {cards.map((card, index) => (
          <Link
            key={card.to}
            to={card.to}
            data-autofocus={index === 0 || undefined}
            className="group bg-bg-secondary rounded-2xl p-6 border border-border hover:border-border-hover transition-all duration-200"
          >
            <div
              className={`w-12 h-12 rounded-xl ${card.iconBg} flex items-center justify-center mb-4`}
            >
              <card.icon size={24} className={card.iconColor} />
            </div>
            <h3 className="text-lg font-semibold text-text-primary mb-1">{card.title}</h3>
            <p className="text-sm text-text-muted mb-4">{card.description}</p>
            <p className="text-xs text-text-muted">{card.stats}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
