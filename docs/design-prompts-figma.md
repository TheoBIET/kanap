# Xtreamify — Prompts Design Figma

> Application IPTV desktop (Tauri) — Direction artistique : Netflix (dark theme, UX) + Disney+ (animations fluides) + Apple TV+ (pureté typographique, espaces généreux)

---

## Prompt 1 — Design System & Fondations

```
CONTEXTE
Tu es un UI/UX designer senior spécialisé dans les applications de streaming premium.
Tu conçois le design system de "Xtreamify", une application IPTV desktop (1440×900 minimum, jusqu'à 4K).
L'application est un lecteur IPTV personnel avec gestion multi-profils (comme Netflix).

DIRECTION ARTISTIQUE
- Dark theme profond inspiré Netflix (#141414 comme base)
- Pureté et respiration d'Apple TV+ (grands espaces négatifs, typographie soignée)
- Fluidité et polish des animations Disney+
- Sensation premium, jamais cheap ou utilitaire

LIVRABLES ATTENDUS — PAGE FIGMA "DESIGN SYSTEM"

1. PALETTE DE COULEURS
   - Background layers : 4 niveaux de profondeur (base, surface, elevated, overlay)
     - Base : #0D0D0D (plus profond que Netflix pour un rendu cinéma)
     - Surface : #161616 (cartes, sidebar)
     - Elevated : #1E1E1E (modales, dropdowns, popovers)
     - Overlay : #000000/70 avec backdrop-blur 20px
   - Accent primaire : rouge signature #E50914 + variante hover #FF0A16
   - Accent secondaire : blanc pur #FFFFFF réservé aux CTA et titres
   - Texte : 4 niveaux d'opacité sur blanc (100%, 70%, 50%, 30%)
   - Sémantique : success (#46D369), warning (#E5A00D), error (#E50914)
   - Gradients :
     - Hero gradient : linear du bas vers le haut, noir 90% → transparent
     - Side gradient : linear de gauche à droite, noir 80% → transparent
     - Card hover gradient : radial subtil depuis le curseur (glow effect)

2. TYPOGRAPHIE
   - Font principale : Inter (ou SF Pro Display si on vise un look Apple)
   - Échelle typographique :
     - Hero title : 56px / 700 / -0.02em tracking
     - Section title : 28px / 600 / -0.01em
     - Card title : 16px / 600
     - Body : 14px / 400 / 1.5 line-height
     - Caption : 12px / 400 / texte-muted
     - Badge : 11px / 700 / uppercase / 0.05em tracking
   - Pas de serif. Jamais. Tout en sans-serif premium.

3. ESPACEMENTS & GRILLE
   - Grille 12 colonnes avec gouttières 24px
   - Sidebar fixe : 240px (collapsed: 72px)
   - Espacement système : 4px base unit (4, 8, 12, 16, 24, 32, 48, 64, 96)
   - Padding conteneur principal : 48px horizontal, 32px vertical
   - Espace entre sections : 48px minimum

4. RAYONS & OMBRES
   - Border radius : 4px (badges), 8px (boutons, inputs), 12px (cartes), 16px (modales), 24px (grandes cartes hero)
   - Ombres :
     - Elevation 1 : 0 2px 8px rgba(0,0,0,0.3) — cartes
     - Elevation 2 : 0 8px 24px rgba(0,0,0,0.5) — modales
     - Elevation 3 : 0 16px 48px rgba(0,0,0,0.7) — player overlay
   - Bordures : 1px solid rgba(255,255,255,0.06) — séparation subtile

5. COMPOSANTS DE BASE (avec tous les états : default, hover, active, focus, disabled, loading)

   a) Button
      - Primary : fond accent rouge, texte blanc, hover glow subtil
      - Secondary : fond transparent, border rgba(255,255,255,0.15), hover fill léger
      - Ghost : texte seulement, hover underline ou fond subtil
      - Danger : rouge plus sombre, icône warning
      - Icon button : cercle 40px, fond transparent, hover fond blanc/10
      - Tailles : sm (32px), md (40px), lg (48px), xl (56px pour hero CTA)
      - Loading state : spinner intégré remplaçant le texte, même largeur

   b) Input
      - Fond surface avec border subtile
      - Focus : border accent + glow subtil rouge
      - Label flottant animé (monte au focus)
      - Error state : border rouge + message en dessous
      - Password : toggle visibility icon

   c) Toggle / Switch
      - Track 44×24px, thumb 20px
      - Off : track gris sombre, thumb blanc/50
      - On : track accent rouge, thumb blanc
      - Transition smooth 200ms

   d) Card
      - Poster card (2:3) : image + overlay gradient bas + titre
      - Channel card (16:9) : logo centré + nom dessous
      - Episode card (horizontal) : thumbnail 16:9 gauche + infos droite
      - Hover : scale 1.05, elevation augmentée, border glow subtile

   e) Avatar
      - Tailles : 40px (nav), 80px (sélection), 120px (profil actif)
      - Cercle ou rounded-square (12px radius)
      - Border 2px transparent → accent au hover
      - Initiales colorées comme fallback (palette de 8 couleurs saturées sur fond sombre)

   f) Badge
      - Rating : fond jaune/ambre semi-transparent + étoile + note
      - Tag : fond blanc/10, texte blanc/70, rounded-full
      - Status : dot 8px (vert en ligne, rouge erreur, jaune sync)

   g) Modal
      - Fond elevated, border subtile, shadow elevation 2
      - Backdrop blur + overlay noir/70
      - Animation entrée : scale 0.95 → 1.0 + fade (300ms ease-out)
      - Close : X en haut à droite + click overlay + Escape

   h) Navigation
      - Sidebar : icône 20px + label 14px
      - Item actif : fond blanc/8 + texte blanc + accent bar gauche 3px
      - Item hover : fond blanc/5
      - Item disabled : opacité 30%
      - Section separator : ligne 1px blanc/6

   i) Spinner / Skeleton
      - Spinner : cercle 2px stroke, rotation, couleur accent
      - Skeleton : rectangles animés avec shimmer gradient (gauche → droite, loop)
      - Skeleton pour : poster cards, texte, hero banner

   j) Tooltip
      - Fond elevated, texte caption, padding 8px 12px
      - Arrow 6px, apparition 200ms delay, fade 150ms

   k) Progress Bar
      - Track : 4px, fond blanc/10, rounded-full
      - Fill : gradient accent (rouge → rouge clair), rounded-full
      - Seek bar variante : 6px au hover avec thumb 12px

   l) Tabs
      - Texte 14px/600, espacement 32px
      - Actif : texte blanc + underline 2px accent, animation slide
      - Inactif : texte muted, hover texte secondary

STYLE GLOBAL
- Aucun élément ne doit sembler "flat" ou bon marché
- Chaque surface doit avoir une légère profondeur (bordure subtile + ombre)
- Les transitions entre états doivent être fluides (200-300ms ease-out)
- Le rouge accent est utilisé avec parcimonie : CTA, éléments actifs, accents. Jamais en aplat massif.
- Le blanc est réservé aux éléments importants (titres, CTA). Le reste utilise les niveaux d'opacité.
```

