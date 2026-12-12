import i18n from "@/i18n";

/**
 * Strings of the player shell, registered with the app's i18n instance.
 * Kept next to the player so the feature owns its copy.
 */
const resources = {
  fr: {
    player: {
      back: "Retour",
      loading: "Chargement…",
      loading_movie: "Préparation du film…",
      loading_episode: "Préparation de l'épisode…",
      loading_channel: "Connexion à la chaîne…",
      live: "Direct",
      play: "Lecture",
      pause: "Pause",
      rewind: "Reculer de 10 secondes",
      forward: "Avancer de 10 secondes",
      mute: "Couper le son",
      unmute: "Rétablir le son",
      volume: "Volume",
      fullscreen: "Plein écran",
      exit_fullscreen: "Quitter le plein écran",
      seek_bar: "Barre de progression",
      next_episode: "Épisode suivant",
      next_episode_in: "Épisode suivant dans {{seconds}} s",
      play_now: "Lire maintenant",
      cancel: "Annuler",
      previous_channel: "Chaîne précédente",
      next_channel: "Chaîne suivante",
      retry: "Réessayer",
      error_title: "Lecture impossible",
      error_generic: "La vidéo n'a pas pu être lue.",
      error_not_found: "Ce contenu n'existe plus chez votre fournisseur.",
      error_stream_unavailable:
        "Le fournisseur ne répond pas pour ce contenu. Il est peut-être hors ligne ou votre nombre de connexions simultanées est atteint.",
      error_stream_timeout: "Le flux met trop de temps à démarrer.",
      error_network: "Connexion au flux perdue.",
      error_decode: "Ce format vidéo n'est pas pris en charge par cet appareil.",
      error_no_source: "Aucune source n'est associée à ce profil.",
      error_ffmpeg_missing:
        "ffmpeg est nécessaire pour lire ce format (MKV, AVI…). Installez-le puis réessayez.",
      watched_end: "Vous avez terminé ce titre",
    },
  },
  en: {
    player: {
      back: "Back",
      loading: "Loading…",
      loading_movie: "Preparing the movie…",
      loading_episode: "Preparing the episode…",
      loading_channel: "Tuning in…",
      live: "Live",
      play: "Play",
      pause: "Pause",
      rewind: "Back 10 seconds",
      forward: "Forward 10 seconds",
      mute: "Mute",
      unmute: "Unmute",
      volume: "Volume",
      fullscreen: "Full screen",
      exit_fullscreen: "Exit full screen",
      seek_bar: "Seek bar",
      next_episode: "Next episode",
      next_episode_in: "Next episode in {{seconds}}s",
      play_now: "Play now",
      cancel: "Cancel",
      previous_channel: "Previous channel",
      next_channel: "Next channel",
      retry: "Try again",
      error_title: "Can't play this",
      error_generic: "The video could not be played.",
      error_not_found: "This title is no longer available from your provider.",
      error_stream_unavailable:
        "Your provider is not answering for this title. It may be offline, or your simultaneous connection limit is reached.",
      error_stream_timeout: "The stream is taking too long to start.",
      error_network: "Lost connection to the stream.",
      error_decode: "This video format is not supported on this device.",
      error_no_source: "No source is assigned to this profile.",
      error_ffmpeg_missing:
        "ffmpeg is required to play this format (MKV, AVI…). Install it and try again.",
      watched_end: "You finished this title",
    },
  },
};

for (const [language, bundle] of Object.entries(resources)) {
  i18n.addResourceBundle(language, "translation", bundle, true, false);
}

/** Maps a backend or media error to a translation key. */
export function playerErrorKey(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (message.includes("STREAM_UNAVAILABLE")) return "player.error_stream_unavailable";
  if (message.includes("STREAM_TIMEOUT")) return "player.error_stream_timeout";
  if (message.includes("FFMPEG_MISSING")) return "player.error_ffmpeg_missing";
  if (message.includes("No active source")) return "player.error_no_source";
  if (message.includes("NOT_FOUND")) return "player.error_not_found";
  if (message.includes("NETWORK")) return "player.error_network";
  if (message.includes("DECODE")) return "player.error_decode";
  return "player.error_generic";
}
