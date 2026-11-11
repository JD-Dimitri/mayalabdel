# MAYA L'ABDEL® — Audit Gold Master (Phase A)

Date : 2026-07-11
Statut : **Audit uniquement — aucune correction appliquée dans ce document.**
Méthode : exploration en lecture seule (4 audits parallèles) + vérification croisée avec `c:\laragon\www\maya-archive` (backup WordPress de l'ancien site).

---

## 0. Note méthodologique — `maya-archive`

Sur instruction explicite : *« pour toutes les images = elles doivent être celles de maya-archive, sauf celles qui ne sont pas dans le projet originel »*.

`maya-archive/archive-wp-old/wp-content/uploads/` est le backup de l'ancien site WordPress. J'ai comparé les images actuelles du projet Next.js à ce backup par **taille de fichier en octets** (signature fiable pour détecter un fichier identique, même renommé) :

| Image actuelle | Taille | Correspondance archive | Verdict |
|---|---|---|---|
| `public/images/residence-images/flower.png` | 280 846 o | `2025/09/logo8_29_191313-1024x1024.png` (280 846 o, identique) | **✅ Déjà l'original archive** — aucune action requise |
| `public/images/residence-images/honey-drop.png` | 8 083 o | Aucune correspondance exacte | **⚠️ Ne vient probablement PAS de l'archive** |
| `public/images/residence-images/residence-flower-bee-static.jpg` | 72 850 o | Aucune correspondance | Absente de l'archive → tombe dans l'exception (« pas dans le projet originel ») — fichier orphelin, non utilisé dans le code, à laisser de côté |
| `public/images/bee/golden-bee.png`, `golden-bee-crisp.png`, `bee.png` (résidence) | — | Aucune correspondance exacte trouvée | Non tranché — voir section 2 |

Candidat trouvé dans l'archive pour la goutte : `2025/09/GOUTTEV2.png` (44 548 o, fond transparent, rendu 3D verre/miel plus détaillé que l'actuel `honey-drop.png`). Voir section 1.

Je n'ai **pas** passé l'intégralité des ~1650 images de l'archive en revue contre l'intégralité des images du site (ce serait un chantier séparé) — seules les images explicitement visées par ce brief (goutte, fleur) ont été vérifiées. Si vous voulez cette vérification exhaustive sur toutes les images du site, dites-le et je la lance en tâche dédiée.

---

## 1. Goutte de miel — page Résidence

**Fichier composant** : `src/app/residence/page.js`
**Fichier image actuel** : `public/images/residence-images/honey-drop.png` (8 083 o, rendu simple/plat)
**Candidat archive** : `public/images/residence-images/GOUTTEV2.png` non présent dans le projet actuel — original dans `maya-archive/.../2025/09/GOUTTEV2.png` (rendu verre/miel plus détaillé, reflets marqués, fond transparent)

Tailles CSS actuelles (`.rf-drop`, mobile-first) :

| Breakpoint | width | height | margin-bottom |
|---|---|---|---|
| base (< 768px) | `min(85px, 14.22vw)` | `min(170px, 28.45vw)` | 45.33px |
| ≥ 768px | `min(85px, 13.26vw)` | `min(170px, 26.54vw)` | 56px |
| ≥ 1025px | *(hérité de 768px, non redéfini)* | — | — |
| ≥ 1200px | 106px (fixe) | 213px (fixe) | 61.33px |

`object-fit: contain`, `display: block`. Ratio forcé 2:1 (largeur:hauteur) à tous les breakpoints — cohérent avec la forme allongée d'une goutte.

**Cause probable de « mauvaise taille »** : le fichier source (8 Ko, rendu plat) n'a pas la même qualité de détail/reflets que `GOUTTEV2.png` (44 Ko) — à taille CSS égale, un rendu moins détaillé peut paraître plus "plastique"/disproportionné qu'un rendu avec de vrais reflets et volume. Le problème n'est pas forcément le dimensionnement CSS (le ratio 2:1 et les tailles `clamp`-like en `vw` sont déjà responsive et cohérents), mais possiblement **la source elle-même**.