---

## Prompt 2 — Onboarding (Setup Wizard + Sélection Profil + PIN)

```
CONTEXTE
Tu conçois les 3 écrans d'onboarding de Xtreamify, une app IPTV desktop premium.
Utilise le design system défini précédemment. Résolution : 1440×900 (desktop).

DIRECTION ARTISTIQUE
- Sensation de première ouverture premium (comme déballer un produit Apple)
- Fond très sombre avec un subtil gradient radial centré (léger halo de lumière)
- Animations d'entrée douces, séquencées (chaque élément apparaît avec un léger délai)
- Minimaliste : un seul focus visuel par étape

---

ÉCRAN 1 — SETUP WIZARD (2 étapes)

Layout : centré verticalement et horizontalement, max-width 480px

Étape 1 — Création du profil administrateur
- Logo "XTREAMIFY" en haut, 24px, tracking élargi, rouge accent
  Sous-titre : "Bienvenue" en hero title (56px, blanc), suivi de "Créons votre profil administrateur" en body (texte-secondary)
- Champs de formulaire (apparition séquencée, 100ms entre chaque) :
  - Nom du profil (input avec label flottant)
  - Code PIN optionnel (4 chiffres, avec toggle "Protéger par PIN")
- Indicateur de progression : 2 dots en bas (dot 1 actif = blanc, dot 2 = blanc/30)
- Bouton "Continuer" (primary, xl, full-width en bas du formulaire)
- Animation de transition vers étape 2 : slide gauche + fade

Étape 2 — Configuration de la source Xtream
- Titre : "Connectez votre source" (28px, section title)
- Sous-titre : "Entrez les identifiants fournis par votre fournisseur IPTV"
- Champs :
  - Nom de la source
  - URL du serveur
  - Nom d'utilisateur
  - Mot de passe (avec toggle visibilité)
- Bouton "Tester la connexion" (secondary, avec états) :
  - Default : icône plug + "Tester la connexion"
  - Loading : spinner + "Test en cours..."
  - Succès : icône check vert + "Connexion réussie" (texte success)
  - Échec : icône X rouge + "Échec de connexion" (texte error)
- Bouton "Terminer la configuration" (primary, xl, full-width)
  → Apparaît seulement après un test réussi (fade-in)
- Dot 2 actif maintenant

---

ÉCRAN 2 — SÉLECTION DE PROFIL

Layout : centré, plein écran

- Fond : bg-base avec subtil gradient radial (halo lumineux très discret au centre)
- Titre : "Qui regarde ?" (hero title 48px, centré, blanc)
- Grille d'avatars : max 5 par ligne, centrée
  - Chaque profil :
    - Avatar 120px (cercle ou rounded-square 16px)
    - Nom 14px/500 dessous, 8px gap
    - État normal : border 2px transparent, opacité 80%
    - Hover : scale 1.1, border accent rouge, opacité 100%, ombre glow rouge subtile
    - Animation hover : 200ms ease-out
  - Bouton "+" pour ajouter un profil : même taille, fond surface, icône Plus en blanc/30
    Hover : icône blanc/60
- Bouton "Gérer les profils" : ghost button en bas, texte-muted, hover texte-secondary
- Animation d'entrée : les avatars apparaissent en stagger (50ms entre chaque), scale 0.8→1 + fade

---

ÉCRAN 3 — SAISIE PIN

Layout : centré, plein écran, similaire à l'écran profil en arrière-plan (flou)

- Fond : overlay noir/70 + backdrop-blur 20px (l'écran profil est visible en arrière flou)
- Container centré, 360px max-width :
  - Avatar du profil sélectionné (80px, centré)
  - Nom du profil (20px, blanc, 8px sous l'avatar)
  - "Entrez votre PIN" (14px, texte-secondary, 24px sous le nom)
  - 4 cases PIN (48×56px chacune, espacement 12px) :
    - Vide : fond surface, border blanc/10
    - Focus (case active) : border accent rouge + glow subtil
    - Rempli : dot blanc centré 10px
    - Erreur : toutes les cases border rouge + shake animation (secousse horizontale 3 fois)
  - Message d'erreur : "PIN incorrect" (12px, texte error, 8px sous les cases)
  - Bouton "Annuler" : ghost, texte-muted, sous le formulaire
- Input caché (l'utilisateur tape au clavier, les cases se remplissent visuellement)
- Animation d'entrée : scale 0.95→1 + fade 300ms
```

---

## Prompt 3 — Home

