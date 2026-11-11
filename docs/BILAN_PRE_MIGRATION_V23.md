# Bilan pré-migration V23 — Maya l'Abdel®

**Audit en lecture seule du 9 septembre 2026.**
Dépôt `maya-labdel-refonte-v1`, branche `develop`, application `frontend/maya-front-next`.
Aucun fichier du projet n'a été modifié, aucun ZIP créé, aucune action serveur exécutée.
Seul ce document a été écrit.

Documents lus : `PASSATION-CODEX-ANALYSES.md`, `EXPLICATION_ETAPES_IA.md`,
`RAPPORT-COMPLET-AUDIT-SECURITE-CHATGPT-2026-09-06.md`, `DEPLOIEMENT_O2SWITCH.md`,
`update-mayalabdel-v22-LISEZMOI.md`. Pas de `README.md` à la racine du dépôt.

> **Mise à jour du 9 septembre 2026 (2ᵉ passe) — corrections B1 à B5 appliquées.**
> L'audit initial ci-dessous reste valable ; cette section en donne l'état après correction.
>
> | Point | État | Détail |
> |---|---|---|
> | **B1** — archive de 7,98 Go | ✅ **Supprimée** | Fichier `C:\Users\damou\Downloads\update-mayalabdel-v23.zip` effacé le 9 septembre 2026 sur accord explicite du client, après contrôle d'identité par taille exacte (7 983 153 761 octets). Aucun autre zip touché. Nouvelle procédure de packaging définie (§11), procédure serveur réécrite en `rsync` (B5). |
> | **B2** — `propolis.png` | ✅ **Corrigé** | **9,09 Mo → 295 Ko (−96,8 %)**. 4000×4000 RGBA → 900×900 RGB. Écart visuel à la taille d'affichage : RMSE 0,94/255, soit 0,37 %. |
> | **B2bis** — `flower-new.png` | ✅ **Corrigé** | **7,11 Mo → 309 Ko (−95,8 %)**. 3522×4917 RGBA → 1100×1536 RGB. RMSE 1,12/255 à 490 px, soit 0,44 %. Nom, format et référence inchangés. |
> | **B3** — `public/uploads/products/` | ✅ **Exclu** | Retiré du manifeste ; ajouté aux exclusions `rsync` et à la liste des chemins à préserver en production. |
> | **B4** — `flower.png` | ✅ **Exclu** | Zéro référence confirmée dans tout le frontend. **Fichier conservé sur disque**, simplement hors du patch. |
> | **B5** — doc o2switch | ✅ **Réécrite** | `middleware.js` → `src/proxy.js` ; `rm -rf src public` supprimé ; procédure `rsync` avec exclusions et `--dry-run` obligatoire. |
> | **B6** — montée Next 16.3.4 | ⏸️ **Reporté en V24** | Décision du client : ne pas mélanger migration fonctionnelle et montée de dépendance sensible. V23 livrée sur Next 16.2.7, comme la production actuelle. |
>
> **Contrôles après correction :** `npm run build -- --webpack` → **exit 0, 132/132 pages**,
> ligne `ƒ Proxy (Middleware)` présente. `npx tsc --noEmit` → **exit 0**.
>
> **Taille estimée du futur ZIP : ~2,8 Mo** (40 fichiers), contre 7 983 153 761 octets pour
> l'archive du 6 septembre — un facteur **2 850**.
>
> Les deux images qui pesaient à elles seules 16,2 Mo en pèsent maintenant 604 Ko. Aucune
> décision ne reste ouverte : le projet est prêt à ce que le ZIP soit fabriqué.

---

## 1. Résumé exécutif

**Le code est prêt. L'archive ne l'est pas.**

Le build passe (132/132 pages, exit 0), TypeScript passe (exit 0), l'admin est complet,
les analyses biologiques sont terminées **étapes 1 ET 2** (l'étape 2 était annoncée comme
restante dans la passation du 5 septembre : elle a été faite depuis), le SEO multilingue
est en place sur les 18 routes publiques.

**La cause de l'échec de migration est identifiée.** Un fichier
`C:\Users\damou\Downloads\update-mayalabdel-v23.zip` existe déjà, daté du 6 septembre
20:34. Il pèse **7 983 153 761 octets — 7,98 Go**, contient 1 207 entrées, dont
**13 anciennes archives ZIP imbriquées** (v8 à v22, ~4,5 Go à elles seules) et les quatre
dossiers obsolètes `_deploy_v15` à `_deploy_v18` (2,1 Go). Ce n'est pas un problème
réseau : aucun upload cPanel n'aboutit avec 8 Go.

Le patch réellement nécessaire fait **42 fichiers, ~35 Mo bruts** — et tombe à ~8-10 Mo
une fois les quatre exclusions de la section 13 appliquées.

**Décision : ne pas migrer en l'état.** Quatre points sont à traiter avant de fabriquer le
ZIP ; ils sont courts (une heure environ) et listés en section 13.

| Domaine | État | Verdict |
|---|---|---|
| Build webpack `--webpack` | exit 0, 132/132 pages | ✅ |
| TypeScript `tsc --noEmit` | exit 0 | ✅ |
| Admin / gestion / formulaire | complet, 8 sections | ✅ |
| Analyses biologiques étapes 1+2 | livrées et montées | ✅ |
| SEO metadata / hreflang / sitemap | complet, 18 routes × 6 langues | ✅ |
| Assets référencés | 51/51 présents, 0 cassé | ✅ |
| Archive V23 existante | 7,98 Go, inutilisable | 🔴 bloquant |
| `propolis.png` | 38 Ko → 9,5 Mo (× 250) | 🔴 bloquant |
| Périmètre du ZIP | `uploads/` + `flower.png` à exclure | 🔴 bloquant |
| `npm audit` production | 6 vulnérabilités, 1 critique (Next 16.2.7) | 🟠 arbitrage |
| Doc o2switch | parle encore de `middleware.js` (renommé `src/proxy.js`) | 🟠 à corriger |
| Sécurité P0 du 6 septembre | aucune corrigée | 🟡 dette, déjà en prod |
| ESLint `src` | 13 erreurs, 35 avertissements | 🟡 non bloquant |

---

## 2. État Git

**Branche : `develop`.** Branches présentes : `develop`, `master`,
`feature/global-language-switcher-maintenance`. Rien n'est committé depuis `3a22854`.

Derniers commits :

```
3a22854 docs(ai): initialize MAHP multi-agent handoff protocol
eb52048 feat(v22): traductions verifiees, codes clients en modale, menu mobile fiabilise
8652872 release: prepare Maya Labdel v21
b1ee96e release: finalize Maya Labdel v20 production   <- version EN LIGNE
6c6c91d fix(i18n): reduction CJK effective sur tout le site + 2 bugs bloquants
```

**44 entrées dans `git status`** : 22 fichiers modifiés, 22 non suivis.
`git diff --stat` : 1 134 insertions, 60 suppressions sur 22 fichiers.

### Fichiers modifiés (suivis)

Analyses et CMS : `cms/types/product.ts` (+90), `cms/mock/productsRepository.ts` (+91),
`cms/mock/accessCodesRepository.ts` (+39), `cms/services/accessCodeService.ts` (+21),
`cms/services/productService.ts` (+4), `cms/components/ProductForm/ProductForm.tsx` (+21),
`ProductForm/formStyles.ts` (+63), `ProductList.tsx` (+92), `AccessCodeManager.tsx` (+168).

Admin : `app/admin/gestion/ProduitsGestion.tsx` (+97), `app/admin/layout.js` (+12),
`api/admin/products/[id]/route.ts` (+2), `api/admin/products/[id]/access-codes/route.ts` (+21).

Public : `app/[locale]/elegance-origines/page.js`, `app/[locale]/residence/page.js`,
`app/[locale]/layout.js`, `app/[locale]/signature-du-terroir/propolis-originelle/page.js`,
`app/layout.js`, `app/globals.css` (+139).

Données / binaires : `data/sent-emails.log` (+2), `public/images/propolis-images/propolis.png`
(**38 257 → 9 532 539 octets**).

### Fichiers non suivis

Code à livrer : `ProductForm/AnalysesSection.tsx`, `ProductViewModal.tsx`,
`cms/data/analysisParameters.ts`, `cms/mock/productNotesRepository.ts`,
`components/layout/BackButton.jsx`, `lib/rateLimit.js`,
`api/admin/products/[id]/note/`, `api/admin/products/[id]/send/`, `api/admin/products/bulk/`.

Assets : `residence-images/flower-new.png` (7,3 Mo), `reunion-island-logo-new.png` (926 Ko),
`logo-reunion-island-extrait.png` (152 Ko).

**À ne pas livrer** : `data/products.json`, `data/product-access-codes.json`,
`data/product-admin-notes.json`, `public/uploads/products/` (7,4 Mo — image de test locale),
`output/`, `v21_patch/`, `update-mayalabdel-v21-prod-patch-final.zip` (7,6 Mo).

### Risques Git avant migration

1. **`data/admin-credentials.json` est suivi par Git** — il contient le hash du mot de passe
   administrateur. Il figure dans `git ls-files`. Idem `data/eurofins-clients.json`,
   `eurofins-prospects.json`, `eurofins-products.json`, `reset-tokens.json` et
   `sent-emails.log` (nom, adresse et corps de message des visiteurs). C'est le point SEC-05
   du rapport du 6 septembre, **toujours ouvert**. L'historique conserve ces fichiers même
   si on les retire maintenant.
