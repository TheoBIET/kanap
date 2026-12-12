import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { invoke } from '@tauri-apps/api/core';
import { AlertTriangle, ChevronLeft, Wifi, Users, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { profilesQueryOptions } from '@/shared/api/profiles';
import { usePrimaryFocus } from '@/shared/hooks/useScreenFocus';
import type { Source } from '@/shared/types/profile';

export function AdminDashboard() {
  const { t, i18n } = useTranslation();
  // ["profile", …] is refreshed by invalidateSources after any source change.
  const sourcesQuery = useQuery({
    queryKey: ['profile', 'admin', 'sources'],
    queryFn: () => invoke<Source[]>('get_sources'),
    staleTime: 0,
  });
  const profilesQuery = useQuery({ ...profilesQueryOptions(), staleTime: 0 });
  usePrimaryFocus(true);

  const profiles = profilesQuery.data ?? [];
  const adminCount = profiles.filter((p) => p.is_admin).length;
  const failed = sourcesQuery.isError || profilesQuery.isError;
  const pending = (query: { isPending: boolean; isError: boolean }, text: string) => {
    if (query.isPending) return '…';
    if (query.isError) return '—';
    return text;
  };

  const cards = [
    {
      to: '/admin/sources',
      icon: Wifi,
      iconBg: 'bg-accent/15',
      iconColor: 'text-accent',
      title: t('admin.sources'),
      description: t('admin.dashboard_sources_desc'),
      stats: pending(sourcesQuery, t('admin.dashboard_sources_count', { count: sourcesQuery.data?.length ?? 0 })),
    },
    {
      to: '/admin/profiles',
      icon: Users,
      iconBg: 'bg-indigo-500/15',
      iconColor: 'text-indigo-400',
      title: t('admin.profiles'),
      description: t('admin.dashboard_profiles_desc'),
      stats: pending(
        profilesQuery,
        t('admin.dashboard_profiles_count', {
          admin: adminCount,
          members: profiles.length - adminCount,
        }),
      ),
    },
    {
      to: '/admin/settings',
      icon: Settings,
      iconBg: 'bg-amber-500/15',
      iconColor: 'text-amber-400',
      title: t('nav.settings'),
      description: t('admin.dashboard_settings_desc'),
      stats: i18n.language.toUpperCase(),
    },
  ] as const;

  return (
    <div className="mx-auto max-w-[72rem] px-6 pt-4 pb-12">
      {/* Header */}
      <div className="mb-8 flex items-center gap-4">
        <Link
          to="/home"
          aria-label={t('admin.back_to_app')}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-text-muted transition-colors hover:bg-surface-hover hover:text-text-primary"
        >
          <ChevronLeft size={18} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('admin.title')}</h1>
          <p className="text-sm text-text-muted">{t('admin.dashboard_subtitle')}</p>
        </div>
      </div>

      {failed && (
        <div
          role="alert"
          className="mb-6 flex items-center gap-3 rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
        >
          <AlertTriangle size={16} className="shrink-0" />
          <span className="flex-1">{t('admin.dashboard_load_error')}</span>
          <button
            type="button"
            onClick={() => {
              void sourcesQuery.refetch();
              void profilesQuery.refetch();
            }}
            className="cursor-pointer rounded-md px-2 py-1 font-medium underline-offset-2 hover:underline"
          >
            {t('common.retry')}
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
            className="group hover:border-border-hover rounded-2xl border border-border bg-bg-secondary p-6 transition-all duration-200"
          >
            <div className={`h-12 w-12 rounded-xl ${card.iconBg} mb-4 flex items-center justify-center`}>
              <card.icon size={24} className={card.iconColor} />
            </div>
            <h3 className="mb-1 text-lg font-semibold text-text-primary">{card.title}</h3>
            <p className="mb-4 text-sm text-text-muted">{card.description}</p>
            <p className="text-xs text-text-muted">{card.stats}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