```
CONTEXTE
Tu conçois la page d'accueil de Xtreamify après connexion.
L'utilisateur a sélectionné son profil et arrive sur le Home.
Sidebar de navigation à gauche (240px). Zone de contenu principale à droite.

DIRECTION ARTISTIQUE
- Expérience cinématique dès l'arrivée (hero billboard immersif)
- Recommandation forte : le contenu occupe l'espace, pas le chrome UI
- Scrolling vertical fluide avec parallaxe subtil sur le hero

---

PAGE HOME

HERO BILLBOARD (pleine largeur de la zone contenu, hauteur 65vh)
- Image backdrop d'un film/série en fond (plein cadre, object-fit cover)
- Gradient overlay :
  - Bas → haut : noir base 100% → transparent (couvre les 50% inférieurs)
  - Gauche → droite : noir base 60% → transparent (couvre les 40% à gauche)
- Contenu hero (positionné bas-gauche, padding 48px) :
  - Logo ou titre du contenu en gros (40px/700, blanc, max 2 lignes, text-shadow subtil)
  - Description/plot (14px, texte-secondary, max 3 lignes, line-clamp)
  - Badges : année, durée, genre (badge style, inline, espacement 8px)
  - 2 boutons (24px gap) :
    - "▶ Lecture" (primary, lg, icône play)
    - "ℹ Plus d'infos" (secondary, lg, icône info-circle)
- Pagination hero : 5 dots en bas-centre (dot actif blanc, inactifs blanc/30)
  - Auto-rotation toutes les 8 secondes
  - Transition : crossfade 600ms sur l'image + slide léger sur le texte

SECTIONS DE CONTENU (sous le hero, scroll vertical)

Pattern Netflix : rangées horizontales de contenu scrollable

Section "Continuer à regarder" (si applicable)
- Titre de section : 20px/600, blanc, padding-left 0
- Row horizontale scrollable (grab cursor, smooth scroll)
- Cards épisode (16:9, 280px wide) :
  - Thumbnail avec progress bar en bas (4px, rouge accent, indique la progression)
  - Overlay hover : icône play centré (cercle 48px blanc, icône play noir)
  - Titre épisode + série name (14px + 12px muted)
- Flèches de scroll : gauche/droite, cercle 40px, fond noir/60, hover noir/80
  - Apparaissent seulement au hover de la section
  - Fade-in 200ms

Section "Live TV — En ce moment"
- Même pattern row
- Cards channel (16:9, 220px wide) :
  - Logo chaîne centré sur fond surface
  - Nom chaîne en bas (12px, muted)
  - Dot vert "LIVE" en haut à droite (pulsating animation)
  - Hover : border accent subtile

Section "Films populaires"
- Cards poster (2:3, 180px wide)
- Image poster plein cadre
- Hover : scale 1.05, overlay noir/20, titre apparaît en bas (slide-up 16px + fade)
- Badge rating top-right (étoile + note sur fond noir/60)

Section "Séries récentes"
- Même pattern que Films populaires

Section "Catégories"
- Grille de grandes tuiles (3 colonnes, aspect 21:9)
- Chaque tuile : gradient de couleur unique + icône + titre
  - "Live TV" : gradient bleu-violet
  - "Films" : gradient rouge-orange
  - "Séries" : gradient vert-teal
- Hover : shift léger du gradient + scale 1.02

EMPTY STATE (si aucun contenu chargé / première utilisation)
- Illustration minimaliste au centre (icône cinéma en blanc/10, 120px)
- "Bienvenue, {nom}" (28px, blanc)
- "Votre contenu apparaîtra ici après la synchronisation" (14px, muted)
- Bouton "Synchroniser maintenant" (primary, lg)
```

---

## Prompt 4 — Catalogues (Live TV, Films, Séries)