2. `backend/maya-back-symfony/.env.dev` est suivi — à contrôler avant toute publication du dépôt.
3. `.gitignore` couvre bien `.env`, `.env.local`, `node_modules/`, `.next/`, `out/`.
   Il ne couvre **pas** les JSON métier ajoutés depuis (`products.json`,
   `product-access-codes.json`, `product-admin-notes.json`) — ils sont simplement
   non suivis, donc un `git add -A` les committerait.
4. L'historique contient des commits de sauvegarde automatique qui ont capturé `data/`.

**Aucun de ces points ne bloque la migration** (le ZIP n'emporte pas `data/`), mais ils
bloquent toute publication du dépôt et doivent être traités séparément.

---

## 3. Build et TypeScript

### Commande exécutée

```bash
cd frontend/maya-front-next
NEXT_TELEMETRY_DISABLED=1 npm run build -- --webpack
```

### Résultat : **succès, exit 0**

```
▲ Next.js 16.2.7 (webpack)
- Environments: .env.local
- Experiments (use with caution):
  · cpus: 1
✓ Compiled successfully in 7.2s
  Running TypeScript ... Finished TypeScript in 12.8s
✓ Generating static pages using 1 worker (132/132) in 6.8s
ƒ Proxy (Middleware)
```

**132/132 pages**, contre 131 lors de la livraison v22 : la page gagnée est
`/[locale]/signature-du-terroir/propolis-originelle`, cohérente avec les modifications
en cours. Aucune erreur, aucun avertissement de compilation.

Le bandeau `ƒ Proxy (Middleware)` confirme que `src/proxy.js` est bien pris en compte —
c'était le bug silencieux de Next 16 (fichier ignoré quand il s'appelait `middleware.js`).

### TypeScript

```bash
npx tsc --noEmit    # exit 0, aucune erreur
```

### `next.config.mjs`

La configuration o2switch obligatoire est **présente et intacte** :

```js
experimental: {
  cpus: 1,
  workerThreads: false,
}
```

Deux redirections permanentes également présentes :
`/exigence/analyses-eurofins → /acces-analyses-eurofins` et `/gestion → /admin/gestion`.

### ESLint

| Périmètre | Erreurs | Avertissements |
|---|---|---|
| Projet entier (avec `_deploy_v15..v18`) | 65 | 168 |
| `src` seul (code actif) | **13** | **35** |

Détail sur `src` : 5 × apostrophes JSX non échappées, 4 × `setState` synchrone dans un
effet, 2 × `<a>` au lieu de `<Link>`, 2 × `Date.now()` en rendu ; 32 des 35 avertissements
sont des `<img>` au lieu de `next/image`.

**Aucune n'empêche le build** — Next 16 ne lance plus ESLint pendant `next build`.
Chiffres identiques à ceux du 6 septembre : aucune régression, aucune correction non plus.

### `npm audit --omit=dev` — **changement depuis le 6 septembre**

Le rapport du 6 septembre indiquait « 0 vulnérabilité connue ». Ce n'est plus le cas :
**6 vulnérabilités (1 critique, 4 hautes, 1 modérée)**.

| Sévérité | Paquet | Correctif |
|---|---|---|
| **CRITIQUE** | `next` 16.2.7 | `next@16.3.4` — **non semver-major** |
| Haute | `postcss` (via next) | idem |
| Haute | `sharp` (via next) | idem |
| Haute | `nanoid` | disponible |
| Haute | `nodemailer` ≤ 9.1.0 | `nodemailer@10.0.1` — semver-major |
| Modérée | `baseline-browser-mapping` | disponible |

L'avis critique sur Next regroupe 11 CVE. Analyse d'exposition réelle pour ce site :

- *RCE non authentifiée sur serveurs hébergés sous Windows* — **non applicable**, o2switch est Linux.
- *Contournement Middleware/Proxy avec Turbopack et locale unique* — **non applicable** :
  build webpack imposé, et 6 locales.
- *RCE non authentifiée dans l'API d'optimisation d'images via fichiers AVIF* —
  **applicable**. `next/image` n'est utilisé nulle part dans `src` (vérifié : la seule
  occurrence de la chaîne « next/image » est le matcher de `src/proxy.js`), mais l'endpoint
  `/_next/image` reste servi par Next indépendamment de son usage.
- *SSRF dans les rewrites / Server Actions sur serveur custom* — surface réduite
  (pas de Server Actions, pas de rewrites vers hôte contrôlable), mais `server.js` est
  bien un serveur custom.

**Recommandation : arbitrage à faire avant le ZIP.** `next@16.3.4` est un incrément mineur ;
la mise à jour est faisable mais impose de rejouer le build complet et de retester le proxy
(maintenance, locales, session admin) — ce n'est pas un changement à glisser dans une
livraison sans validation. Deux options honnêtes :

- **A (prudente, recommandée)** — livrer V23 sur 16.2.7 comme la prod actuelle, puis traiter
  la montée de version comme une livraison V24 dédiée avec sa propre campagne de tests.
- **B** — monter à 16.3.4 maintenant, rebuild, retest complet du proxy, puis livrer.

Ne pas lancer `npm audit fix --force` : la doc o2switch l'interdit explicitement, et
`nodemailer@10` est un saut majeur qui toucherait l'envoi des codes clients.

---

## 4. Bilan frontend public

### Pages

Les 18 routes publiques sont routées par locale sous `src/app/[locale]/**` et générées
pour les 6 langues (`fr`, `en`, `ar`, `zh`, `ja`, `ko`, défaut `fr`, préfixe `as-needed`).
Toutes apparaissent dans la sortie de build.

| Route | Build | Metadata | Sitemap |
|---|---|---|---|
| `/` (réexporte `residence`) | ✅ | ✅ | ✅ prio 1.0 |
| `/residence` | ✅ | ✅ | ✅ |
| `/elegance-origines` | ✅ | ✅ | ✅ 0.8 |
| `/heritage` | ✅ | ✅ | ✅ 0.8 |
| `/signature-du-terroir` + 4 sous-pages | ✅ | ✅ | ✅ |
| `/exigence` + 3 sous-pages | ✅ | ✅ | ✅ |
| `/recherches-apicoles` | ✅ | ✅ | ✅ 0.6 |
| `/correspondance-privee` | ✅ | ✅ | ✅ 0.6 |
| `/acces-analyses-eurofins` | ✅ | ✅ | ✅ 0.5 |
| `/remise-internationale`, `/cgv`, `/mentions-legales` | ✅ | ✅ | ✅ |
| `/entree-residence` | ✅ | noindex, hors sitemap | volontairement exclu |

### Assets — vérification automatique des liens

Un balayage de toutes les références `/images/…`, `/videos/…`, `/audio/…`, `/fonts/…`,
`/docs/…`, `/sound-design/…`, `/uploads/…` présentes dans `src` a été effectué :
**52 références uniques, 51 fichiers présents, 0 manquant**. (La 52ᵉ est le littéral
gabarit `/uploads/products/${fileName}` de `fileStorage.ts`, faux positif.)

**Aucun asset cassé. Aucune image, vidéo ou piste audio manquante.**

Assets nommés par le client :

| Fichier | Poids | Utilisé ? |
|---|---|---|
| `residence-images/flower-new.png` | **7 279 Ko** | ✅ `residence/page.js:255` |
| `residence-images/flower.png` | 7 527 Ko | ❌ plus référencé (remplacé) |
| `residence-images/reunion-island-logo-new.png` | 926 Ko | ❌ non référencé |
| `residence-images/logo-reunion-island-extrait.png` | 152 Ko | ❌ non référencé |
| `residence-images/logo-texte-…-sans-bg.png` | 45 Ko | ❌ non référencé |
| `entree-residence/reunion-island-logo-style.png` | 1 039 Ko | ✅ (logo bas de hero) |
| `elegance-origines-images/endemic-black-bee-logo.png` | 14 Ko | ✅ `elegance-origines/page.js:168` |
| `honey-comb/honey-web.png` | — | ✅ maintenance + `LuxuryTextModal` |
| `bee/honey-hexagons.png` | 2 949 Ko | ✅ |

Le logo « Reunion Island » de la page Résidence est rendu en CSS
(`background-image: url("/images/residence-images/logo-centre-hero.png")` et
`.rf-logo-line--reunion`), pas par une balise `<img>` — c'est pour cela qu'un `grep` sur
`reunion-island-logo-new` ne le trouve pas : **ce fichier de 926 Ko n'est branché nulle part.**

### Assets lourds

```
146,2 Mo  public/videos/reunion-island-landscapes-v5.mp4                          ❌ non référencé
144,6 Mo  public/images/videos/reunion-island-landscapes-v3-sound-designed.mp4     ❌
144,5 Mo  public/images/videos/reunion-island-landscapes-v3-sound-on.mp4           ❌
141,9 Mo  public/videos/reunion-island-landscapes-v3-sound-off.mp4                 ❌
141,9 Mo  public/videos/reunion-island-landscapes-v2.mp4                           ❌
134,4 Mo  public/videos/reunion-island-pristine-landscapes.mp4        ✅ UTILISÉE (gitignorée)
 73,9 Mo  public/videos/endemic-black-bee.mp4                                      ✅
 37,8 Mo  public/sound-design/… (2 × .wav)                                         ❌
  9,1 Mo  public/images/propolis-images/propolis.png                    ✅ UTILISÉE
  7,4 Mo  public/uploads/products/84feffda-….png                        donnée locale
  7,4 Mo  public/images/residence-images/flower.png                                ❌
  7,1 Mo  public/images/residence-images/flower-new.png                 ✅ UTILISÉE
```

