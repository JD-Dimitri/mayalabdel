# Modifications frontend — Maya l'Abdel®

Journal technique des modifications frontend récentes (local, avant migration o2switch). Complète `docs/DEPLOIEMENT_O2SWITCH.md` (procédures serveur) sans le remplacer. Voir aussi `docs/TUTORIELS_TECHNIQUES.md` : un mini-projet pédagogique par technique abordée ci-dessous, avec des exemples génériques réutilisables sur d'autres pages. Voir aussi `docs/EXPLICATION_ETAPES_IA.md` : le détail, étape par étape, de la démarche de diagnostic suivie par l'assistant IA pour chaque tâche (pas seulement le résultat, mais comment il a été trouvé).

---

## 1. Page maintenance — trajet et cycle de l'abeille

Fichier : `src/app/maintenance/page.js`

### Chorégraphie (`runBeeSequence`)

Fluide et sobre (pas de zigzag, pas de trajectoire brutale, pas d'abeille supplémentaire) :

1. **Départ** — l'abeille démarre depuis le bas du panneau, côté gauche (`panelRef.getBoundingClientRect()`), comme si elle en sortait discrètement.
2. **Vers Élégance** — monte vers la rosace « Élégance & Origines » (jamais dessus, jamais sur le lien : marge verticale de 60px + `pointer-events-none`), ~1,2s.
3. **Pause** — reste 0,5s au-dessus d'Élégance (temps de station divisé par 2).
4. **Vers le logo** — remonte **uniquement à la verticale** (même abscisse qu'à l'étape 2, aucun mouvement latéral) pour arriver à hauteur du mot « Maya », jamais en zigzag — ~1s.
5. **Pause** — reste 0,5s près du logo (temps de station divisé par 2).
6. **Sortie** — monte au-dessus du panneau et s'éloigne d'un geste continu, léger et élégant (`.bee-departing` : léger rétrécissement + fondu), ~1,2s.
7. **Redirection** — une fois l'abeille sortie de la scène, redirection vers `/heritage` via `window.location.href`. **Jamais immédiate au clic.**

Battement d'ailes (`beeWiggle`) : amplitude **±18°** (×3 par rapport à la version initiale ±6°) — un frémissement bien plus marqué.

### Cycle à 3 clics sur le bouton rond abeille (`cycleBee`)

- **Clic 1** (état 0→1) : lance la chorégraphie complète ci-dessus.
- **Clic 2** (1→2, **pause**) : l'abeille se fige exactement là où elle en est — sa position réelle est lue en direct sur le DOM (`beeImgRef.getBoundingClientRect()`, car une transition CSS peut être en cours), tous les timers de la chorégraphie sont coupés (`clearLandingTimers`), lonely-bee et forêt se taisent, **seule la rivière (river-flowing) reste audible**.
  - Si le point de gel tombe sur le bloc de texte (paragraphes + lien « correspondance privée », repéré via `textBlockRef`), l'abeille est repoussée juste au-dessus, hors du texte — elle ne se fige jamais sur un texte.
- **Clic 3** (2→0, **stop**) : arrêt complet — l'abeille disparaît, toute ambiance s'arrête (lonely-bee, forêt, rivière).
- **Clic 4** : équivalent au clic 1 — relance la chorégraphie depuis le tout début.

Icône du bouton : abeille (état 0) → 3 points clignotants (état 1, lecture) → deux barres façon pause (état 2).

Un clic direct sur l'abeille (indépendant du bouton rond, uniquement actif en état 1) la fait fuir brièvement puis se poser sur le logo (`fleeLandingBee`) — purement décoratif, ne déclenche jamais de navigation.

### Son — lonely-bee.mp3

- Démarre au clic utilisateur (jamais au chargement de la page), en boucle, en même temps que l'abeille commence son trajet.
- S'atténue en fondu (`fadeOutNaturalAmbiance`) pendant l'étape de sortie (`BEE_EXIT_MS`), donc s'arrête pile quand l'abeille quitte la scène — juste avant l'ouverture de `/heritage`.
- Se met en pause (sans fondu) au clic 2, reprend du début à un nouveau clic 1.
- `audio.play()` est protégé par un `try/catch` (en plus du `.catch()` sur la promesse) pour ne jamais bloquer l'animation si la lecture est refusée par le navigateur.

---

## 2. Logo Maya l'abdel® — ® et uniformisation typographique

### ®

Composant centralisateur `src/components/ui/LogoText.jsx`. Sur la page maintenance, le ® hérite de `-webkit-text-fill-color: transparent` du dégradé animé du badge (`.maya-logo-text`) mais n'a pas son propre `background-clip: text` — sur certains rendus, il devenait **invisible**. Correctif : règle CSS dédiée qui force le ® en couleur pleine et explicite (`#f4c77c`), indépendante du dégradé.

### Uniformisation

Référence visuelle : le footer (`src/components/layout/Footer.jsx`, inchangé). `LogoText` rend systématiquement :

- **Gras forcé** (`fontWeight: 700`) et **jamais italique** (`fontStyle: "normal"`), même dans un parent en italique.
- ® en exposant à **0.35em** (réduit d'1/3 par rapport à la valeur initiale de 0.52em).

`LogoText` (et `withBrand`, qui l'utilise pour repérer et styler « Maya l'abdel® » à l'intérieur d'un bloc de texte plus long, quelle que soit sa position dans la phrase) est utilisé partout où le nom de marque est affiché comme logo/titre : `elegance-origines`, `exigence/extraction-holistique`, `signature-du-terroir/piece-de-collection`, `heritage`, `propolis-originelle`, `exigence/excellence-purete`, `exigence/analyses-eurofins`, `signature-du-terroir/collections-millesimes`, `remise-internationale`, `correspondance-privee`, `recherches-apicoles`, `maintenance` (badge), `admin/login`, `admin/forgot-password`, `admin/reset-password`, `admin/AdminDashboard`, `reception-mails-correspondance-privee`.

Un bug préexistant faisait apparaître le nom de marque en italique et/ou sur la mauvaise ligne dans certaines langues (index de ligne codé en dur ne correspondant pas à la structure réelle du texte traduit) — corrigé en passant systématiquement par `withBrand(line)`, qui repère le marqueur `Maya l'abdel®` où qu'il se trouve dans la chaîne plutôt que de supposer sa position.

**Non touché** : le header (logo image, pas de texte), le footer (référence), les textes juridiques/CGV, les attributs `alt=""` (non visuels), les templates d'e-mails (`src/app/api/**`).

---

## 3. Page Résidence — cadre interactif image/vidéo

Nouveau composant : `src/components/ui/InteractiveMediaFrame.jsx` (Client Component, `useState` + `useRef`).

Remplace l'ancien visuel fleur + abeille par un cadre unique superposant image et vidéo à l'identique (`position:absolute; inset:0`, `object-fit`, fondu croisé) : aucun saut visuel entre les deux. Cadre : `width: min(86vw, 560px)`, `aspect-ratio: 1/1`, centré, fond noir.

### Calques de l'état « image »

- Base : `flower.png` (`object-fit: contain`).
- Incrustation : `bee.png`, positionnée via `overlayStyle` (transform `translate(-50%,-50%)` pour centrer sur un point).

### Cycle de sobriété (site de luxe)

1. **Séquence** — l'abeille passe par 6 positions repères. Les positions 1, 2 et 6 (repos) tiennent **10 minutes** chacune ; les positions 3, 4 et 5 (vol de transition) ne tiennent que **5 secondes**. Mouvement entre deux positions : glissé doux (1,8s), jamais un saut. Pendant cette séquence, la vidéo est **verrouillée** (clic sans effet) et un point discret est visible après « luxe » dans le tagline de la page (`onLockedChange` callback → état `videoLocked` dans `residence/page.js`).
2. **Fenêtre disponible** — séquence terminée, le point disparaît, la vidéo devient activable au clic/tap pendant **20 minutes** (`AVAILABLE_MS`).
   - Clic → lecture normale (clic→lecture, clic→pause, clic ou fin de vidéo→image), puis nouvelle séquence dès le retour à l'image.
   - Pas de clic après 20 min → le point réapparaît, la séquence de 6 positions rejoue automatiquement.

### Vidéo — fondu dans le fond noir

- `object-fit: cover` (zoom + recadrage de l'excédent, au lieu de `contain` qui laissait des bandes noires).
- `.rf-media-video-mask` : masque en dégradé radial (`mask-image`) — zone nette réduite au centre (30%), fondu total étalé jusqu'à 86% du cadre.
- `.rf-media-video-glow` : halo flou (`filter: blur(56px)`) débordant le cadre de 30%, pour amorcer la fonte vers le noir avant même le bord de la vidéo.
- Résultat : aucune séparation nette visible entre le rectangle vidéo et la page noire.

### Accessibilité

`role="button"`, `tabIndex={0}`, `aria-label`, `aria-disabled` (pendant le verrou), activation clavier (Entrée/Espace). Vidéo : `muted`, `playsInline`, `preload="auto"`, `controls={false}`, jamais d'autoplay au chargement.

### Ajustements visuels associés (`src/app/residence/page.js`)

- Goutte (`honey-drop.png`) agrandie ×1,6 (66,5×133,33px → 106×213px), puis réduite d'1/5 (→ 85×170px) sur les trois paliers responsive.
- Espace entre le logo (« REUNION ISLAND ») et le cadre média : d'abord réduit de moitié, puis augmenté d'1/3 (`margin-bottom` logo 0,887cm, `margin-top` cadre 1,333cm).

Intégré à `src/app/residence/page.js` ; le texte poétique sous le visuel n'a pas été modifié.

---

## 4. Page Recherches Apicoles — abeille au clic sur le bouton (X) fermer

Fichier : `src/components/ui/LuxuryTextModal.jsx` (modal générique réutilisée pour toutes les sections de `src/app/recherches-apicoles/page.js`), activée via la prop `showBeeCameo` uniquement sur la section « Trésor de Bourbon » (`modalIndex === 1`).

Principe (`handleCloseClick`) : le clic sur le bouton (X) ne ferme plus la modale immédiatement — il déclenche d'abord la chorégraphie de l'abeille, la fermeture réelle n'intervient qu'à la fin de son geste :

1. L'abeille **apparaît sans animation d'entrée** près du bouton (X), et le son `lonely-bee.mp3` démarre en même temps.
2. Elle **descend** le long du bord droit du panneau.
3. Elle **tourne autour du panneau** : d'abord devant (bord droit puis bas), puis **derrière** (bord gauche puis haut) — la profondeur est simulée par un `z-index` inférieur à celui du panneau (`BEE_BEHIND_Z` < `PANEL_Z` < `BEE_FRONT_Z`), le panneau étant opaque, l'abeille disparaît visuellement derrière lui sur cette portion du trajet. L'abeille vit **en dehors** du `<article>` (pas un enfant) pour ne jamais être coupée par son `overflow-hidden` pendant qu'elle en fait le tour.
4. Elle **ressort en haut** du panneau (redevient devant), **monte** encore, rétrécit et s'estompe — même geste final que sur la page maintenance, même amplitude de battement d'ailes (±18°).
5. L'abeille reste visible **jusqu'à la fin du son** : la somme des durées de chaque étape (`BEE_KICK_MS` + `BEE_DESCEND_MS` + 3×`BEE_ORBIT_LEG_MS` + `BEE_RISE_MS`) est calée sur la durée réelle de `lonely-bee.mp3` (4,44s), abeille et son se terminent donc ensemble.
6. La modale se ferme réellement (`onClose()`) à ce moment-là — jamais avant.

La touche Échap ferme toujours la modale instantanément, sans l'abeille ni le son.

Voir `docs/TUTORIELS_TECHNIQUES.md` section « Retarder une action jusqu'à la fin d'une animation/d'un son » pour un exemple générique réutilisable ailleurs sur le site.

---

## 5. TODO — contact@mayalabdel.com

- Vérifier le routage mail de `contact@mayalabdel.com` vers `mayalabdel@gmail.com`.
- Le redirecteur cPanel existe, mais il faut vérifier les DNS/MX du domaine.
- Tests à faire :
  ```
  dig MX mayalabdel.com +short
  dig A mail.mayalabdel.com +short
  ```
  puis envoyer un mail réel vers `contact@mayalabdel.com` pour confirmer la réception sur Gmail.

---

## 6. TODO — avant la prochaine migration

- Demander à Abdel s'il a d'autres modifications à ajouter avant de retirer la maintenance et rendre le site public.
- Repasser en revue `docs/DEPLOIEMENT_O2SWITCH.md` section 7 (écart `middleware.js` audio non reporté dans le dépôt local) avant le prochain zip de déploiement.
- Valider visuellement (hors environnement de l'assistant, sans accès navigateur direct) : trajet abeille maintenance (pause/stop/logo), cycle résidence (10 min / 20 min), fondu vidéo, position de la caméo abeille sur recherches-apicoles.