```
CONTEXTE
Tu conçois les 3 pages de catalogue de Xtreamify.
Ces pages partagent une structure commune mais avec des variantes par type de contenu.
Sidebar toujours visible (240px). Zone contenu principale.

DIRECTION ARTISTIQUE
- Densité maîtrisée : beaucoup de contenu visible sans sensation d'encombrement
- Navigation par catégories fluide et intuitive
- Scroll infini avec lazy loading (skeleton cards pendant le chargement)
- Recherche intégrée, pas une page séparée

---

PAGE LIVE TV

TOP BAR (sticky, fond base avec blur, 64px hauteur)
- Titre "Live TV" (section title 28px, gauche)
- Compteur : "342 chaînes" (badge, texte-muted)
- Barre de recherche (droite, 320px) :
  - Icône loupe + input
  - Fond surface, border subtile
  - Focus : expand à 400px (animation 200ms) + border accent
  - Résultats en temps réel (debounce 300ms)
  - Clear button (X) quand texte présent

NAVIGATION CATÉGORIES (sous top bar, sticky aussi)
- Row horizontale de pills scrollable :
  - Pill active : fond accent rouge, texte blanc
  - Pill inactive : fond surface, texte-secondary, hover fond hover
  - "Toutes" en première position (toujours visible)
  - Scroll horizontal smooth, flèches gauche/droite si overflow
  - Compteur par catégorie en petit (badge, ex: "Sport (45)")
- Ligne de séparation 1px blanc/6 en dessous

GRILLE DE CHAÎNES
- Grid responsive : colonnes auto-fill, min 200px
- Channel card :
  - Aspect ratio 16:9, fond surface, border subtile
  - Logo chaîne centré (max 60% de la surface, contain)
  - Nom chaîne en dessous de la card (14px, texte-secondary, 1 ligne, ellipsis)
  - Hover :
    - Scale 1.03
    - Border accent subtile
    - Fond légèrement plus clair
    - Icône play apparaît (centré, cercle 36px blanc/80)
  - Si EPG disponible : programme en cours en bas-overlay (12px, fond noir/60, 1 ligne)
- Scroll infini :
  - 40 items par page
  - Skeleton cards (shimmer) pour le chargement suivant
  - Spinner discret en bas si fetch en cours

ÉTAT VIDE
- Icône TV en blanc/10, 80px
- "Aucune chaîne trouvée" (20px, blanc)
- "Essayez une autre catégorie ou terme de recherche" (14px, muted)

---

PAGE FILMS (VOD)

TOP BAR (identique au Live mais titre "Films")
- Compteur : "1,247 films"
- Barre de recherche identique

NAVIGATION CATÉGORIES
- Identique au Live TV
- Catégories typiques : Action, Comédie, Drame, Horreur, Sci-Fi, etc.

GRILLE DE FILMS
- Grid responsive : colonnes auto-fill, min 180px
- Poster card :
  - Aspect ratio 2:3
  - Image poster plein cadre (object-fit cover)
  - Rounded 12px
  - Badge rating (top-right, 8px padding) :
    - Fond noir/70 + backdrop-blur
    - Icône étoile jaune 10px + note (12px, bold, blanc)
  - Hover :
    - Scale 1.05 (300ms ease-out)
    - Overlay gradient noir/40 du bas
    - Titre (16px/600, blanc) slide-up depuis le bas (16px travel)
    - Année (12px, muted) sous le titre, fade-in delayed 50ms
    - Ombre elevation 2
  - Fallback (pas de poster) :
    - Fond surface, icône Film centré (blanc/20)
    - Titre en centre (14px, blanc/50)
- Scroll infini identique Live TV (skeleton cards en 2:3)

TRI & FILTRES (optionnel, au-dessus de la grille)
- Dropdown "Trier par" : Popularité, Note, Année, Nom (A-Z)
  - Style : ghost button + chevron, dropdown fond elevated

---

PAGE SÉRIES

Identique à la page Films avec ces différences :
- Titre "Séries"
- Cards poster identiques
- Badge : nombre de saisons au lieu du rating (optionnel : les deux)
  - "3 saisons" (badge, fond noir/70)
- Fallback icône : Clapperboard au lieu de Film

---

COMPOSANTS PARTAGÉS ENTRE LES 3 PAGES

Skeleton Card (pour loading states) :
- Même dimensions que la vraie card
- 3 rectangles shimmer :
  - Image (pleine surface, radius identique)
  - Titre (70% largeur, 14px hauteur, sous la card)
  - Sous-titre (40% largeur, 12px hauteur)
- Shimmer : gradient blanc/5 qui se déplace de gauche à droite, 1.5s loop

Search Overlay (si recherche active et résultats) :
- Dropdown sous la search bar, fond elevated, shadow elevation 2
- Résultats groupés par type (Chaînes / Films / Séries)
- Max 5 résultats par groupe
- Item : mini thumbnail (40×60 pour poster, 60×40 pour channel) + titre + type badge
- Navigation clavier (haut/bas) avec highlight
```

---

## Prompt 5 — Pages Détail (Film & Série)

```
CONTEXTE
Tu conçois les pages de détail pour un film et une série dans Xtreamify.
L'utilisateur arrive ici en cliquant sur une card depuis le catalogue.
Sidebar visible. Zone contenu principale avec scroll vertical.

DIRECTION ARTISTIQUE
- Cinématique et immersif : le contenu est le héros, pas le chrome UI
- Le backdrop domine visuellement, l'info est superposée avec élégance
- Transition d'entrée depuis le catalogue : la card "s'ouvre" (shared element transition)
- Apple TV vibes : espace, respiration, élégance des détails

---

PAGE DÉTAIL FILM

HERO SECTION (100vh - hauteur sidebar header, min 600px)
- Image backdrop plein cadre (la plus haute qualité disponible)
- Gradients overlays (3 couches combinées) :
  - Bas → haut : base 100% → transparent (60% de la hauteur)
  - Gauche → droite : base 80% → transparent (50% de la largeur)
  - Haut → bas : base 30% → transparent (pour lisibilité du bouton retour)
- Bouton retour (top-left, 48px padding) :
  - Icône chevron-left dans cercle 40px
  - Fond noir/40 + backdrop-blur 8px
  - Hover : fond blanc/20
- Contenu info (bas-gauche, padding 48px, max-width 600px) :
  - Titre (40px/700, blanc, text-shadow 0 2px 12px noir/50)
  - Métadonnées (inline, 14px, texte-secondary, gap 16px, 12px margin-top) :
    - Année
    - Durée (ex: "2h 14min")
    - Genre principal
    - Rating (étoile jaune + note)
    - Badge qualité si disponible ("HD", "4K" — fond blanc/15, 11px bold)
  - Description (16px/1.6, texte-secondary, max 4 lignes, line-clamp, 16px margin-top)
    - Lien "Voir plus" (texte accent) pour expand (animation hauteur smooth)
  - Boutons (24px margin-top, gap 16px) :
    - "▶ Lecture" (primary, xl, min-width 200px, icône play)
      - Hover : glow accent subtil autour du bouton
    - "Bande-annonce" (secondary, lg, icône external-link) — si disponible

SECTION DÉTAILS (sous le hero, fond base, padding 48px)
- Grid 2 colonnes (3:1 ratio) :
  Colonne principale :
  - Synopsis complet (16px, texte-secondary, line-height 1.7)
  Colonne latérale :
  - Infos structurées (chaque item : label 12px muted + valeur 14px blanc)
    - Réalisateur
    - Acteurs (max 5, séparés par virgule)
    - Pays
    - Genre(s)
    - Année de sortie

CONTENU SIMILAIRE (en bas de page)
- Titre "Similaires" (20px/600)
- Row horizontale scrollable de poster cards (même style que catalogue)
- 10-15 items

---

PAGE DÉTAIL SÉRIE

Même structure hero que le film avec ces différences :

HERO
- Métadonnées additionnelles : nombre de saisons, nombre total d'épisodes
- Bouton principal : "▶ Lire S1:E1" (ou reprendre si en cours)

SECTION SAISONS + ÉPISODES (sous le hero, padding 48px)

Tabs saisons (si >1 saison) :
- Tab bar horizontale, style tabs du design system
- "Saison 1", "Saison 2", etc.
- Tab active : texte blanc + underline accent
- Animation switch : contenu slide horizontal (gauche/droite selon direction)

Liste des épisodes :
- Cards horizontales empilées verticalement (gap 12px)
- Episode card :
  - Layout : thumbnail gauche (220px, 16:9) + contenu droite
  - Thumbnail :
    - Image épisode (ou fallback série)
    - Numéro d'épisode en overlay top-left (badge fond noir/70, "E01")
    - Durée en overlay bottom-right (badge fond noir/70, "45min")
    - Hover : overlay noir/30 + icône play centrée (cercle 40px blanc)
    - Si en cours de visionnage : progress bar rouge en bas du thumbnail
  - Contenu :
    - Titre épisode (16px/600, blanc)
    - Date de diffusion (12px, muted)
    - Synopsis épisode (14px, texte-secondary, 2 lignes max, line-clamp)
  - Hover global : fond surface (transition 200ms), cursor pointer
  - Divider : ligne 1px blanc/6 entre chaque épisode (sauf dernier)

SECTION DÉTAILS (sous les épisodes)
- Identique au film (grid 2 colonnes : synopsis + infos)

CONTENU SIMILAIRE
- Identique au film
```