**Correction prévue** : remplacer `honey-drop.png` par `GOUTTEV2.png` (copié depuis l'archive, retraité si besoin pour fond transparent propre), en conservant exactement les mêmes règles CSS (`.rf-drop`) à tous les breakpoints, puis juger visuellement si un ajustement fin des `vw`/`px` est encore nécessaire.
**Risque de régression** : faible — remplacement d'asset seul, pas de changement de structure.
**Statut** : ⏳ Non implémenté (Phase A = audit seul).

---

## 2. Fleur — page Résidence

**Fichier composant** : `src/components/ui/InteractiveMediaFrame.jsx` (prop `imageSrc`), appelé depuis `src/app/residence/page.js:126`
**Fichier image actuel** : `public/images/residence-images/flower.png`

**✅ Confirmé identique à l'archive** (`logo8_29_191313-1024x1024.png`, 280 846 o) — c'est déjà l'image originale du projet Maya l'Abdel, pas une image inventée. **Aucun remplacement nécessaire** au sens de la règle « doit venir de maya-archive ».

Rendu technique (`InteractiveMediaFrame.jsx:313-318`) : `object-fit: contain`, `object-position: center`, `absolute inset-0` dans un conteneur carré `min(86vw, 560px)` (`aspect-ratio: 1/1`), opacité pilotée par le state `status` (visible uniquement à l'état "image", fondu 500ms vers/depuis la vidéo).

**Point distinct à noter** : un fichier `residence-flower-bee-static.jpg` (72 850 o, daté du 8 juillet, absent de l'archive) traîne dans le même dossier sans être référencé nulle part dans `src/`. Ce n'est pas l'image actuellement affichée. Comme il n'est pas dans l'archive, il tombe dans votre clause d'exception — mais comme il est aussi inutilisé, je recommande de clarifier avec vous s'il doit être supprimé ou s'il a un usage prévu, plutôt que de le supprimer arbitrairement.

**IMAGE FLEUR À VALIDER** : `public/images/residence-images/flower.png` — **validée d'office** (identique à l'archive). Rien à remplacer sauf avis contraire.

**Statut** : ✅ Pas de correction nécessaire (sous réserve de votre confirmation sur `residence-flower-bee-static.jpg`).

---

## 3. Menu mobile — bouton de fermeture

**Fichier** : `src/components/layout/MobileMenu.jsx`

Fait notable : **il n'existe pas de bouton "X" séparé**. Le même bouton (burger ↔ croix) sert à ouvrir et fermer, via le composant `BurgerDrop` (lignes 12-55) qui anime 3 états superposés par opacité (barres → goutte → croix), pas un morphing SVG.

- Taille du bouton conteneur : `h-[14px] w-[14px]` (14×14px), cercle, `border-[#d9a35f]/80`, `bg-black/85`
- Zone tactile = exactement la taille visuelle, **aucun padding pour élargir la hit-area** — bien en dessous du minimum recommandé (~44×44px, WCAG 2.5.5)
- Croix elle-même : 2 barres de 8×1px en rotation ±45°, couleur `#d9a35f`
- Position : `fixed right-[5.67px] top-[14.67px] z-[120]`, masqué ≥1025px

**Cause du problème rapporté** : le bouton entier (visuel + zone cliquable) mesure 14px — bien en dessous de ce qui est confortable au doigt, et visuellement discret au point d'être difficile à repérer.

**Correction prévue** : agrandir le cercle conteneur (~28px, soit ×2 comme demandé) tout en gardant la croix interne fine (augmenter légèrement les barres, ex. 10-11px au lieu de 8px, pas ×2 sur la croix elle-même pour rester élégant), et ajouter du padding invisible si besoin pour rapprocher la zone tactile réelle de 40-44px sans agrandir le rendu visuel au-delà du raisonnable.
**Risque de régression** : faible — composant isolé, juste des valeurs Tailwind arbitraires à ajuster ; à revérifier à 320/360/375/390/430px comme demandé.
**Statut** : ⏳ Non implémenté.

---

## 4. Menu mobile — fond du panneau

**Fichier** : `src/components/layout/MobileMenu.jsx` (ligne 280)

Fond actuel : `bg-[linear-gradient(180deg,rgba(8,6,3,0.98)_0%,rgba(12,9,5,0.97)_42%,rgba(18,13,7,0.96)_100%)]` — dégradé noir/brun très sombre, 96-98% d'opacité, **déjà quasi-opaque, pas de vrai glassmorphism sur le panneau lui-même** (le `backdrop-blur` est uniquement sur l'overlay derrière, `bg-black/80 backdrop-blur-[1.5px]`, ligne 231-232).

Bordure dorée fine (`border-[#d9a35f]/18`), ombre portée dorée douce, brillance interne animée décorative.

**Constat** : le fond semble déjà conforme à la demande (noir profond, pas de gris visible, pas de transparence excessive, pas de glassmorphism sur le panneau). Points à vérifier/durcir plutôt qu'à refaire :
- **Aucun style `:focus`/`:focus-visible` codé** dans ce fichier — accessibilité clavier absente sur les liens du menu.
- Pas de style "lien actif" (page courante) — aucune comparaison avec le `pathname`.
- Séparateurs dorés verticaux uniquement sur le 1er et 5e item (pas systématiques) — c'est un choix de composition, pas un bug en soi.
- Switcher de langue **n'est pas dans ce panneau** — il est dans `Header.jsx` (toujours visible, hors burger).

**Correction prévue** : ajouter des états `focus-visible` cohérents avec la charte (contour doré fin), et un indicateur de lien actif discret. Ne pas toucher au fond (déjà conforme).
**Risque de régression** : faible.
**Statut** : ⏳ Non implémenté (le fond lui-même ne nécessite probablement pas de changement — à confirmer visuellement avec vous avant d'y toucher).

---

## 5. Page maintenance — abeille absente au lancement

**Fichier** : `src/app/maintenance/page.js`

Il y a **deux abeilles distinctes** dans ce fichier, à ne pas confondre :

1. **Icône statique du bouton** (`golden-bee-crisp.png`, ligne 1162, visible quand `beeStage === 0`) — audit complet effectué : pas de `useEffect`/mounted-state bloquant, pas d'`animation-delay`, aucune dépendance `window`/`document` hors `useEffect`/handlers, fichier confirmé présent sur disque (`public/images/bee/golden-bee-crisp.png`, 37 827 o). **Rien d'anormal identifié dans le code pour cette icône** — elle devrait s'afficher dès le premier rendu.

2. **Abeille volante** (`golden-bee.png`, ligne 1073, pilotée par l'état `landingBee.visible` et la séquence `runBeeSequence()`) — **celle-ci n'a pas encore été auditée en profondeur** sur son déclenchement initial (timing du premier `runBeeSequence()`, conditions de montage, éventuelle dépendance à une interaction utilisateur avant le premier vol). C'est très probablement celle-ci que vous voyez « absente au lancement », pas l'icône du bouton.

**Ne pas conclure prématurément que le fichier image est en cause** : les deux fichiers (`golden-bee-crisp.png` et `golden-bee.png`) existent bien sur le disque local. Reste à vérifier :
- si `runBeeSequence()` se déclenche automatiquement au montage ou seulement après une interaction ;
- le comportement réel après un `npm run build` + `next start` (pas seulement `next dev`, qui masque parfois des soucis d'hydratation) ;
- si le problème rapporté est spécifiquement sur le **site déployé** (auquel cas : cache navigateur/CDN sur un ancien build, cf. le pattern déjà rencontré cette session sur `/residence` où un serveur de dev servait un bundle CSS périmé) plutôt qu'un bug de code.

**Correction prévue** : investigation ciblée du déclenchement de `runBeeSequence()` (Phase B), avant toute modification.
**Risque de régression** : à évaluer une fois la cause confirmée.
**Statut** : ⏳ Audit partiel — investigation complémentaire nécessaire avant correction (voir Phase B).

---

## 6. Textes — passages à la ligne

Audit sur 9 pages. Constat transversal : **aucune des pages auditées ne force de coupure dans son `<h1>`** via `<br/>` codé en dur — le texte des titres wrap naturellement selon la largeur du conteneur. Les `<br/>` existants sont uniquement dans des blocs de paragraphes (`t.bloc1`, `t.poem`, etc.), générés dynamiquement via `.map()` sur des tableaux de lignes définis dans les traductions — pas un problème de composition figée en dur pour le français.

Détail par page :

| Page | Titre | Constat |
|---|---|---|
| Résidence | *(aucun `<h1>`, logo image)* | Pas de titre texte — non concerné |
| Élégance & Origines | *(aucun `<h1>`)* | Paragraphes avec retours ligne via données, pas de titre principal |
| Signature du Terroir | `<h1 className="idx-title">` | Texte brut, `clamp(16px,4.32vw,30.4px)`, wrap naturel, pas de `ch`/`text-wrap` |
| Pièce de Collection | `<h1 className="pc-title">` | Idem structure |
| "Accès Privé" | ⚠️ **Le libellé "Accès Privé" pointe en réalité vers `/correspondance-privee`**, pas vers `/remise-internationale` (dont le vrai titre est *"Remise Internationale Haute Attention"*) — à ne pas confondre dans les corrections à venir | Wrap naturel |
| Héritage | *(aucun `<h1>`)* | Paragraphes + liste, pas de titre principal |
| Exigence | `<h1 className="idx-title">` | Idem Signature du Terroir |
| Correspondance Privée | `<h1 className="cpv-hero-title">` en 2 `<span className="cpv-block">` | Séparation contrôlée par 2 blocs distincts (pas de `<br/>` littéral) |
| Maintenance | *(le seul `<h1>` du fichier est en fait le badge logo, pas un titre de page)* | Textes de contenu dans un objet `texts` local, indépendant de `translations.js` |

**Point structurel plus important que les retours à la ligne** : **3 pages sur 9 n'ont aucun `<h1>`** (Résidence, Élégance & Origines, Héritage) — c'est un vrai problème SEO/sémantique (voir aussi section SEO, point 9), indépendant de la question de composition graphique du texte.

**Correction prévue** : plutôt que d'ajouter des `<br/>` arbitraires, évaluer au cas par cas (avec captures desktop/mobile) si certains titres bénéficieraient de `text-wrap: pretty` (déjà sans risque i18n, contrairement à des `<br/>` figés) et proposer un `<h1>` sémantique (visuellement discret si besoin) sur les 3 pages qui n'en ont pas.
**Risque de régression** : faible pour `text-wrap: pretty` (dégradation gracieuse), à valider visuellement langue par langue pour tout ajout de `<h1>`.
**Statut** : ⏳ Non implémenté — nécessite validation visuelle par page avant d'agir (voir Phase C).

---

## 7. Admin — bouton maintenance sans effet (BUG PRIORITAIRE)

**Cause exacte identifiée** — architecture en 3 couches :

1. **`data/maintenance.json`** : `{ "enabled": false, "extraPaths": [] }` — état persistant sur disque.
2. **API `src/app/api/admin/maintenance/route.js`** : le `POST` authentifie via cookie `maya-admin`, écrit réellement le fichier (`fs.writeFileSync`, via `src/lib/maintenance.js::setMaintenanceState`), **relit le fichier après écriture** (`getMaintenanceState()`) pour construire la réponse — donc l'API elle-même est correcte et honnête (pas de faux succès si l'écriture échoue, `ok` conditionné par le retour de `writeFileSync`).
3. **`middleware.js`** : tourne en **Edge Runtime**, où `fs` n'est pas disponible. Il **ne lit jamais `maintenance.json`**. Il se base uniquement sur un **cookie `maya-maintenance`**, posé par la réponse de l'API (`applyMaintenanceCookie`) — donc uniquement sur le navigateur de la personne qui a cliqué le bouton dans `/admin`.

```js
// middleware.js ~ligne 96-98
const maintenanceCookieVal = request.cookies.get("maya-maintenance")?.value;
if (maintenanceCookieVal && maintenanceCookieVal !== "0") { ... }
```

**Conséquence concrète** : un visiteur normal qui n'a **jamais visité `/admin`** n'a jamais eu ce cookie posé sur son navigateur. Pour lui, la condition `maintenanceCookieVal && ...` est toujours fausse (cookie absent) → **il n'est jamais redirigé vers `/maintenance`, quel que soit l'état réel de `maintenance.json`**. Le bouton semble "sans effet" parce qu'il *fonctionne bel et bien* pour le navigateur de l'admin (qui a le cookie), mais **n'a aucun effet sur les vrais visiteurs** — ce qui correspond exactement au symptôme rapporté.

Second point (mineur mais réel) : le cookie est réglé avec `maxAge: 60 * 60 * 24 * 365` (1 an) alors qu'un commentaire dans le code indique « cookie de session, expire à la fermeture du navigateur » — incohérence entre le commentaire et le comportement réel.

**Correction prévue** (à valider avec vous avant implémentation, car cela touche à l'architecture middleware) :
- Passer `middleware.js` en runtime Node.js (`export const runtime = "nodejs"`, supporté par les versions récentes de Next.js) pour lire `data/maintenance.json` directement via `fs` à chaque requête, pour **tous** les visiteurs — pas seulement ceux ayant le cookie admin.
- Vérifier que le Passenger/Node.js d'O2Switch supporte ce mode de middleware (sinon, alternative : endpoint interne lu à chaque requête, avec cache court en mémoire pour éviter une lecture disque par requête).
- Conserver le cookie `maya-maintenance` uniquement comme **mécanisme de bypass admin** (pas comme source de vérité pour bloquer les autres visiteurs) — corriger aussi `maxAge` pour correspondre au commentaire, ou corriger le commentaire.
- Documenter la limite O2Switch : si un redémarrage Passenger (`touch tmp/restart.txt`) est réellement nécessaire pour qu'un changement de fichier soit pris en compte selon le runtime choisi, l'écrire noir sur blanc plutôt que de le supposer.

**Risque de régression** : **moyen** — modifie le comportement du middleware pour toutes les requêtes du site, à tester soigneusement avant déploiement (activer/désactiver la maintenance et vérifier le comportement sur un navigateur *sans* le cookie admin).
**Statut** : ⏳ Cause identifiée, correction à valider puis implémenter en Phase B (bug prioritaire).

---

## 8. Email `contact@mayalabdel.com`

**Formulaire** : `src/app/correspondance-privee/page.js` → `POST /api/contact` (FormData, honeypot anti-spam côté client).

**API** : `src/app/api/contact/route.js` — utilise **nodemailer**. Variables lues : `SMTP_HOST`, `SMTP_PORT` (défaut 587), `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `CONTACT_EMAIL` (défaut `contact@mayalabdel.com`), `NEXT_PUBLIC_BASE_URL` (défaut `localhost:3000`, **non documentée dans `.env.local.example`**).

Si `SMTP_HOST` absent → simulation : email uniquement journalisé dans `data/sent-emails.log`, aucun envoi réel.

**Bug fonctionnel identifié (fire-and-forget)** : la réponse HTTP `{ ok: true }` est renvoyée **avant** que `transporter.sendMail(...)` ne soit résolu. Si le SMTP échoue, l'erreur est journalisée côté serveur (`data/email-errors.log`) mais **l'utilisateur voit toujours un succès** côté formulaire — contraire à l'exigence explicite du brief (« ne jamais afficher un succès si l'envoi a échoué »).

`.env.local.example` actuel contient déjà une section SMTP structurée (`CONTACT_EMAIL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`) — proche de ce qui est demandé, mais avec des noms légèrement différents du brief (`SMTP_PASS` au lieu de `SMTP_PASSWORD`, pas de `SMTP_FROM_EMAIL`/`CONTACT_FROM_EMAIL` distinct de `SMTP_USER`).

Note : `.env.local.example` précise déjà que `contact@mayalabdel.com` est l'adresse publique affichée mais que la livraison actuelle se fait sur `mayalabdel@gmail.com` — cohérent avec le besoin de préparer proprement `contact@mayalabdel.com` sans prétendre le configurer côté Gmail/O2Switch à distance.

**Correction prévue** :
- Faire attendre `sendMail` avant de répondre (ou au minimum, capturer l'échec et renvoyer un statut d'erreur exploitable par le formulaire) — sans bloquer indéfiniment (timeout raisonnable).
- Compléter `.env.local.example` avec `NEXT_PUBLIC_BASE_URL` (actuellement lue mais non documentée) et clarifier le nommage vs le brief.
- Créer `docs/EMAIL-CONFIGURATION.md` (guide o2switch/SMTP/Gmail, sans mot de passe réel).
**Risque de régression** : faible à moyen (changer le fire-and-forget en attente change le temps de réponse perçu du formulaire ; à mesurer).
**Statut** : ⏳ Non implémenté.

---

## 9. Vidéos — audit complet

Voir `docs/VIDEO-AUDIT.md` (à créer séparément) pour le tableau détaillé. Résumé des points saillants :

- **9 fichiers vidéo** dans `public/images/videos/`, de 777 Ko (`bee-flying-over-flower-black-bg.mp4`) à **73,9 Mo** (`endemic-black-bee.mp4`).
- **3 fichiers vidéo présents mais jamais référencés dans le code** : `bee-flying-down.mp4`, `bee-flying-over-flower-black-bg.mp4`, `moving-flower-attracting-bee.mp4` — poids mort dans `public/` (~4 Mo cumulés), candidats à suppression après confirmation qu'ils sont bien inutilisés.
- `InteractiveMediaFrame.jsx` (résidence) : `muted` + `playsInline` + `preload="auto"` corrects, **pas de `poster`** — rectangle noir/transparent possible avant le premier `play()`.
- `VideoModal.jsx` (utilisé sur 7 pages) : `autoPlay` + `playsInline`, **pas de `muted`**, **pas de `poster`**, **pas de `preload` explicite**. Le fichier le plus lourd du site (`endemic-black-bee.mp4`, 73,9 Mo) est chargé en `autoPlay` sans `muted` sur 2 pages (`heritage`, `elegance-origines`) — risque de blocage d'autoplay par le navigateur (Chrome/Safari bloquent l'autoplay avec son sans interaction utilisateur préalable) et poids important pour une ouverture de modale.

**Statut** : ⏳ Tableau détaillé à produire (`docs/VIDEO-AUDIT.md`), corrections en Phase B/C.

---

## 10. Direction artistique — effets à réviser

*Section à compléter en Phase D* — nécessite une revue visuelle page par page (pas uniquement du code) pour lister les effets jugés excessifs. Premier constat de code, à confirmer visuellement : le menu mobile a 3 générations superposées de commentaires/keyframes (« MENU MOBILE LUXE », « MENU MOBILE PREMIUM FINAL », animations `mayaBeamOne/Two/Three`, `mayaGlowFloat`, `mayaPanelSoftShine`, `mayaPanelEnter`, `mayaSubMenuEnter`, `mayaBeamFloat`, `mayaBeamFloat2`) — plusieurs itérations historiques coexistent dans `globals.css`, ce qui mérite un nettoyage/harmonisation même si le rendu final est correct.

---

## Résumé des statuts

| # | Sujet | Cause identifiée ? | Correction implémentée ? |
|---|---|---|---|
| 1 | Goutte de miel | ✅ Oui (source moins détaillée que l'archive) | ❌ Non |
| 2 | Fleur | ✅ Oui (déjà conforme, = archive) | N/A — rien à corriger |
| 3 | Menu mobile X | ✅ Oui (14px, pas de hit-area) | ❌ Non |
| 4 | Fond menu mobile | ✅ Oui (déjà conforme) | N/A probable — à confirmer avec vous |
| 5 | Abeille maintenance | ⚠️ Partiel (icône saine, abeille volante non encore auditée) | ❌ Non |
| 6 | Typographie | ✅ Oui (pas de `<br/>` en dur dans les `<h1>`, mais 3 pages sans `<h1>`) | ❌ Non |
| 7 | Admin maintenance | ✅ Oui (cookie côté admin seulement, middleware ne lit jamais le JSON) | ❌ Non |
| 8 | Email | ✅ Oui (fire-and-forget, faux succès possible) | ❌ Non |
| 9 | Vidéos | ✅ Oui (posters manquants, fichiers orphelins, poids) | ❌ Non |
| 10 | Direction artistique | ⏳ À compléter (revue visuelle requise) | ❌ Non |

**Prochaine étape proposée** : votre feu vert pour passer en Phase B (bugs fonctionnels prioritaires : admin maintenance, abeille volante, vidéos) — en particulier le point 7, qui implique de changer le runtime du middleware, mérite votre confirmation avant implémentation vu son risque de régression modéré.
