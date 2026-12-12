import {
  createRouter,
  createRootRouteWithContext,
  createRoute,
  redirect,
} from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import { queryClient } from "@/shared/api/queryClient";
import { accessRedirect, toError, type AccessRequirement } from "@/shared/api/guards";
import { syncActiveProfile } from "@/shared/api/profiles";
import { useProfileStore } from "@/shared/stores/profileStore";
import { AppLayout } from "@/shared/components/AppLayout";
import { RootLayout } from "@/shared/components/RootLayout";
import { NotFoundScreen, RouteErrorScreen } from "@/shared/components/RouteFallbacks";
import { SetupPage } from "@/features/auth/pages/SetupPage";
import { ProfileSelectPage } from "@/features/profiles/pages/ProfileSelectPage";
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

interface RouterContext {
  queryClient: QueryClient;
}

async function isFirstLaunch() {
  try {
    return await invoke<boolean>("is_first_launch");
  } catch (error) {
    // Tauri rejects with strings: surface a real Error to the error screen.
    throw toError(error);
  }
}

/** Redirects unless the active profile (refreshed from the backend) qualifies. */
async function requireAccess(client: QueryClient, requirement: AccessRequirement) {
  let profile = useProfileStore.getState().activeProfile;
  try {
    profile = await syncActiveProfile(client);
  } catch {
    // Backend unreachable: trust the stored profile rather than locking out.
  }
  const target = accessRedirect(profile, requirement);
  if (target) throw redirect({ to: target });
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
});

// Index route — redirects based on app state
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: async () => {
    if (await isFirstLaunch()) throw redirect({ to: "/setup" });
    throw redirect({ to: "/profiles" });
  },
});

// First launch wizard: only reachable while no admin exists.
const setupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/setup",
  beforeLoad: async () => {
    if (!(await isFirstLaunch())) throw redirect({ to: "/profiles" });
  },
  component: SetupPage,
});

const profilesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/profiles",
  component: ProfileSelectPage,
});

// App layout (top navigation) — every child needs an active profile.
const appLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "app",
  beforeLoad: ({ context }) => requireAccess(context.queryClient, "profile"),
  component: AppLayout,
});

const homeRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/home",
  component: HomePage,
});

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

// Admin screens — the active profile must be an admin.
const adminRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/admin",
  beforeLoad: ({ context }) => requireAccess(context.queryClient, "admin"),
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

const routeTree = rootRoute.addChildren([
  indexRoute,
  setupRoute,
  profilesRoute,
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

export const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultErrorComponent: RouteErrorScreen,
  defaultNotFoundComponent: NotFoundScreen,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