---

## Prompt 6 — Player Premium

```
CONTEXTE
Tu conçois le lecteur vidéo premium de Xtreamify.
Le player est PLEIN ÉCRAN (pas dans un layout avec sidebar). C'est une expérience immersive.
Il supporte : Live TV (HLS/m3u8), Films (MP4/MKV), Épisodes de séries.
Résolutions : 1440×900 à 3840×2160.

DIRECTION ARTISTIQUE
- Référence absolue : Netflix player + Apple TV player
- Le contenu vidéo est roi. Les contrôles sont invisibles jusqu'à l'interaction.
- Contrôles : apparition/disparition smooth, jamais brusque
- Chaque élément a sa place, rien n'est encombrant
- Premium dans les détails : typographie, espacement, animations

---

ÉTATS DU PLAYER

1. ÉTAT LECTURE (idle — pas d'interaction depuis 3s)
   - Vidéo plein écran, aucun overlay visible
   - Curseur masqué
   - Transition de disparition des contrôles : 500ms fade-out

2. ÉTAT CONTRÔLES VISIBLES (mouvement souris ou touche clavier)
   - Curseur visible
   - 3 zones d'overlay apparaissent simultanément (fade-in 300ms) :

   ZONE TOP (gradient haut → bas, noir/60 → transparent, 120px hauteur)
   - Gauche : Bouton retour (chevron-left, 24px, blanc) + Titre contenu (18px/600, blanc)
     - Pour séries : "Nom série — S01E03 — Titre épisode"
     - Pour films : "Titre du film (2024)"
     - Pour live : "Nom de la chaîne"
   - Droite : Icône PiP (picture-in-picture), icône cast (optionnel), icône paramètres (engrenage)

   ZONE CENTER (centrée verticalement et horizontalement)
   - 3 boutons circulaires alignés horizontalement (gap 48px) :
     - Reculer 10s : cercle 48px, fond blanc/15, icône rotate-ccw avec "10" incrusté
     - Play/Pause : cercle 64px, fond blanc/20, icône play ou pause (24px)
       - Transition icône : morph animation (play → pause et vice versa)
       - Hover : fond blanc/30
     - Avancer 10s : cercle 48px, fond blanc/15, icône rotate-cw avec "10" incrusté
   - Au clic play/pause : grande icône temporaire (80px) au centre, fade-in + scale 0.8→1 puis fade-out après 500ms

   ZONE BOTTOM (gradient bas → haut, noir/70 → transparent, 160px hauteur)
   Ligne 1 — Barre de progression (progress bar) :
   - Track : 4px hauteur, fond blanc/20, full-width avec padding 24px horizontal
   - Fill : gradient accent (rouge → rouge clair), arrondi
   - Buffered : fond blanc/10 (montre ce qui est pré-chargé)
   - Hover sur la track :
     - Track grandit à 8px (transition 150ms)
     - Thumb apparaît : cercle 16px, fond accent, shadow
     - Preview thumbnail (si disponible) : miniature 160×90 au-dessus du curseur, fond elevated, rounded 8px, shadow
     - Timecode au-dessus du thumb : badge fond noir/80, texte 12px blanc
   - Click & drag : le thumb suit le curseur, seek en temps réel

   Ligne 2 — Contrôles (16px sous la progress bar) :
   Layout horizontal, space-between

   Gauche :
   - Play/Pause (icône 20px)
   - Épisode suivant (skip-forward, seulement pour séries) — icône 20px
     - Hover : tooltip "Épisode suivant — S01E04 Titre"
   - Volume : icône volume (20px) + slider horizontal (80px, apparaît au hover)
     - Icône : volume-2 (normal), volume-1 (bas), volume-x (mute)
     - Slider : track 3px blanc/20, fill blanc, thumb 12px blanc
     - Click icône : toggle mute (avec animation icône)
   - Timecode : "1:23:45 / 2:14:00" (14px, monospace, blanc/70)
     - Pour live : "LIVE" badge rouge pulsant + heure actuelle

   Droite :
   - Bouton sous-titres (CC icon) :
     - Actif : fond accent, texte blanc
     - Inactif : fond transparent, texte blanc/50
     - → Ouvre le panneau sous-titres
   - Bouton audio (icône langues/audio) :
     - → Ouvre le panneau pistes audio
   - Bouton fullscreen (maximize/minimize icon, 20px)

3. ÉTAT PAUSE
   - Identique à l'état contrôles visibles mais les contrôles ne disparaissent jamais
   - Overlay très léger noir/20 sur toute la vidéo (assombrit légèrement)
   - Titre du contenu plus proéminent

4. ÉTAT BUFFERING / CHARGEMENT
   - Spinner central (40px, blanc, rotation smooth)
   - Les contrôles restent dans leur état actuel (visibles ou non)
   - Si buffering > 3s : message "Chargement en cours..." (14px, blanc/70, sous le spinner)

5. ÉTAT ERREUR
   - Overlay fond noir/80
   - Icône alert-triangle (48px, blanc/50)
   - Message d'erreur (16px, blanc)
   - Bouton "Réessayer" (primary, md) + "Retour" (ghost, md)

---

PANNEAU SOUS-TITRES (overlay latéral droit)
- Slide-in depuis la droite (300ms ease-out)
- Fond elevated, width 360px, hauteur totale du player
- Backdrop : le reste du player s'assombrit légèrement (noir/30)
- Header :
  - "Sous-titres" (20px/600, blanc)
  - Bouton fermer (X, top-right)
- Section "Piste" :
  - Liste radio : "Désactivé", "Français", "English", "Español", etc.
  - Item actif : texte blanc + dot accent rouge à gauche
  - Items inactifs : texte-secondary
- Séparateur (1px blanc/6)
- Section "Apparence" :
  - Aperçu en temps réel (mini preview 280px, fond noir, texte exemple "Exemple de sous-titre")
  - Contrôles :
    - Taille du texte : slider (50% → 200%, step 25%, default 100%)
      - Label + valeur actuelle à droite
    - Police : dropdown (5 choix) :
      - Sans-serif (défaut), Serif, Mono, Casual (type Comic), Small caps
    - Couleur texte : row de 6 cercles (blanc, jaune, vert, cyan, magenta, noir-sur-blanc)
      - Cercle actif : border accent 2px
    - Couleur fond : row de 4 options
      - Transparent, Noir/50, Noir/80, Noir 100%
    - Position verticale : 3 boutons (Bas, Centre, Haut)
  - Bouton "Réinitialiser" (ghost, sm, en bas)
- Animation de chaque changement : le preview se met à jour en temps réel (transition 200ms)

---

PANNEAU PISTES AUDIO (overlay latéral droit, même style)
- Slide-in identique
- Header : "Audio"
- Liste radio des pistes audio disponibles :
  - Format : "Français (AAC 5.1)", "English (AAC Stereo)"
  - Item actif : texte blanc + dot accent
  - Items inactifs : texte-secondary

---

NEXT EPISODE (pour les séries, 20s avant la fin)
- Overlay bottom-right, 360px wide :
  - Fond elevated, rounded 16px, shadow elevation 2, padding 16px
  - Miniature épisode suivant (thumbnail 16:9, rounded 8px)
  - "Épisode suivant" (12px, muted)
  - Titre épisode (16px/600, blanc)
  - "S01E04" (12px, muted)
  - Progress bar circulaire (anneau autour d'un bouton play) :
    - Se remplit en 20s (countdown visuel)
    - Au centre : icône play
    - Click : lance l'épisode suivant immédiatement
  - Bouton "Annuler" (ghost, sm) — fait disparaître l'overlay
  - Animation entrée : slide-up + fade depuis le bas

---

RACCOURCIS CLAVIER (ne pas designer mais documenter)
- Espace : play/pause
- ← / → : -10s / +10s
- ↑ / ↓ : volume +/- 10%
- M : mute
- F : fullscreen
- C : toggle sous-titres
- N : épisode suivant
- Escape : quitter le player / fermer un panneau

---

PICTURE-IN-PICTURE
- Click sur l'icône PiP : la vidéo se réduit en fenêtre flottante (320×180)
- Position : bottom-right de l'écran avec 24px de marge
- Contrôles PiP : play/pause seulement + bouton close + bouton expand (retour fullscreen)
- Drag & drop pour repositionner
- Ombre elevation 3
```

