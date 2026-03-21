import { useState, useEffect } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { invoke } from "@tauri-apps/api/core";
import { ChevronLeft, Wifi, Users, Settings } from "lucide-react";
import { ROUTES } from "../../../shared/constants/routes";
import type { Source, Profile } from "../../../shared/types/profile";

interface DashboardStats {
  sourceCount: number;
  profileCount: number;
  adminCount: number;
  locale: string;
}

export function AdminDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats>({
    sourceCount: 0,
    profileCount: 0,
    adminCount: 0,
    locale: "fr",
  });

  useEffect(() => {
    Promise.all([
      invoke<Source[]>("get_sources"),
      invoke<Profile[]>("get_profiles"),
      invoke<Record<string, string>>("get_app_settings"),
    ]).then(([sources, profiles, settings]) => {
      setStats({
        sourceCount: sources.length,
        profileCount: profiles.length,
        adminCount: profiles.filter((p) => p.is_admin).length,
        locale: settings.locale || "fr",
      });
    });
  }, []);

  const cards = [
    {
      to: ROUTES.ADMIN_SOURCES,
      icon: Wifi,
      iconBg: "bg-accent/15",
      iconColor: "text-accent",
      title: t("admin.sources"),
      description: t("admin.dashboard_sources_desc"),
      stats: t("admin.dashboard_sources_count", { count: stats.sourceCount }),
    },
    {
      to: ROUTES.ADMIN_PROFILES,
      icon: Users,
      iconBg: "bg-indigo-500/15",
      iconColor: "text-indigo-400",
      title: t("admin.profiles"),
      description: t("admin.dashboard_profiles_desc"),
      stats: t("admin.dashboard_profiles_count", {
        admin: stats.adminCount,
        members: stats.profileCount - stats.adminCount,
      }),
    },
    {
      to: ROUTES.ADMIN_SETTINGS,
      icon: Settings,
      iconBg: "bg-amber-500/15",
      iconColor: "text-amber-400",
      title: t("nav.settings"),
      description: t("admin.dashboard_settings_desc"),
      stats: stats.locale.toUpperCase(),
    },
  ];

  return (
    <div className="p-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <button
          onClick={() => navigate({ to: ROUTES.HOME })}
          className="flex items-center justify-center w-9 h-9 rounded-lg border border-border text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors"
        >
          <ChevronLeft size={18} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            {t("admin.title")}
          </h1>
          <p className="text-sm text-text-muted">
            {t("admin.dashboard_subtitle")}
          </p>
        </div>
      </div>

      {/* Cards grid */}
      <div className="grid grid-cols-3 gap-5">
        {cards.map((card) => (
          <Link
            key={card.to}
            to={card.to}
            className="group bg-bg-secondary rounded-2xl p-6 border border-border hover:border-border-hover transition-all duration-200"
          >
            <div
              className={`w-12 h-12 rounded-xl ${card.iconBg} flex items-center justify-center mb-4`}
            >
              <card.icon size={24} className={card.iconColor} />
            </div>
            <h3 className="text-lg font-semibold text-text-primary mb-1">
              {card.title}
            </h3>
            <p className="text-sm text-text-muted mb-4">{card.description}</p>
            <p className="text-xs text-text-muted">{card.stats}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