`public/` pèse **1,2 Go** au total, dont environ **700 Mo de vidéos et de sons jamais
référencés**. Ces fichiers n'ont aucune raison d'entrer dans un ZIP de mise à jour.

### Problèmes frontend à corriger avant migration

1. **`propolis.png` : 38 Ko → 9,5 Mo.** L'image est affichée sur
   `/signature-du-terroir/propolis-originelle` (ligne 130). Un facteur 250 sur une page
   publique, pour un public en partie mobile et hors métropole. C'est le seul problème
   frontend réellement bloquant : il part dans le patch V23.
2. **`flower-new.png` : 7,3 Mo** pour un affichage largement inférieur à 1 000 px.
   Le rapport du 6 septembre signalait déjà `flower.png` à 7,4 Mo : le fichier a été
   remplacé, pas allégé.
3. `flower.png` (7,5 Mo) n'est plus utilisée mais reste sur disque et figure dans le
   diff depuis v20 — à ne pas embarquer.

### Responsive et menu mobile

Le travail v22 sur le menu mobile est présent dans `MobileMenu.jsx` (animation
alvéoles/faisceau, verrou anti-double-activation via `RAPID_ACTIVATION_INTERVAL`).
Le fichier porte 2 des 13 erreurs ESLint de `src` (`setState` dans un effet ligne 16,
`Date.now()` en rendu ligne 112) — comportement fonctionnel, dette de propreté React.

`[locale]/layout.js` porte le correctif documenté du `min-h-screen` retiré de `<main>`
(footer qui décollait sur les pages courtes en mobile) et le `dir="rtl"` pour l'arabe.

**Ces points ne se vérifient pas par lecture de code** : navigation desktop/mobile, effet
du menu, bouton vidéo Élégance & Origines et rendu du logo ENDEMIC sont à contrôler à
l'œil après migration (voir checklist section 12).

---

## 5. Bilan admin

### Login et session

`src/app/api/admin/login/route.js` :

- Vérifie `ADMIN_USERNAME` (env) et le mot de passe via `verifyPassword()`.
- `verifyPassword` lit `data/admin-credentials.json` (`passwordHash`), compare en
  `timingSafeEqual`, et retombe sur `ADMIN_PASSWORD` si le fichier est absent.
- Cookie **`maya-admin`** : `httpOnly: true`, `sameSite: "lax"`,
  `secure` en production, `maxAge` 30 min, `path: "/"`.
- Signature HMAC-SHA256 `timestamp.signature`, fenêtre **glissante** de 30 minutes
  renouvelée à chaque requête par `src/proxy.js` (`renewAdminCookie`).
- Délai fixe de 800 ms en cas d'échec. **Aucun limiteur de tentatives.**
- Pose aussi un cookie `maya-maintenance` (1 an) pour survivre aux redémarrages.

`logout` supprime le cookie. `src/proxy.js` protège `/admin/**` et
`/reception-mails-correspondance-privee` : sans cookie valide → redirection vers
`/admin/login` avec purge du cookie. Publics : `/admin/login`, `/admin/forgot-password`,
`/admin/reset-password`. Chaque route API admin revérifie la session côté serveur
(`verifySession(cookieStore.get("maya-admin")?.value)`) — la protection ne repose pas
seulement sur le proxy.

`src/app/admin/layout.js` porte `robots: { index: false, follow: false }` et monte le
`BackButton` sur tout `/admin/**`.

### `/admin/gestion` — état réel

**La page est complète.** Contrairement à ce que laisse penser la passation du 5 septembre
(qui listait ces éléments comme « demandés, non commencés »), tout est livré :

| Élément demandé | État | Emplacement |
|---|---|---|
| Fiches produits listées | ✅ | `ProductList.tsx` |
| Codes produits / codes de validation | ✅ en modale | `AccessCodeManager.tsx` |
| Bouton « Voir » + modale lecture seule | ✅ | `ProductList.tsx:120`, `ProductViewModal.tsx` |
| Bouton « Tout réinitialiser » | ✅ | `ProduitsGestion.tsx:123` |
| Bouton « Tout supprimer » | ✅ | `ProduitsGestion.tsx:124` |
| Confirmation par saisie explicite | ✅ « TOUT REINITIALISER » / « TOUT SUPPRIMER » | `:163` |
| Décompte préalable affiché | ✅ `GET /api/admin/products/bulk` | `:69` |
| Bouton « Tester les codes » | ✅ vers `/acces-analyses-eurofins` | `AccessCodeManager.tsx:240` |
| Envoi de fiche (sans les codes) | ✅ | `api/admin/products/[id]/send/` |
| Notes internes | ✅ | `api/admin/products/[id]/note/`, `productNotesRepository.ts` |
| Suppression d'une paire de codes | ✅ | chapitre 15 de `EXPLICATION_ETAPES_IA.md` |
| **« Ajouter les informations du miel » dans le formulaire de réponse aux mails** | ❌ **non fait** | `ReplyForm.jsx` |

Point de sécurité métier vérifié : `delete_all` supprime les fiches, les codes et les notes
(`deleteAllProducts` + `deleteAllAccessGrants` + `deleteAllProductAdminNotes`) mais
**ne touche pas à `private/eurofins-docs/`**. `deletePdfFile()` n'est jamais appelé.
La consigne « ne jamais supprimer les PDF Eurofins authentiques » est donc respectée —
au prix de PDF orphelins qui s'accumulent (dette connue, non bloquante).

### Formulaire produit — 8 sections montées

`ProductForm.tsx` monte, dans l'ordre : `IdentificationSection`, `ProduitSection`,
`ProvenanceSection`, `PresentationSection`, `DocumentsSection`, `GallerySection`,
`ParametresSection`, **`AnalysesSection`** (ligne 141).

Les huit familles de champs demandées par le client (Identification, Produit, Provenance,
Analyses biologiques & traçabilité, Présentation, Documents, Galerie, Paramètres) sont
toutes représentées.

### Données locales

3 fiches dans `data/products.json` :

| Fiche | `analysis` sur disque | Visible | PDF |
|---|---|---|---|
| Miel Tan Rouge | **absente** (normalisée en mémoire) | oui | oui |
| test | présente | oui | oui |
| TEST CODEX - Miel fictif | présente | non | oui |

Deux fiches fictives sont présentes **en local uniquement**. `data/` n'entre pas dans le
ZIP et est préservé sur o2switch : elles n'atteindront pas la production.

---

## 6. Analyses biologiques & traçabilité

### Étape 1 — confirmée

- `src/cms/types/product.ts` : `DocumentAuthenticityStatus`, `AnalysisParameterStatus`,
  `AnalysisParameter`, `AnalysisReportMetadata`, `PollenAnalysis`, `ProductAnalysis` ;
  `analysis` obligatoire sur `Product`, optionnel sur `ProductInput`. ✅
- `src/cms/mock/productsRepository.ts` : `defaultAnalysis` (l. 109),
  `mergeAnalysis()` (l. 161), `withAnalysisDefaults()` (l. 148),
  branché dans `mergeProduct` (l. 103), `list()` (l. 188) et `getById()` (l. 194). ✅
- `src/cms/data/analysisParameters.ts` : présent, 7 393 octets,
  exporte `createStandardParameters()`. ✅

### Compatibilité ascendante — vérifiée

`data/products.json` contient bien « Miel Tan Rouge » **sans clé `analysis` sur disque**
(vérifié par lecture directe du JSON). Les deux seules portes de lecture, `list()` et
`getById()`, appliquent `withAnalysisDefaults()`. Aucune autre méthode de lecture n'a été
ajoutée depuis. **Le risque d'écran blanc sur les anciennes fiches est couvert.**

Fusion à deux niveaux confirmée : `reportMetadata` et `pollenAnalysis` sont étalés
individuellement (`...defaultAnalysis.reportMetadata` l. 171, `...defaultAnalysis.pollenAnalysis`
l. 177) ; `parameters` est remplacé en bloc. `value` et `uncertainty` restent des `string`
dans le type. `compliant` reste `boolean | null` saisi, jamais déduit. `status` reste un champ
distinct. L'analyse pollinique n'existe que dans `pollenAnalysis`.

### Étape 2 — **FAITE** (contrairement à ce qu'annonce la passation)

`src/cms/components/ProductForm/AnalysesSection.tsx` existe (10 689 octets, 5 septembre 22:25),
est importé (`ProductForm.tsx:24`) et monté (`ProductForm.tsx:141`).

- Bouton **« Charger les paramètres standards »** : ligne 197, appelle
  `createStandardParameters()` (l. 161).
- **Tableau dynamique** : bouton « + Ajouter une ligne » (l. 200).
- Styles du tableau ajoutés dans `formStyles.ts` (+63 lignes).