---

## Prompt 7 — Admin (Sources & Profils)

```
CONTEXTE
Tu conçois la section d'administration de Xtreamify.
Accessible uniquement aux profils administrateurs.
2 sous-pages : gestion des sources Xtream et gestion des profils.
Sidebar visible. Zone contenu.

DIRECTION ARTISTIQUE
- Pro et soigné, mais cohérent avec le reste de l'app (même dark theme)
- Plus fonctionnel que les pages contenu, mais jamais austère
- Cards informationnelles avec bonne hiérarchie visuelle
- Modales de formulaire élégantes et claires

---

PAGE ADMIN — LAYOUT

Top bar admin (sticky, 64px) :
- Gauche : Bouton retour (icône chevron-left + "Retour") vers le home
- Centre : "Administration" (section title 24px)
- Tab bar intégrée dans le top bar :
  - "Sources" | "Profils" (tabs style design system)
  - Underline animée qui slide entre les tabs

---

PAGE SOURCES

ÉTAT VIDE
- Icône WifiOff en blanc/10 (80px), centré
- "Aucune source configurée" (20px, blanc)
- "Ajoutez une source IPTV pour commencer" (14px, muted)
- Bouton "Ajouter une source" (primary, lg, icône plus)

ÉTAT AVEC SOURCES
- Bouton "Ajouter une source" (primary, md, icône plus) en haut à droite
- Grille de source cards (max 2 colonnes, gap 24px)

Source Card :
- Fond surface, border subtile, rounded 16px, padding 24px
- Header card :
  - Icône Wifi (20px, accent) + Nom de la source (18px/600, blanc)
  - 3-dot menu (icône more-horizontal) en top-right → dropdown :
    - "Modifier" (icône edit)
    - "Rafraîchir" (icône refresh-cw)
    - "Supprimer" (icône trash, texte danger)
- Infos (sous le header, 16px margin-top) :
  - URL (14px, muted, ellipsis si trop long)
  - Utilisateur (14px, muted)
- Status connexion (badge inline) :
  - Connecté : dot vert + "Connecté" (texte success)
  - Non testé : dot jaune + "Non testé"
  - Erreur : dot rouge + "Erreur de connexion"
- Bouton "Tester" (secondary, sm, icône plug)
  - Loading : spinner + "Test..."
  - Succès : check vert 1.5s puis revient à "Tester"
  - Échec : X rouge 1.5s puis revient
- Stats sync (fond base, rounded 12px, padding 16px, 16px margin-top) :
  - Grid 4 colonnes :
    - "Chaînes" : nombre (20px/600, blanc) + label (12px, muted)
    - "Films" : idem
    - "Séries" : idem
    - "Dernière sync" : date relative (20px/600) + label
  - Barre TMDB sous les stats (full-width) :
    - "Enrichissement TMDB" label (12px, muted)
    - Progress bar : fill vert (success) proportionnel au %
    - Valeur : "78%" (12px, à droite)

MODALE AJOUT/ÉDITION SOURCE
- Modale centrée, 480px max-width
- Titre : "Nouvelle source" ou "Modifier {nom}"
- Formulaire :
  - Nom (input, label flottant)
  - URL du serveur (input)
  - Nom d'utilisateur (input)
  - Mot de passe (input password avec toggle)
- Bouton "Tester la connexion" (secondary, full-width, mêmes états que setup)
- Footer :
  - "Annuler" (ghost) | "Enregistrer" (primary, disabled tant que pas testé avec succès)
- Champs avec validation inline (messages d'erreur rouges sous chaque champ)

MODALE SYNC (identique au SyncModal existant mais redesigné)
- Modale plus large (560px)
- Animation d'engrenages tournants en haut (subtil, décoratif)
- Progress bar plus épaisse (8px), arrondie, gradient accent
- Étapes avec checkmarks :
  - ✓ Chaînes live (avec compteur)
  - ✓ Films (avec compteur)
  - ○ Séries (en cours, spinner)
  - ○ Enrichissement TMDB
- Stats finales en cards (3 colonnes) avec animations de comptage (0 → valeur finale)
- Logs debug dans section collapsible en bas

MODALE SUPPRESSION
- Modale petite (400px), centré
- Icône alert-triangle (40px, warning)
- "Supprimer {nom} ?" (20px, blanc)
- "Cette action est irréversible. Toutes les données associées seront perdues." (14px, muted)
- Footer : "Annuler" (ghost) | "Supprimer" (danger)

---

PAGE PROFILS

ÉTAT VIDE
- Icône Users en blanc/10 (80px)
- "Aucun profil supplémentaire"
- "Créez des profils pour les membres de votre foyer"
- Bouton "Ajouter un profil" (primary, lg)

ÉTAT AVEC PROFILS
- Bouton "Ajouter un profil" en haut à droite
- Grille de profil cards (max 3 colonnes, gap 24px)

Profil Card :
- Fond surface, border subtile, rounded 16px, padding 24px
- Layout :
  - Avatar (64px) à gauche
  - Nom (18px/600, blanc) + badges à droite de l'avatar
    - Badge "Admin" (fond accent/20, texte accent, 11px)
    - Badge "PIN" (fond blanc/10, texte muted, icône lock, 11px) — si PIN défini
  - 3-dot menu top-right → dropdown :
    - "Modifier" | "Supprimer" (danger, disabled si dernier admin)
- Section "Sources assignées" (16px margin-top, si des sources existent) :
  - Label "Sources" (12px, muted, uppercase)
  - Liste de sources assignées :
    - Toggle switch (gauche) + nom source (14px)
    - Radio "Active" à côté de chaque source activée (une seule active à la fois)
    - Source active : texte blanc, source inactive : texte muted
  - Si aucune source : "Aucune source assignée" (12px, italic, muted)

MODALE AJOUT/ÉDITION PROFIL
- Modale 480px
- Titre : "Nouveau profil" ou "Modifier {nom}"
- Formulaire :
  - Avatar picker (row de 8 avatars colorés prédéfinis, click pour sélectionner)
    - Avatar sélectionné : scale 1.1 + border accent
  - Nom du profil (input)
  - Code PIN (input 4 chiffres, optionnel, toggle "Protéger par PIN")
  - Checkbox "Administrateur" (seulement en création, pas en édition)
- Footer : "Annuler" | "Enregistrer"
```

