import { createRouter, createRootRoute, createRoute, redirect } from "@tanstack/react-router";
import { invoke } from "@tauri-apps/api/core";
import { AppLayout } from "@/shared/components/AppLayout";
import { SetupPage } from "@/features/auth/pages/SetupPage";
import { ProfileSelectPage } from "@/features/profiles/pages/ProfileSelectPage";
import { PinPage } from "@/features/profiles/pages/PinPage";
import { HomePage } from "@/features/home/pages/HomePage";
import { AdminLayout } from "@/features/admin/pages/AdminLayout";
import { SourcesPage } from "@/features/admin/pages/SourcesPage";
import { ProfilesManagePage } from "@/features/admin/pages/ProfilesManagePage";
import { SettingsPage } from "@/features/admin/pages/SettingsPage";
import { AdminDashboard } from "@/features/admin/pages/AdminDashboard";
import { LivePage } from "@/features/live/pages/LivePage";
import { LivePlayerPage } from "@/features/player/pages/LivePlayerPage";
import { MoviesPage } from "@/features/movies/pages/MoviesPage";
import { MovieDetailPage } from "@/features/movies/pages/MovieDetailPage";
import { MoviePlayerPage } from "@/features/player/pages/MoviePlayerPage";
import { SeriesPage } from "@/features/series/pages/SeriesPage";
import { SeriesDetailPage } from "@/features/series/pages/SeriesDetailPage";
import { EpisodePlayerPage } from "@/features/player/pages/EpisodePlayerPage";

// Root route
const rootRoute = createRootRoute();

// Setup route (first launch)
const setupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/setup",
  component: SetupPage,
});

// Profile selection route
const profilesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/profiles",
  component: ProfileSelectPage,
});

// Pin page route
const pinRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/profiles/$profileId/pin",
  component: PinPage,
});

// App layout (with sidebar) — parent for authenticated routes
const appLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "app",
  component: AppLayout,
});

// Home route
const homeRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/home",
  component: HomePage,
});

// Live TV routes
const liveRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/live",
  component: LivePage,
});

const livePlayerRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/live/$streamId",
  component: LivePlayerPage,
});

// Movies routes
const moviesRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/movies",
  component: MoviesPage,
});

const movieDetailRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/movies/$vodId",
  component: MovieDetailPage,
});

const moviePlayerRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/movies/$vodId/play",
  component: MoviePlayerPage,
});

// Series routes
const seriesRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/series",
  component: SeriesPage,
});

const seriesDetailRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/series/$seriesId",
  component: SeriesDetailPage,
});

const episodePlayerRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/series/$seriesId/$episodeId",
  component: EpisodePlayerPage,
});

// Admin layout route
const adminRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/admin",
  component: AdminLayout,
});

const adminIndexRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/",
  component: AdminDashboard,
});

const adminSourcesRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/sources",
  component: SourcesPage,
});

const adminProfilesRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/profiles",
  component: ProfilesManagePage,
});

const adminSettingsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/settings",
  component: SettingsPage,
});

// Index route — redirects based on app state
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: async () => {
    try {
      const isFirst = await invoke<boolean>("is_first_launch");
      if (isFirst) {
        throw redirect({ to: "/setup" });
      }
    } catch (e) {
      if (e instanceof Error) {
        throw redirect({ to: "/setup" });
      }
      throw e;
    }
    throw redirect({ to: "/profiles" });
  },
});

// Build route tree
const routeTree = rootRoute.addChildren([
  indexRoute,
  setupRoute,
  profilesRoute,
  pinRoute,
  appLayoutRoute.addChildren([
    homeRoute,
    liveRoute,
    livePlayerRoute,
    moviesRoute,
    movieDetailRoute,
    moviePlayerRoute,
    seriesRoute,
    seriesDetailRoute,
    episodePlayerRoute,
    adminRoute.addChildren([
      adminIndexRoute,
      adminSourcesRoute,
      adminProfilesRoute,
      adminSettingsRoute,
    ]),
  ]),
]);

// Create router
export const router = createRouter({ routeTree });

// Type declaration for TanStack Router
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