Documentation : `docs/EXPLICATION_ETAPES_IA.md` compte désormais **15 chapitres**
(8 au moment de la passation). Les chapitres 9 à 15 couvrent les analyses éditables,
l'envoi/consultation de fiches, les notes internes, la fiche fictive de test, l'audit,
le bouton retour et la suppression d'une paire de codes.

### Risques restants sur cette section

- La ligne `hmfLcVisDad` (5-HMF LC/VIS/DAD, 11,7 / 12,7 mg/kg) reste à vérifier à l'œil
  dans les PDF : l'extraction de texte la place sous l'étiquette « Acidité libre ».
  Elle doit rester en `status: "to_verify"` tant que ce contrôle visuel n'est pas fait.
- Aucune donnée Eurofins réelle n'a encore été saisie dans une fiche : les tableaux de
  la passation (section 4) sont toujours à reporter à la main.
- **Étape 3 non commencée** : rendu du mail façon modèle WordPress
  (`MAILS OBTENTION CODES CLIENTS V11 (V7) [maya_mail_eurofins]`) et modale d'envoi.

**Rien ici ne bloque la migration.**

---

## 7. Codes produits / Eurofins

### État des données

`data/product-access-codes.json` : **58 paires de codes**.

| | disponibles | utilisés |
|---|---|---|
| Code fiche | 55 | 3 |
| Code document | 56 | 2 |

Répartition : 53 codes sur « Miel Tan Rouge », 4 sur « test », 1 sur la fiche fictive.
Ce sont **les 53 codes distribués** mentionnés par le client : ils vivent dans `data/`,
préservé sur o2switch, hors du ZIP.

### Formats

- **Code fiche** : `NN-NNN/NNN` (`formatFicheCode`, ex. `01-001/30`) — préfixe produit,
  numéro de série incrémental sur 3 chiffres, total du lot. **Séquentiel et devinable.**
- **Code document** : 8 caractères issus de `randomBytes`, alphabet non ambigu
  (ex. `RLKWKA8P`). Correct.

### Failles confirmées — SEC-04 toujours ouverte

Dans `src/cms/services/accessCodeService.ts` :

```ts
export async function validateFicheCode(ficheCode: string): Promise<FicheAccessResult> {
  const grant = await repository.findByFicheCode(ficheCode.trim());
  if (!grant) return { ok: false, reason: "not_found" };
  if (grant.ficheCodeStatus === "used") return { ok: false, reason: "already_used" };
  ...
  await repository.markFicheUsed(grant.id);   // <- consommé
```

- Le **code fiche est consommé à la première lecture** et toute relecture est refusée.
  Le comportement métier validé (relisible, `firstUsedAt` enregistré sans blocage) **n'est
  pas implémenté** : le champ s'appelle `ficheUsedAt`, il n'existe pas de `firstUsedAt`.
- **Aucun limiteur** sur `/api/eurofins/verify` ni `/api/eurofins/verify-document`.
- Format devinable + consommation à la première lecture = un attaquant qui énumère
  `01-001/30`, `01-002/30`… **brûle les codes des vrais clients**. C'est la faille la plus
  sérieuse encore ouverte.
- Réponse à durée non constante ; comparaison du code document par `!==` simple, non
  temps-constant.
- Unicité des codes non garantie entre produits de même préfixe (SEC-13).

### Ce qui est correct

- Les PDF sont **hors de `public/`**, dans `private/eurofins-docs/` (15 fichiers présents,
  dont les 2 rapports Eurofins authentiques `tan-red-honey-analysis.pdf` et
  `jamrose-honey-analysis.pdf`). Aucune URL directe ne les atteint.
- Le seul accès passe par un token HMAC-SHA256 de **10 minutes** (`makeDocToken`),
  vérifié par `/api/eurofins/pdf`, avec `basename()` à la lecture — pas de traversée de
  chemin possible.
- `git ls-files private/` ne retourne que `.gitkeep` : **aucun PDF n'est dans Git.**

### Verdict migration

**Non bloquant pour la migration V23** : la production tourne déjà avec ce comportement
depuis la v20. Migrer V23 ne dégrade rien. Mais c'est la **première correction à faire
après** (livraison V24), et le limiteur `src/lib/rateLimit.js` est déjà écrit et testé —
il ne reste qu'à le brancher.

---

## 8. Bilan sécurité

### 8.1 Authentification admin — correcte sur la forme, fragile sur le fond

✅ Cookie `httpOnly` + `sameSite=lax` + `secure` en prod ; HMAC-SHA256 ; expiration
glissante 30 min ; `timingSafeEqual` ; double contrôle proxy + route.

🔴 `src/lib/admin-auth.js:11` :
```js
return process.env.ADMIN_SECRET || "maya-labdel-changez-ce-secret-en-production";
```
🔴 `src/lib/eurofinsDocs.js:17` : même schéma avec `EUROFINS_DOC_SECRET`.
Si la variable manque en production, les sessions et les jetons PDF sont **forgeables par
quiconque connaît le dépôt**. Le `.env.local` **local** ne contient ni `EUROFINS_DOC_SECRET`,
ni `ADMIN_EMAIL`, ni `SMTP_*`, ni `NEXT_PUBLIC_BASE_URL` (noms relevés sans lire les valeurs :
`SYMFONY_API_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_SECRET`, `CONTACT_EMAIL`).
**L'état de la production reste inconnu** — voir la commande de contrôle en 8.4.

🔴 Mot de passe haché en **HMAC-SHA256 sans sel individuel** (SEC-07). Pas de limiteur
de tentatives (SEC-03).

### 8.2 Maintenance — comportement conforme, mais deux niveaux à resynchroniser

Le comportement voulu est respecté dans `src/proxy.js` :

- visiteur non admin + maintenance active → redirection `/maintenance`, sauf chemins autorisés ;
- **admin connecté → `isVerifiedAdmin` court-circuite entièrement la porte** (l. 183 et 210),
  accès complet au site ;
- maintenance inactive → site normal.

L'état est lu **à chaque requête** via `/api/maintenance-state` (le proxy tourne en Edge et
n'a pas `fs`), donc il vaut pour tous les visiteurs, pas seulement le navigateur de l'admin.

`ALWAYS_ALLOWED` couvre `/maintenance`, `/admin`, `/api/`, `/`, `/residence`,
`/elegance-origines`, `/correspondance-privee`, `/reception-mails-correspondance-privee`,
`/heritage`, `/sitemap.xml`, `/robots.txt`. Le dépréfixage de locale (`stripLocalePrefix`)
fait que `/en/residence` est traité comme `/residence` — la parité maintenance /
non-maintenance est tenue. Le `matcher` exclut bien `images|fonts|audio|videos|docs|sound-design`.

🟠 **Deux écarts avec le serveur :**

1. `docs/DEPLOIEMENT_O2SWITCH.md` décrit encore `middleware.js` à la racine, y compris dans
   la commande `rm -f middleware.js` de l'extraction contrôlée. Sous Next 16 le fichier
   s'appelle `src/proxy.js`. La doc est **périmée** et induirait en erreur lors d'une
   livraison complète.
2. `server.js` (préservé sur le serveur, absent du dépôt) porte un second verrou
   `MAINTENANCE_ENABLED` **prioritaire** et sa propre liste `ALLOWED_PATHS`. D'après la
   documentation, cette liste ne contient ni `/heritage`, ni `/sitemap.xml`, ni `/robots.txt`,
   ni `/videos`, `/docs`, `/sound-design`. **Tant que la maintenance serveur est à `false`,
   sans effet.** Si le client la réactive un jour, ces routes tomberont — alors même que le
   proxy les autorise. À resynchroniser lors d'une prochaine intervention serveur.

### 8.3 Réinitialisation de mot de passe — partiellement corrigée

✅ Délai constant de 600 ms ; réponse identique pour adresse inconnue ; `console.warn`
serveur si `ADMIN_EMAIL` manque, **sans exposer le nom de la variable au client**.

🔴 Si `SMTP_HOST` est absent, la route **retourne quand même `{ok:true}`** après avoir
seulement journalisé le lien en console. La règle voulue (« configuration serveur absente →
erreur claire côté serveur, message générique côté client ») **n'est pas appliquée** :
c'est indistinguable d'un succès pour l'utilisateur.

🔴 **SEC-02 toujours ouverte.** `api/admin/reset-password/confirm/route.js:23` pose
`maya-reset-prefill`, lu en clair par `src/app/admin/login/page.jsx:52`. Un cookie non
`httpOnly` contenant `identifiant|mot_de_passe` en Base64 — lisible par tout script de la page.
**À supprimer en priorité.**

🔴 Jeton de reset stocké en clair dans un fichier **global** (`data/reset-tokens.json`,
un seul jeton à la fois, écrasé par la demande suivante), comparé par `!==`.
Sessions non révoquées après changement de mot de passe.

### 8.4 2FA — **non implémentée, et c'est la bonne décision**

Aucune occurrence de `ADMIN_2FA` dans `src`. Conforme à la consigne : ne pas livrer la 2FA
avant preuve que l'envoi SMTP fonctionne en production.

**Contrôle à faire avant toute livraison de 2FA** (liste les noms, jamais les valeurs) :

```bash
grep -oE '^[A-Z_0-9]+=' /home/fulu7537/apps/maya-front-next/.env.local | tr -d '='
```