---

## Prompt 8 — Micro-interactions & Animations

```
CONTEXTE
Tu conçois le système d'animations et micro-interactions de Xtreamify.
Ce document définit les standards d'animation pour toute l'application.
L'objectif est un rendu Disney+ (fluide, magique) avec la retenue d'Apple TV (jamais gratuit).

PRINCIPES D'ANIMATION
- Chaque animation a un OBJECTIF (feedback, guidage, continuité). Pas d'animation décorative gratuite.
- Duration sweet spots : 150ms (micro), 300ms (standard), 500ms (page), 800ms (hero)
- Easing : ease-out pour les entrées, ease-in pour les sorties, spring pour le ludique
- Les animations ne bloquent JAMAIS l'interaction utilisateur

---

1. TRANSITIONS DE PAGE

Navigation entre pages (via sidebar ou back) :
- Contenu sortant : fade-out 200ms + translate-y -8px (vers le haut, léger)
- Contenu entrant : fade-in 300ms + translate-y 8px → 0 (depuis le bas)
- Délai entre sortie et entrée : 50ms
- La sidebar ne bouge JAMAIS pendant les transitions

Navigation catalogue → détail :
- Shared element transition sur le poster/thumbnail :
  - La card "survole" vers sa position hero (scale + translate, 500ms spring)
  - Le fond de la page détail fade-in en dessous (300ms)
  - Les textes de détail apparaissent en stagger (50ms entre chaque, slide-up 16px + fade)
- Retour détail → catalogue :
  - Reverse de l'animation (la hero "revient" dans la grille)
  - Ou si trop complexe : simple crossfade 300ms

Navigation catalogue → player :
- Zoom-in depuis le centre (scale 1 → 1.05, 400ms) + fade to black (300ms)
- Le player apparaît immédiatement derrière

2. MICRO-INTERACTIONS BOUTONS
- Hover : scale 1.02 (100ms ease-out) — très subtil, pas cartoon
- Active (pressed) : scale 0.98 (50ms) — feedback tactile
- Focus : ring 2px accent, offset 2px, transition 150ms
- Loading : texte fade-out, spinner fade-in (même position, même taille)
- CTA hero (play) : glow pulsant très subtil quand idle (accent, 2s loop, opacité 0.3→0.5)

3. HOVER SUR CARDS
- Poster cards :
  - Scale 1.05 (300ms ease-out)
  - Elevation augmente (ombre grandit)
  - Overlay gradient apparaît (fade 200ms)
  - Titre slide-up 16px + fade-in (200ms, delayed 100ms)
  - Les cards voisines reculent légèrement (scale 0.98, opacité 0.7) — effet Netflix "spotlight"
- Channel cards :
  - Scale 1.03
  - Border accent apparaît (150ms)
  - Icône play fade-in au centre
- Episode cards :
  - Fond surface → fond hover (200ms)
  - Icône play apparaît sur le thumbnail

4. SCROLL & NAVIGATION
- Scroll rows horizontaux (home) :
  - Flèches apparaissent au hover de la section (fade 200ms)
  - Scroll smooth avec momentum
  - Items entrant dans le viewport : légère fade-in (opacité 0.7→1, 200ms)
- Scroll vertical infini (catalogues) :
  - Nouvelles cards : stagger fade-in (30ms entre chaque card, slide-up 8px)
  - Skeleton → card : crossfade 200ms
- Category pills :
  - Pill active : indicator slides vers la nouvelle position (300ms spring)
  - Scroll smooth si overflow

5. MODALES
- Ouverture :
  - Backdrop : fade-in noir/70 (200ms)
  - Modale : scale 0.95→1 + fade-in (300ms ease-out)
- Fermeture :
  - Modale : scale 1→0.95 + fade-out (200ms ease-in)
  - Backdrop : fade-out (200ms, delayed 100ms)
- Contenu de la modale : stagger fade-in sur les éléments (formulaire fields, boutons)

6. FORMULAIRES
- Label flottant : translate-y smooth vers le haut au focus (200ms)
- Validation erreur : champ shake horizontal (3 oscillations, 300ms) + border rouge fade-in
- Validation succès : check vert scale 0→1 (spring, 400ms)
- Submit loading : bouton width reste fixe, texte → spinner crossfade

7. PLAYER
- Contrôles apparition : fade-in 300ms, chaque zone (top, center, bottom) simultanée
- Contrôles disparition : fade-out 500ms (plus lent que l'apparition = plus naturel)
- Progress bar hover : height 4px→8px + thumb apparaît (150ms)
- Volume slider : expand width 0→80px au hover (200ms ease-out)
- Panel sous-titres/audio : slide-in droite 300ms ease-out + backdrop darken
- Next episode card : slide-up + fade depuis le bas (400ms)
- Play/pause : icône centrale scale 0.8→1 + fade-in puis fade-out (total 800ms)
- Skip ±10s : icône rotate (360° pour rewind, -360° pour forward, 400ms)

8. PROFILS
- Entrée page profils : avatars stagger scale 0.8→1 + fade (50ms entre chaque)
- Hover avatar : scale 1.1 + border accent + glow subtil (200ms ease-out)
- PIN input : dots apparaissent un par un (scale 0→1, spring)
- PIN erreur : shake horizontal (150ms × 3) + flash rouge sur les cases

9. SYNC
- Progress bar : smooth fill (pas de sauts)
- Étapes : checkmark scale 0→1 (spring) quand complété
- Compteurs : animation counting (0 → valeur, 800ms ease-out)
- Complétion : confetti subtil ou simple flash vert sur les stats

10. LOADING STATES
- Premier chargement page : skeleton shimmer (gradient blanc/5, 1.5s loop, ease-in-out)
- Transition skeleton → contenu : crossfade 200ms
- Spinner : rotation 1s linear infini, stroke accent
- Pull-to-refresh (si applicable) : icône rotation proportionnelle au pull

11. EASTER EGG / POLISH
- Logo XTREAMIFY dans la sidebar : léger reflet lumineux qui passe de gauche à droite au hover (800ms)
- Première visite : animation spéciale du logo (lettres apparaissent une par une, 50ms stagger)
- Profil switch : transition douce entre les contenus (crossfade 400ms)

---

PERFORMANCE
- Toutes les animations utilisent UNIQUEMENT transform et opacity (GPU-accelerated)
- Aucune animation sur les propriétés layout (width, height, margin, padding)
- prefers-reduced-motion : toutes les animations désactivées, transitions instantanées
- Animations interrompibles : une nouvelle interaction coupe l'animation en cours

OUTILS RECOMMANDÉS
- Framer Motion (React) pour les animations complexes (shared element, spring, stagger)
- CSS transitions pour les micro-interactions simples (hover, focus)
- CSS @keyframes pour les boucles (shimmer, spinner, pulse)
- Intersection Observer pour les animations au scroll
```

---

## Récapitulatif

| #   | Prompt         | Contenu                                                                                |
| --- | -------------- | -------------------------------------------------------------------------------------- |
| 1   | Design System  | Couleurs, typo, espaces, 12 composants de base avec tous les états                     |
| 2   | Onboarding     | Setup wizard 2 étapes, sélection profil, saisie PIN                                    |
| 3   | Home           | Hero billboard, rows de contenu, sections catégories, empty state                      |
| 4   | Catalogues     | Live TV, Films, Séries — grilles, search, filtres, skeleton loading                    |
| 5   | Pages détail   | Film detail hero, série detail + saisons/épisodes, contenu similaire                   |
| 6   | Player Premium | Contrôles complets, panneau sous-titres customisable, panneau audio, next episode, PiP |
| 7   | Admin          | Sources CRUD + sync, profils CRUD + assignation sources, modales                       |
| 8   | Animations     | 11 catégories d'animations, principes, performance, outils                             |