Doivent apparaître : `ADMIN_EMAIL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`,
`NEXT_PUBLIC_BASE_URL`, et `EUROFINS_DOC_SECRET` (absent en local, donc **jeton PDF
potentiellement signé avec la clé en dur** s'il est absent aussi en production).

### 8.5 Rate limit — écrit, testé, **branché nulle part**

`src/lib/rateLimit.js` existe (4 832 octets, limiteur à fenêtre glissante en mémoire).
Recherche exhaustive dans `src` : **zéro import**. Ni sur `/api/admin/login`, ni sur
`reset-password/request`, ni sur `/api/eurofins/verify`, ni sur `verify-document`,
ni sur `/api/contact`. SEC-03 inchangée.

### 8.6 Uploads — SEC-06 inchangée

`api/admin/products/[id]/upload/route.ts` : authentifié, deux `kind` (`document` → `private/`,
`image` → `public/uploads/products/`), slots validés par liste blanche.

🔴 `Buffer.from(await file.arrayBuffer())` **sans plafond de taille**.
🔴 Aucun contrôle MIME ni octets magiques : `saveUploadedPdf` force l'extension `.pdf`
(ligne cosmétique : `extname(...) === ".pdf" ? ".pdf" : ".pdf"`) mais n'inspecte jamais
l'en-tête `%PDF-`. N'importe quel fichier devient un « PDF ».
🔴 `saveProductImage` conserve **l'extension d'origine** telle quelle
(`extname(originalName).toLowerCase() || ".jpg"`) et écrit sous `public/` : un `.svg`
ou un `.html` téléversé devient une ressource servie depuis le domaine. Le nom est un
UUID (pas d'écrasement, pas de traversée), mais l'extension n'est pas contrainte.

### 8.7 Données JSON

Lecture → modification → réécriture intégrale, **sans verrou ni renommage atomique**
(SEC-12). Deux requêtes simultanées peuvent perdre des données. Le risque est faible à un
seul administrateur, réel en cas de génération d'un lot de codes pendant une autre écriture.

`deletePdfFile()` jamais appelé : supprimer une fiche laisse ses PDF sur disque.
Effet secondaire heureux — les rapports Eurofins authentiques survivent à un
« Tout supprimer ».

### 8.8 En-têtes de sécurité — absents

`next.config.mjs` ne définit **aucun** `headers()`. Ni CSP, ni HSTS, ni `X-Content-Type-Options`,
ni anti-framing, ni `Referrer-Policy`, ni `Permissions-Policy`. SEC-10 inchangée.
`noindex` sur `/admin/**` : ✅ présent. `noindex` sur `/entree-residence` : ✅ présent.
`/maintenance` est bloqué par `robots.txt` mais n'a **pas** de balise `robots` noindex.

### 8.9 Synthèse des risques

| Niveau | Point | Bloquant migration ? |
|---|---|---|
| 🔴 Critique | Secrets de secours en dur (SEC-01) | Non — déjà en prod. **Vérifier les variables prod.** |
| 🔴 Critique | Mot de passe dans cookie JS (SEC-02) | Non — déjà en prod. Priorité V24. |
| 🔴 Critique | Rate limiting non branché (SEC-03) | Non — déjà en prod. Priorité V24. |
| 🔴 Critique | Codes fiche énumérables et consommables (SEC-04) | Non — déjà en prod. Priorité V24. |
| 🔴 Critique | Avis Next.js 16.2.7 (CVE multiples) | **Arbitrage requis** — voir §3. |
| 🟠 Élevé | Données personnelles suivies par Git (SEC-05) | Non — mais bloque toute publication du dépôt. |
| 🟠 Élevé | Uploads non validés (SEC-06) | Non |
| 🟠 Élevé | Hash mot de passe HMAC (SEC-07) | Non |
| 🟠 Élevé | Reset incomplet (SEC-08) | Non |
| 🟠 Élevé | En-têtes HTTP absents (SEC-10) | Non |
| 🟠 Élevé | JSON sans transaction (SEC-12) | Non |
| 🟡 Moyen | Doc o2switch périmée (`middleware.js`) | **Oui — corriger la procédure avant d'agir.** |
| 🟡 Moyen | `server.js ALLOWED_PATHS` désynchronisé | Conditionnel (si maintenance réactivée) |

**Aucune régression de sécurité n'est introduite par V23.** Les points critiques sont tous
antérieurs et déjà présents en production.

---

## 9. Bilan SEO

### 9.1 Fichiers

`src/app/robots.js` : `allow: "/"`, `disallow` = `/admin`,
`/reception-mails-correspondance-privee`, `/api/`, `/maintenance`, `/entree-residence` ;
déclare le sitemap. ✅

`src/app/sitemap.js` : 18 routes × 6 langues = **108 URL**, chacune avec son bloc
`alternates.languages` complet. Priorités cohérentes (1.0 accueil, 0.8 rubriques,
0.7 sous-pages, 0.3 légal). Les deux fichiers sont **statiques** dans le build (`○`)
et explicitement autorisés en mode maintenance. ✅

### 9.2 Métadonnées

Chaque route publique porte un `layout.js` dédié avec `generateMetadata(locale)` :
`title`, `description`, `alternates` (canonical + 6 `hreflang`), `openGraph`
(dont `og:locale` mappé `fr_FR`/`en_US`/`ar_AR`/`zh_CN`/`ja_JP`/`ko_KR`) et
`twitter: summary_large_image`. **18 routes couvertes, aucune oubliée.**

Titres et descriptions sont composés depuis `translations.js` — donc **réellement traduits**,
pas dupliqués en français. Deux exceptions documentées dans le code : les pages hub
`/signature-du-terroir` et `/exigence` gardent une description FR faute de copie traduite.

`src/app/layout.js` ne porte plus que le `metadataBase`, les icônes et
`robots: {index:true, follow:true}` — le titre par page n'est plus écrasé.

### 9.3 Indexation

| Doit être exclu | Statut |
|---|---|
| `/admin`, `/admin/*` | ✅ `robots.txt` + `robots: {index:false}` dans `admin/layout.js` |
| `/api/*` | ✅ `robots.txt` |
| `/maintenance` | ⚠️ `robots.txt` seulement, pas de balise noindex |
| `/reception-mails-correspondance-privee` | ✅ `robots.txt` |
| `/admin/reset-password`, `/admin/forgot-password` | ✅ couverts par `/admin` |
| `/entree-residence` | ✅ noindex + hors sitemap |

### 9.4 Redirections

`next.config.mjs` : `/exigence/analyses-eurofins → /acces-analyses-eurofins` (301) et
`/gestion → /admin/gestion` (301). Locale par défaut `fr` sans préfixe (`as-needed`),
donc `/residence` est canonique et `/fr/residence` n'existe pas — **cohérent avec le
sitemap**, qui n'émet jamais `/fr/…`.

⚠️ **Attention aux URL de la checklist client** : `https://mayalabdel.com/fr/residence`
n'est **pas** une URL valide de ce site. Les bonnes URL sont
`https://www.mayalabdel.com/residence` (FR) et `https://www.mayalabdel.com/en/residence` (EN).
Voir la checklist corrigée en §12.

⚠️ `SITE_URL = "https://www.mayalabdel.com"` (**avec `www`**). Les canoniques, le sitemap et
les hreflang pointent tous vers `www`. Les redirections `mayalabdel.com → www.mayalabdel.com`
et `http → https` relèvent d'Apache/`.htaccess` côté o2switch : **à vérifier après migration**,
sinon duplication d'URL.

### 9.5 Performance SEO

- `propolis.png` **9,5 Mo** sur une page publique — le point le plus lourd du site. 🔴
- `flower-new.png` **7,3 Mo** sur la page d'accueil (`/` réexporte `residence`). 🔴
- `honey-hexagons.png` 2,9 Mo.
- **32 balises `<img>`** au lieu de `next/image` : ni `srcset`, ni `lazy` automatique,
  ni conversion WebP/AVIF. `next/image` n'est utilisé nulle part dans le projet.
- Vidéos de 74 à 134 Mo servies en statique.
- Structure `H1`/`H2` et textes alternatifs : à contrôler à l'œil, non vérifiable
  automatiquement de façon fiable ici.

### 9.6 Données structurées

Présent : **`Organization`** (+ `PostalAddress` imbriquée) dans `src/app/layout.js`.

À ajouter, par ordre d'utilité pour ce site :

1. **`WebSite`** — avec `inLanguage` et, si pertinent, `potentialAction`/SearchAction.
2. **`BreadcrumbList`** — sur les sous-pages de `signature-du-terroir` et `exigence`
   (2 niveaux, bénéfice direct en SERP).
3. **`Product`** — sur les fiches miel, une fois l'étape 3 des analyses livrée
   (`Product` + `offers`, ou sans prix public `Product` seul avec `brand` et `material`).
4. `FAQPage` — seulement si une vraie FAQ est rédigée. Ne pas en inventer une pour le balisage.

### 9.7 Verdict SEO

**Le SEO est le domaine le plus sain du projet.** Rien n'y bloque la migration.
Seules les images lourdes (§9.5) méritent d'être traitées, et `propolis.png` est de toute
façon bloquante pour d'autres raisons.

---

## 10. Données à préserver

### Ne doivent PAS entrer dans le ZIP V23

| Élément | Raison |
|---|---|
| `.env.local` | Secrets de production, différents du local |
| `data/` | Fiches, **58 paires de codes dont 53 distribuées**, notes, hash admin, logs |
| `private/` | Rapports Eurofins authentiques — perte irréversible |
| `tmp/` | Fichier `restart.txt` de Passenger |
| `node_modules/` | Réinstallé sur le serveur ; ne jamais l'écraser |
| `.next/` | 1,9 Go local, rebuild sur le serveur |
| `.git/` | Aucun usage en production |
| `server.js` | **Verrou maintenance + Passenger, propriété du serveur** |
| `_deploy_v15/` … `_deploy_v18/` | 2,1 Go d'anciennes livraisons |
| `public/videos/`, `public/sound-design/`, `public/images/videos/` | ~700 Mo, déjà en ligne, inchangés |
| `public/uploads/products/` | **Image de test locale — écraserait les uploads du client** |
| `update-mayalabdel-*.zip`, `v21_patch/`, `output/` | Archives et sous-produits |
| `backend/maya-back-symfony/` | Backend dormant, non déployé |

### Doivent être préservés sur o2switch

```
/home/fulu7537/apps/maya-front-next/.env.local
/home/fulu7537/apps/maya-front-next/server.js
/home/fulu7537/apps/maya-front-next/data/
/home/fulu7537/apps/maya-front-next/private/
/home/fulu7537/apps/maya-front-next/tmp/
/home/fulu7537/apps/maya-front-next/node_modules/
/home/fulu7537/apps/maya-front-next/backups/
```

### Stratégie : patch cumulatif, pas rsync, pas livraison complète

La v22 avait retenu le **patch cumulatif** (16 fichiers, 8,37 Mo) plutôt que la livraison
complète (276 Mo pour la v20). C'est la bonne stratégie, et elle règle la question du rsync :

> **Un `rsync --delete` vers `apps/maya-front-next/` est déconseillé ici.** Il faudrait
> énumérer sans erreur toutes les exclusions ci-dessus ; un oubli sur `data/` ou `private/`
> détruit les 53 codes distribués et les rapports Eurofins. Un `unzip -o` d'un patch
> **ne supprime rien** : il écrase les fichiers listés et laisse tout le reste intact.
> C'est structurellement plus sûr, et c'est la procédure déjà validée en v22.

Si un rsync est malgré tout retenu, il doit être **sans `--delete`** et avec des `--exclude`
explicites pour chacune des sept entrées à préserver.

### Contenu du patch V23 — 42 fichiers

Calculé comme l'union de `git diff b1ee96e..HEAD` (depuis la v20 en ligne) et de l'état de
travail, hors `data/` et archives.

**Code — 35 fichiers, ~570 Ko :**

```
src/data/translations.js                                    267 Ko
src/app/globals.css                                          21 Ko
src/components/layout/MobileMenu.jsx                         17 Ko
src/app/reception-mails-correspondance-privee/ReplyForm.jsx  15 Ko
src/cms/components/AccessCodeManager.tsx                     14 Ko
src/app/[locale]/residence/page.js                           13 Ko
src/cms/components/ProductForm/formStyles.ts                 11 Ko
src/cms/components/ProductForm/AnalysesSection.tsx           10 Ko   [nouveau]
src/app/api/admin/products/[id]/send/route.js                 9 Ko   [nouveau]
src/app/admin/gestion/ProduitsGestion.tsx                     8 Ko
src/cms/components/ProductViewModal.tsx                       8 Ko   [nouveau]
src/cms/data/analysisParameters.ts                            7 Ko   [nouveau]
src/cms/mock/productsRepository.ts                            7 Ko
src/cms/types/product.ts                                      7 Ko
src/cms/components/ProductForm/ProductForm.tsx                7 Ko
src/app/api/admin/reply/route.js                              7 Ko
src/app/[locale]/elegance-origines/page.js                    6 Ko
src/cms/components/ProductList.tsx                            6 Ko
src/app/layout.js                                             5 Ko
src/cms/mock/accessCodesRepository.ts                         5 Ko
src/app/[locale]/signature-du-terroir/propolis-originelle/page.js  5 Ko
src/lib/rateLimit.js                                          5 Ko   [nouveau, non branché]
src/cms/services/accessCodeService.ts                         4 Ko
src/app/api/admin/products/bulk/route.ts                      3 Ko   [nouveau]
src/lib/translate.js                                          2 Ko
src/app/api/admin/products/[id]/access-codes/route.ts         2 Ko
src/app/api/admin/products/[id]/route.ts                      2 Ko
src/app/[locale]/layout.js                                    2 Ko
src/app/api/admin/products/[id]/note/route.ts                 2 Ko   [nouveau]
src/components/layout/BackButton.jsx                          1 Ko   [nouveau]
src/cms/services/productService.ts                            1 Ko
src/cms/mock/productNotesRepository.ts                        1 Ko   [nouveau]
src/app/admin/layout.js                                       1 Ko
src/app/api/admin/translate/route.js                          1 Ko
public/docs/cours-architecture.html                         120 Ko
```

**Assets — état après corrections B2/B3/B4 : 5 fichiers embarqués, 2 exclus.**

Embarqués :

```
public/images/entree-residence/reunion-island-logo-style.png   1 039 Ko  ✅ utilisée
public/images/residence-images/reunion-island-logo-new.png       927 Ko  🟠 non référencée
public/images/residence-images/flower-new.png                    309 Ko  ✅ CORRIGÉE (était 7 280 Ko)
public/images/propolis-images/propolis.png                       295 Ko  ✅ CORRIGÉE (était 9 306 Ko)
public/images/residence-images/logo-reunion-island-extrait.png   152 Ko  🟠 non référencée
```

L'asset le plus lourd du patch est désormais `reunion-island-logo-style.png` (1 039 Ko),
qui est utilisé et n'a pas été audité pour le poids — il n'a pas régressé depuis la v20,
contrairement aux deux images corrigées.

Exclus :

```
public/uploads/products/84feffda-….png            7 528 Ko  ❌ B3 — donnée locale, uploads client à préserver
public/images/residence-images/flower.png         7 528 Ko  ❌ B4 — zéro référence confirmée
```

**Bilan du manifeste : 40 fichiers, 3,25 Mo non compressés → ZIP estimé ~2,8 Mo.**
Le code (35 fichiers, 603 Ko) se comprime environ ×4 ; les images PNG sont déjà compressées
et ne gagnent quasiment rien de plus.

Audit d'exclusion passé sur le manifeste, **16 contrôles sur 16 à zéro occurrence** :
`*.zip`, `_deploy_v1*`, `data/`, `private/`, `tmp/`, `.next/`, `node_modules`, `.git/`,
`public/uploads/`, `flower.png`, `.env*`, `server.js`, `public/videos/`,
`public/sound-design/`, `public/images/videos/`, `backend/`.

Deux remarques sur des fichiers embarqués, sans action prise :

- `reunion-island-logo-new.png` (927 Ko) et `logo-reunion-island-extrait.png` (152 Ko) ne sont
  **référencés nulle part** dans `src`. Ce sont des assets ajoutés récemment, probablement
  destinés à un travail à venir. Ils sont embarqués par défaut (≈ 1 Mo) ; les retirer est une
  simple décision à prendre.
- `public/docs/cours-architecture.html` (120 Ko) est un document de cours servi **publiquement**
  depuis `public/docs/`. Il est déjà en ligne (modifié depuis la v20), donc l'embarquer maintient
  la parité avec la production. C'est néanmoins le point SEC-18 du rapport du 6 septembre :
  à décider séparément si ce contenu doit rester accessible sans authentification.

---

## 11. Plan de migration V23 — À NE PAS EXÉCUTER SANS VALIDATION

> ⚠️ **Aucune de ces commandes n'a été exécutée.** Elles sont proposées pour validation.
> Les étapes 0 sont à faire **avant** de fabriquer le ZIP.

### Étape 0 — préalables (état au 9 septembre 2026)

```bash
# 0.a — ✅ FAIT : archive de 7,98 Go SUPPRIMEE le 09/09/2026 (accord explicite du client,
#        identite verifiee par taille exacte). Doit renvoyer "absent" :
ls "C:/Users/damou/Downloads/update-mayalabdel-v23.zip" 2>/dev/null || echo "absent - OK"

# 0.b — ✅ FAIT : propolis.png re-exportee, 9,09 Mo -> 295 Ko (900x900, sans alpha)

# 0.c — ✅ FAIT : flower-new.png re-exportee, 7,11 Mo -> 309 Ko (1100x1536, sans alpha)

# 0.d — ✅ TRANCHÉ : pas de montée Next en V23. On reste sur 16.2.7, comme la production.
#        La montée vers 16.3.4 sera une V24 dédiée, avec retest complet du proxy,
#        de la maintenance, des locales, de l'admin et du serveur custom.
```

### Étape 1 — build local webpack

```bash
cd frontend/maya-front-next
NEXT_TELEMETRY_DISABLED=1 npm run build -- --webpack
npx tsc --noEmit
```
Attendu : exit 0 et 132/132 pages. Ne pas continuer sinon.

### Étape 2 — création du ZIP `update-mayalabdel-v23.zip`

Patch cumulatif depuis la v20, structure **non imbriquée** (`src/` et `public/` à la racine
de l'archive), comme la v22 : **40 fichiers, ~2,8 Mo estimés**.

> ⚠️ **Ne jamais archiver la racine du projet.** C'est exactement ce qui a produit l'archive
> de 7,98 Go : `public/` pèse 1,2 Go à lui seul, la racine contient les dossiers `_deploy_v15`
> à `_deploy_v18` (2,1 Go) et treize anciens zips de livraison. Le ZIP se construit **à partir
> d'une liste de fichiers explicite**, jamais par balayage d'un dossier.

Le manifeste est celui de la §10, avec les exclusions B3 et B4 déjà appliquées.
Les chemins à ne jamais inclure, dans l'ordre où ils ont posé problème :

```
_deploy_v15/  _deploy_v16/  _deploy_v17/  _deploy_v18/     (2,1 Go d'anciennes livraisons)
*.zip                                                       (13 archives imbriquées)
public/videos/  public/sound-design/  public/images/videos/ (~700 Mo, déjà en ligne)
public/uploads/                                             (B3 — uploads client)
public/images/residence-images/flower.png                   (B4 — non référencée)
data/  private/  tmp/  node_modules/  .next/  .git/  .env*  server.js
backend/maya-back-symfony/  output/  v21_patch/
```

Contrôles obligatoires avant envoi — **les trois doivent passer** :

```bash
# 1) Taille et nombre de fichiers : 40 fichiers, ~2,8 Mo
unzip -l update-mayalabdel-v23.zip | tail -3

# 2) Aucun chemin interdit — doit ne RIEN retourner
unzip -l update-mayalabdel-v23.zip | grep -iE "\.env|/data/|/private/|/tmp/|node_modules|\.next/|\.git/|\.zip$|_deploy_v1|public/uploads/|server\.js|flower\.png"

# 3) Aucune vidéo ni piste audio embarquée par accident
unzip -l update-mayalabdel-v23.zip | grep -iE "\.(mp4|wav|mp3)$"
```

**Refuser tout ZIP dépassant 50 Mo** — c'est le signal que le périmètre a dérapé.

### Étape 3 — envoi

Déposer `update-mayalabdel-v23.zip` dans `/home/fulu7537/`.
**Jamais** dans `public_html`, **jamais** directement dans `apps/maya-front-next`.

### Étape 4 — sauvegarde de l'application actuelle (obligatoire, avant tout)

```bash
cd /home/fulu7537
mkdir -p backups
tar -czf backups/maya-front-next_AVANT_V23_$(date +%Y%m%d_%H%M%S).tar.gz \
  -C apps/maya-front-next \
  --exclude='./node_modules' \
  --exclude='./.next/cache' \
  .
ls -lh backups/ | tail -3
```
Ne pas continuer tant que l'archive n'apparaît pas avec une taille plausible.

### Étape 5 — extraction (patch : on superpose, on ne supprime rien)

```bash
cd /home/fulu7537/apps/maya-front-next
unzip -o /home/fulu7537/update-mayalabdel-v23.zip -d .
```

> ❌ **Ne pas exécuter les `rm -rf src public .next` de la section 2 de
> `DEPLOIEMENT_O2SWITCH.md`** : cette procédure vaut pour une livraison *complète*.
> Sur un patch, elle effacerait tous les fichiers non refournis.
>
> ❌ **Ne pas exécuter `rm -f middleware.js`** de cette même section : ce fichier n'existe
> plus sous Next 16, le proxy est `src/proxy.js`. La doc est à corriger.

Contrôles immédiats :

```bash
grep -n "cpus" next.config.mjs          # doit afficher cpus: 1
ls -la src/proxy.js                      # doit exister
ls -la data/ private/eurofins-docs/ .env.local server.js   # tous intacts
```

### Étape 6 — dépendances

```bash
source /home/fulu7537/nodevenv/apps/maya-front-next/22/bin/activate
npm install --omit=dev
```
Ne pas lancer `npm audit fix --force`. Ne pas supprimer `node_modules`.

### Étape 7 — build serveur

```bash
cd /home/fulu7537/apps/maya-front-next
rm -rf .next/cache
NEXT_TELEMETRY_DISABLED=1 npm run build -- --webpack
```
Attendu : exit 0, 132/132 pages, et la ligne `ƒ Proxy (Middleware)`.
Si la ligne Proxy manque, **s'arrêter** : la maintenance et l'auth admin ne fonctionneraient pas.

### Étape 8 — redémarrage Passenger

```bash
mkdir -p tmp && touch tmp/restart.txt
```

### Étape 9 — retour arrière si besoin

```bash
cd /home/fulu7537
tar -xzf backups/maya-front-next_AVANT_V23_<horodatage>.tar.gz -C apps/maya-front-next
cd apps/maya-front-next && touch tmp/restart.txt
```

---

## 12. Checklist post-migration

### URL à tester

> Les URL en `/fr/…` **n'existent pas** : la locale par défaut est servie sans préfixe
> (`localePrefix: "as-needed"`). Le domaine canonique est **`www.mayalabdel.com`**.

| URL | Attendu |
|---|---|
| `https://www.mayalabdel.com/` | 200 |
| `https://mayalabdel.com/` | 301 → `www` |
| `http://www.mayalabdel.com/` | 301 → `https` |
| `https://www.mayalabdel.com/residence` | 200 |
| `https://www.mayalabdel.com/elegance-origines` | 200 |
| `https://www.mayalabdel.com/signature-du-terroir` | 200 |
| `https://www.mayalabdel.com/signature-du-terroir/propolis-originelle` | 200, image allégée |
| `https://www.mayalabdel.com/exigence` | 200 |
| `https://www.mayalabdel.com/heritage` | 200 |
| `https://www.mayalabdel.com/recherches-apicoles` | 200 |
| `https://www.mayalabdel.com/correspondance-privee` | 200 |
| `https://www.mayalabdel.com/acces-analyses-eurofins` | 200 |
| `https://www.mayalabdel.com/en/residence` | 200, `<html lang="en">` |
| `https://www.mayalabdel.com/ar/residence` | 200, `dir="rtl"` |
| `https://www.mayalabdel.com/exigence/analyses-eurofins` | 301 → `/acces-analyses-eurofins` |
| `https://www.mayalabdel.com/gestion` | 301 → `/admin/gestion` |
| `https://www.mayalabdel.com/admin` | 307 → `/admin/login` sans session |
| `https://www.mayalabdel.com/admin/gestion` | 307 → `/admin/login` sans session |
| `https://www.mayalabdel.com/robots.txt` | 200, `Disallow: /admin` |
| `https://www.mayalabdel.com/sitemap.xml` | 200, **108 URL**, hreflang présents |
| `https://www.mayalabdel.com/api/admin/products` | **401** sans session |
| `https://www.mayalabdel.com/api/eurofins/pdf` | **400** sans jeton |
| `https://www.mayalabdel.com/audio/bee-hive.mp3` | 200, `audio/mpeg` |
| `https://www.mayalabdel.com/videos/endemic-black-bee.mp4` | 200 |

### Tests fonctionnels

**Public** — navigation desktop ; navigation mobile 320 px et 390 px ; ouverture/fermeture
du menu mobile et effet alvéoles/faisceau ; double-tap rapide sur le burger (verrou v22) ;
page Résidence : vidéo, logo hero, image fleur, footer collé au contenu ; page Élégance &
Origines : logo ENDEMIC et bouton vidéo ; page Propolis : **poids de l'image** ;
bascule de langue sur les 6 langues ; formulaire de contact (réception réelle sur
`mayalabdel@gmail.com`).

**Maintenance** — activer `data/maintenance.json` → visiteur non connecté redirigé vers
`/maintenance` ; les chemins de `ALWAYS_ALLOWED` restent 200 ; `robots.txt` et `sitemap.xml`
restent 200 ; **admin connecté : accès complet à tout le site** ; désactiver → retour normal.
Vérifier aussi `server.js MAINTENANCE_ENABLED`, qui prime sur le JSON.

**Admin** — login ; mauvais mot de passe (message générique) ; session à 30 min glissantes ;
logout ; `/admin/gestion` : liste des fiches, bouton « Voir » + modale, codes d'accès en
modale, bouton « Tester les codes », « Tout réinitialiser » et « Tout supprimer » avec
confirmation par saisie et décompte (**sans confirmer** — 53 codes distribués sont en jeu) ;
édition d'une fiche ; **ouverture de « Miel Tan Rouge » : la section Analyses doit s'afficher
vide, sans écran blanc** — c'est le test décisif de la compatibilité ascendante ; bouton
« Charger les paramètres standards » ; ajout/suppression de ligne du tableau ; enregistrement
puis réouverture.

**Eurofins** — saisir un code fiche valide → fiche affichée ; saisir le même code une
seconde fois → **actuellement refusé** (comportement connu, à corriger en V24) ; code
document → PDF servi ; attendre 10 min → lien expiré ; code inexistant → refus.

**Données** — après migration, vérifier que `data/products.json` contient toujours les
fiches du client et que `data/product-access-codes.json` compte bien ses codes ;
`ls private/eurofins-docs/ | wc -l` inchangé.

**Logs** — journaux Passenger/Node après redémarrage ; aucune erreur au premier chargement
de chaque page publique.

---

## 13. Points bloquants — à corriger AVANT migration

| # | Point | Action |
|---|---|---|
| **B1** | `update-mayalabdel-v23.zip` existant = **7,98 Go**, 13 ZIP imbriqués, 4 dossiers `_deploy_*` | Ne pas le réutiliser. Fabriquer un patch cumulatif de 42 fichiers (~8-10 Mo) selon §10-11. **C'est la cause de l'échec du 6 septembre.** |
| **B2** | `propolis.png` : 38 Ko → **9,5 Mo**, sur une page publique | Ré-exporter avant de construire le ZIP. |
| **B3** | `public/uploads/products/84feffda-….png` (7,4 Mo) est une donnée locale | Exclure du ZIP — il écraserait les uploads du client. |
| **B4** | `public/images/residence-images/flower.png` (7,4 Mo) n'est plus utilisée | Exclure du ZIP. |
| **B5** | `DEPLOIEMENT_O2SWITCH.md` décrit `middleware.js` (renommé `src/proxy.js` en Next 16) et une procédure `rm -rf src public` | Ne pas appliquer la procédure « livraison complète » sur un patch. Corriger la doc. |
| **B6** | Avis **critique** `npm audit` sur Next 16.2.7 | Arbitrage explicite : option A (livrer sur 16.2.7) ou B (monter à 16.3.4 + rebuild + retest complet). Voir §3. |

B1 à B4 sont mécaniques (≈ 1 h). B5 est une correction de documentation. B6 est une
décision qui appartient au client.

### État au 9 septembre 2026, après la 2ᵉ passe

| # | État | Ce qui a été fait |
|---|---|---|
| B1 | ✅ | Procédure de packaging refondue (§11) ; procédure serveur réécrite en `rsync` avec exclusions et `--dry-run` obligatoire. **Archive de 7,98 Go supprimée** sur accord explicite, après vérification de sa taille exacte. Les autres zips de `Downloads` (v19, v22) sont intacts. |
| B2 | ✅ | `propolis.png` : 9,09 Mo → 295 Ko. |
| B2bis | ✅ | `flower-new.png` : 7,11 Mo → 309 Ko (§13bis). |
| B3 | ✅ | `public/uploads/products/` hors manifeste, hors `rsync`, ajouté aux chemins préservés. |
| B4 | ✅ | `flower.png` hors manifeste. Fichier **non supprimé** du disque. |
| B5 | ✅ | `docs/DEPLOIEMENT_O2SWITCH.md` réécrit. |
| B6 | ⏸️ | Reporté en V24 sur décision du client. |

---

## 13bis. `flower-new.png` — ✅ corrigé le 9 septembre 2026

**Ce n'était pas un bloquant nouveau, c'était le même bloquant que B2, sur un autre fichier.**
Validé par le client puis appliqué.

| | Valeur |
|---|---|
| Fichier | `public/images/residence-images/flower-new.png` |
| Poids avant | **7 280 Ko — 77 % du patch V23** |
| Dimensions | 3522 × 4917, soit **17,3 mégapixels** |
| Canal alpha | présent mais **totalement opaque** — 25 % du fichier ne sert à rien |
| Affichage réel | carré de `min(75.25vw, 490px)` avec `object-contain`, dans `residence/page.js:255` |
| Page concernée | `/residence` **et la page d'accueil** (`/` réexporte `residence`) |
| Facteur de surdimensionnement | ~7× même pour un écran retina 2× (980 px suffiraient) |

Variantes mesurées avant décision :

| Variante | Poids | Écart visuel à 490 px |
|---|---|---|
| **1100 px, palette q90, sans alpha — RETENUE** | **309 Ko** | RMSE 1,12/255 — soit 0,44 %, invisible |
| 980 px, palette q90, sans alpha | 250 Ko | RMSE 1,13/255 |

**Résultat appliqué : 7 454 563 → 309 Ko, soit −95,8 % (6,81 Mo économisés).**
3522 × 4917 RGBA → 1100 × 1536 RGB.

**Effet sur la livraison :** le ZIP passe de **~9,6 Mo à ~2,8 Mo**, et la page d'accueil ne
fait plus télécharger 7,3 Mo pour une image affichée dans un cadre de 490 px.

Contrôles après application :

- `flower-new.png` **toujours référencé** — `residence/page.js:255`, une occurrence, inchangée ;
- `flower.png` **toujours non référencé** — zéro occurrence dans `src` ;
- `flower.png` **toujours présent sur disque** (7 708 593 octets), simplement hors du patch ;
- nom, extension et format du fichier inchangés : **aucune ligne de code modifiée**,
  la page Résidence n'a pas été touchée ;
- original de 7,11 Mo sauvegardé hors dépôt avant remplacement.

---

## 14. Points non bloquants — à traiter après migration

**Priorité 1 (livraison V24, sécurité) :**

1. Brancher `src/lib/rateLimit.js` sur `/api/admin/login`, `reset-password/request`,
   `/api/eurofins/verify`, `verify-document` et `/api/contact` — le code est déjà écrit et testé.
2. Rendre le **code fiche relisable** : enregistrer `firstUsedAt` sans bloquer les lectures
   suivantes ; le code document reste à usage unique.
3. Supprimer le cookie `maya-reset-prefill` qui contient le mot de passe en Base64.
4. Supprimer les secrets de secours en dur (`admin-auth.js:11`, `eurofinsDocs.js:17`) et
   refuser le démarrage si `ADMIN_SECRET` ou `EUROFINS_DOC_SECRET` manquent.
5. **Prouver l'envoi SMTP en production** (`grep -oE '^[A-Z_0-9]+=' … | tr -d '='`), puis
   corriger le reset (erreur claire si SMTP absent), puis seulement envisager la 2FA
   derrière `ADMIN_2FA`.

**Priorité 2 :**

6. En-têtes HTTP : `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`,
   anti-framing, puis CSP en mode rapport, HSTS en dernier.
7. Uploads : plafond de taille, contrôle des octets magiques `%PDF-`, liste blanche
   d'extensions image, refus de SVG/HTML.
8. Écritures JSON atomiques (fichier temporaire + `rename`).
9. Sortir de Git `data/admin-credentials.json`, `eurofins-clients.json`,
   `eurofins-prospects.json`, `reset-tokens.json`, `sent-emails.log` ; compléter `.gitignore` ;
   auditer l'historique ; renouveler ce qui a été exposé.
10. Resynchroniser `ALLOWED_PATHS` de `server.js` avec `ALWAYS_ALLOWED` de `src/proxy.js`
    (`/heritage`, `/sitemap.xml`, `/robots.txt`, `/videos`, `/docs`, `/sound-design`).

**Priorité 3 :**

11. Étape 3 des analyses : rendu du mail WordPress `[maya_mail_eurofins]` et modale d'envoi.
12. Bouton « Ajouter les informations du miel » dans `ReplyForm.jsx`.
13. Saisir les données Eurofins réelles ; **ouvrir les PDF et vérifier `hmfLcVisDad` à l'œil**.
14. Optimiser `flower-new.png` (7,1 Mo) et `honey-hexagons.png` (2,9 Mo) ; migrer les
    32 `<img>` vers `next/image`.
15. Données structurées : `WebSite`, `BreadcrumbList`, puis `Product`.
16. Nettoyer `_deploy_v15..v18` (2,1 Go) et les ~700 Mo de vidéos non référencées.
17. Corriger les 13 erreurs ESLint de `src`. Ajouter des tests métier.
18. Décider du sort de `backend/maya-back-symfony` (dormant). Écrire un vrai `README.md`.
19. `deletePdfFile()` jamais appelé : traiter les PDF orphelins **sans jamais toucher aux
    deux rapports Eurofins authentiques**.

---

## 15. Décision finale

> **9 septembre 2026, après la 3ᵉ passe : B1 à B5 sont corrigés, B2bis aussi, B6 est
> tranché (report en V24). Plus aucun point bloquant. Prêt à fabriquer
> `update-mayalabdel-v23.zip`.**
>
> Build webpack `exit 0`, 132/132 pages, `ƒ Proxy (Middleware)` présent. `tsc --noEmit`
> `exit 0`. Manifeste de 40 fichiers, **~2,8 Mo**, audit d'exclusion 16/16.
> L'archive de 7,98 Go est supprimée.
>
> Les deux images en cause pesaient ensemble 16,2 Mo ; elles pèsent 604 Ko, sans écart
> visible à la taille d'affichage et sans qu'une ligne de code ait changé.

### Verdict initial (1ʳᵉ passe, conservé pour mémoire)

> **Migration V23 déconseillée en l'état — à relancer après correction de B1, B2, B3 et B4,
> et après arbitrage explicite de B6 (avis critique Next.js).**

Le code est prêt : build exit 0 sur 132 pages, TypeScript exit 0, admin complet, analyses
terminées aux étapes 1 et 2, SEO complet, aucun asset cassé. **Le seul obstacle réel est
l'archive** : celle du 6 septembre pèse 7,98 Go parce qu'elle contient treize anciens ZIP
et quatre dossiers de livraison obsolètes. Ce n'est pas le réseau qui a échoué, c'est le
périmètre du fichier.

Une fois les quatre exclusions faites et `propolis.png` ré-exportée, le patch tombe à une
dizaine de mégaoctets et la migration devient une opération de routine, identique à celle
validée en v22.

Les failles de sécurité critiques identifiées le 6 septembre restent toutes ouvertes, mais
**aucune n'est introduite par V23** : elles tournent déjà en production depuis la v20.
Migrer ne dégrade rien. Elles constituent le contenu naturel d'une V24, dans l'ordre donné
en §14.
