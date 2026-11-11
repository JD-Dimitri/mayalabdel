# MASTER HANDOFF — Maya l'Abdel® V23

**Document de reprise opérationnelle. Écrit le 9 septembre 2026.**
Destiné à Codex / ChatGPT ou à tout développeur reprenant le projet sans relire l'historique.

> **État en une phrase :** le code est prêt, les deux images qui bloquaient la livraison sont
> corrigées, l'archive défectueuse de 7,98 Go est supprimée — **il reste à fabriquer
> `update-mayalabdel-v23.zip` (~2,8 Mo, 40 fichiers) puis à migrer.** Aucun point bloquant.

---

## 1. État global du projet

| | |
|---|---|
| **Projet** | Maya l'Abdel® — site vitrine de miel de luxe de La Réunion |
| **Dépôt** | `maya-labdel-refonte-v1` (local : `C:\laragon\www\maya-labdel-refonte-v1`) |
| **Branche** | `develop` — rien de committé depuis `3a22854` |
| **Application active** | `frontend/maya-front-next` |
| **Stack** | Next.js **16.2.7** (App Router), React 19.2.4, next-intl 4.13.4, Tailwind 4, nodemailer 8, TypeScript 6 |
| **Langues** | 6 — `fr` (défaut, **sans préfixe**), `en`, `ar`, `zh`, `ja`, `ko` |
| **Hébergement** | o2switch, Passenger, Node 22, serveur custom `server.js` |
| **Version en ligne** | **v20** (commit `b1ee96e`) |
| **Version cible** | **V23** — patch cumulatif depuis v20 (couvre v21, v22 et le travail postérieur) |

### État par domaine

| Domaine | État | Détail |
|---|---|---|
| **Frontend public** | 🟢 proche final | 18 routes × 6 langues, 132/132 pages générées, **0 asset cassé** sur 51 références vérifiées |
| **Admin** | 🟢 complet | `/admin/gestion` livré avec toutes les fonctions demandées (voir §13) |
| **Analyses biologiques** | 🟢 étapes 1 et 2 faites | étape 3 (mail WordPress + modale d'envoi) non commencée |
| **SEO** | 🟢 le domaine le plus sain | metadata + canonical + hreflang sur les 18 routes, sitemap 108 URL |
| **Sécurité** | 🔴 dette importante | 4 points P0 ouverts, **tous antérieurs à V23 et déjà en production** (voir §14) |
| **o2switch** | 🟡 doc corrigée, migration à faire | procédure réécrite en `rsync`, `middleware.js` → `src/proxy.js` |
| **Build / TypeScript** | 🟢 verts | voir §7 |

---

## 2. Dernier objectif opérationnel

Préparer une **V23 propre et migrable**, dans cet ordre :

1. ✅ Corriger le problème du ZIP de 7,98 Go — **fait**
2. ✅ Optimiser les assets lourds (`propolis.png`, `flower-new.png`) — **fait**
3. ⏭️ **Créer `update-mayalabdel-v23.zip` propre** — *prochaine étape, procédure en §8-9*
4. ⏭️ Migrer vers o2switch — procédure en §10, **à ne pas exécuter sans validation**

---

## 3. Ce qui est terminé

### Frontend public

- 18 routes publiques routées par locale sous `src/app/[locale]/**`, générées pour les 6 langues.
- **Menu mobile** (`src/components/layout/MobileMenu.jsx`) : effet alvéoles/faisceau, verrou
  anti-double-activation (`RAPID_ACTIVATION_INTERVAL`) livré en v22.
- **Page Résidence** (`src/app/[locale]/residence/page.js`) : vidéo, logo hero en CSS
  (`logo-centre-hero.png` + `.rf-logo-line--reunion`), correctif du `min-h-screen` retiré de
  `<main>` qui décollait le footer sur les pages courtes en mobile.
- **`flower-new.png` est l'image utilisée** — `residence/page.js:255`, dans un cadre
  `min(75.25vw, 490px)` en `object-contain`.
- **`flower.png` n'est référencé nulle part** — vérifié par recherche exhaustive sur tout le
  frontend (0 occurrence hors copies `_deploy_*`). **Le fichier reste sur disque** (7 708 593
  octets), il est seulement exclu du patch.
- **Logo ENDEMIC** ajusté — `elegance-origines/page.js:168`,
  `endemic-black-bee-logo.png` (14 Ko), avec le commentaire de calibrage à 96,7 % de largeur.
- **`propolis.png` optimisé** — voir §4 (B2).

### Admin

`/admin/gestion` est **complet** (détail en §13). Contrairement à ce qu'annonce encore
`docs/PASSATION-CODEX-ANALYSES.md`, les boutons « Voir », « Tout réinitialiser » et
« Tout supprimer » sont livrés.

### Analyses biologiques & traçabilité — étapes 1 ET 2 faites

> ⚠️ **`docs/PASSATION-CODEX-ANALYSES.md` est périmé sur ce point** : il annonce l'étape 2
> comme restant à faire. Elle a été livrée depuis. **Ne pas la recommencer.**

**Étape 1** — modèle de données :
- `src/cms/types/product.ts` : `DocumentAuthenticityStatus`, `AnalysisParameterStatus`,
  `AnalysisParameter`, `AnalysisReportMetadata`, `PollenAnalysis`, `ProductAnalysis` ;
  `analysis` obligatoire sur `Product`, optionnel sur `ProductInput`.
- `src/cms/mock/productsRepository.ts` : `defaultAnalysis` (l. 109), `mergeAnalysis()` (l. 161),
  `withAnalysisDefaults()` (l. 148), branchés dans `mergeProduct` (l. 103), `list()` (l. 188)
  et `getById()` (l. 194).
- `src/cms/data/analysisParameters.ts` : catalogue des 22 paramètres standards,
  `createStandardParameters()`.

**Étape 2** — formulaire :
- `src/cms/components/ProductForm/AnalysesSection.tsx` (10 689 octets), importé
  `ProductForm.tsx:24` et **monté `ProductForm.tsx:141`**.
- Bouton « Charger les paramètres standards » (l. 197), tableau dynamique
  « + Ajouter une ligne » (l. 200), styles dans `formStyles.ts`.

**Compatibilité ascendante vérifiée :** `data/products.json` contient « Miel Tan Rouge »
**sans clé `analysis` sur disque**. Les deux seules portes de lecture (`list()`, `getById()`)
appliquent `withAnalysisDefaults()`. Aucun risque d'écran blanc.
**Règle à ne pas casser : toute nouvelle méthode de lecture doit passer par
`withAnalysisDefaults()`.**

**Invariants métier à respecter :**
- `value` et `uncertainty` sont des `string` — les rapports contiennent `<0.5` et `<30`,
  aucun type numérique ne représente l'opérateur. **Ne pas « corriger » en `number`.**
- `compliant` (`boolean | null`) est **saisi par l'admin, jamais déduit** — les valeurs guides
  sont à double seuil (« ≤ 40 mg/kg ou ≤ 80 origine tropicale »).
- `status` est **distinct** de `compliant` : `compliant: null` dit « non calculable », pas
  « douteux ».
- L'analyse pollinique n'existe **que** dans `pollenAnalysis`, jamais dans `parameters`.
- `reportMetadata` et `pollenAnalysis` fusionnent à deux niveaux ; `parameters` est
  **remplacé en bloc**.

### Build et TypeScript

Verts. Voir §7 pour les résultats exacts.

---

## 4. Ce qui a été corrigé — B1 à B5 (+ B2bis)

### B1 — ancien ZIP V23 de 7,98 Go ✅

**Le diagnostic clé de toute cette passation.** La migration du 6 septembre avait échoué
pendant l'envoi ; la cause supposée était un incident réseau/cPanel. **C'était faux.**

Le fichier `C:\Users\damou\Downloads\update-mayalabdel-v23.zip` pesait
**7 983 153 761 octets (7,98 Go)** pour 1 207 entrées. Il contenait :

- **13 anciennes archives ZIP imbriquées** (v8 à v22), ~4,5 Go à elles seules ;
- les 4 dossiers `_deploy_v15` à `_deploy_v18`, 2,1 Go ;
- l'intégralité de `public/`, qui pèse 1,2 Go dont ~700 Mo de vidéos jamais référencées.

**Cause racine :** avoir archivé le *dossier* du projet au lieu d'avoir listé les *fichiers*
à livrer.

**Correction :** fichier **supprimé** le 9 septembre 2026 sur accord explicite du client,
après contrôle d'identité par taille exacte. Aucun autre zip touché — `update-mayalabdel-v19-prod-complete-validated.zip`
(280 Mo), `update-mayalabdel-v22-prod-complete-final.zip` (285 Mo) et
`patch-mayalabdel-v19-responsive-reply.zip` sont intacts dans `Downloads`.
Procédure de packaging refondue (§8-9) : **liste explicite de fichiers, jamais un balayage de dossier.**

### B2 — `propolis.png` optimisé ✅

| | Avant | Après |
|---|---|---|
| Poids | **9 532 539 octets (9,09 Mo)** | **302 574 octets (295 Ko)** — **−96,8 %** |
| Dimensions | 4000 × 4000 | 900 × 900 |
| Canal alpha | présent, **totalement opaque** (25 % du fichier inutile) | supprimé |

Le fichier était passé de 38 Ko à 9,5 Mo (×250) pour une image affichée dans un cadre de
**420 px** (`.po-image { width: min(420px, 88vw) }`, 262,5 px en mobile), sur la page publique
`/signature-du-terroir/propolis-originelle` (ligne 130).

**Non-dégradation prouvée par mesure**, pas par impression : original et version corrigée
réduits à la taille d'affichage réelle puis comparés pixel par pixel →
**RMSE 0,94 sur 255, soit 0,37 %**. Contrôle visuel effectué en plus : granulé de la propolis
préservé, aucun banding sur le fond noir.

### B2bis — `flower-new.png` optimisé ✅

Découvert après B2 : une fois propolis corrigée, ce fichier représentait **77 % du patch**.

| | Avant | Après |
|---|---|---|
| Poids | **7 454 563 octets (7,11 Mo)** | **309 Ko** — **−95,8 %** |
| Dimensions | 3522 × 4917 (17,3 Mpx) | 1100 × 1536 |
| Canal alpha | présent, **totalement opaque** | supprimé |

Affichée dans un cadre de 490 px sur **la page d'accueil** (`/` réexporte `residence`).
**RMSE 1,12/255 à 490 px, soit 0,44 %.** Contrôle visuel : pétales, étamines jaunes et
dégradés sur fond noir intacts.

**Dans les deux cas, nom et format conservés** → **aucune ligne de code modifiée**, aucune
page publique touchée. Les originaux sont sauvegardés hors dépôt avant remplacement
(`flower-new.png` n'est pas suivi par Git : il n'existait aucune autre copie).

### B3 — `public/uploads/products/` exclu ✅

Contient une image de test locale de 7,4 Mo (`84feffda-f109-4779-9008-99b805ab1adb.png`).
**En production, ce dossier contient les images produit téléversées par le client depuis le
back-office.** Retiré du manifeste, ajouté aux exclusions `rsync` **et** à la liste des chemins
à préserver sur le serveur.

> C'est le piège le moins évident du projet : le dossier vit sous `public/`, donc une
> synchronisation naïve de `public/` écrase les uploads du client.

### B4 — `flower.png` exclu ✅

7 708 593 octets, **zéro référence** confirmée dans tout le frontend (remplacé par
`flower-new.png`). Exclu du patch. **Le fichier n'a pas été supprimé du disque.**

### B5 — documentation o2switch corrigée ✅

`docs/DEPLOIEMENT_O2SWITCH.md` réécrit :

- **`middleware.js` → `src/proxy.js` partout.** Next 16 a renommé la convention
  (`export async function proxy`). Tant que le fichier s'appelait `middleware.js`, Next 16 ne
  l'exécutait **jamais** — silencieusement, sans erreur : authentification admin et mode
  maintenance étaient inertes. La doc mentionnait encore `rm -f middleware.js`.
- **Procédure `rm -rf src public .next` supprimée.** Sur un patch cumulatif, elle effaçait
  tous les fichiers non refournis par le zip.
- Remplacée par : extraction dans un **dossier de transit** → contrôles de sécurité →
  `rsync --dry-run` **obligatoire** → `rsync` réel. `--delete` documenté comme réservé aux
  livraisons complètes, jamais aux patchs.
- Ajout de la divergence entre `ALWAYS_ALLOWED` (`src/proxy.js`) et `ALLOWED_PATHS`
  (`server.js`) — voir §14.
- Ajout d'une checklist post-mise-à-jour et de la règle « ne jamais archiver la racine ».

---

## 5. Décisions validées — à respecter

| Décision | Motif |
|---|---|
| **Next reste en 16.2.7 pour V23** | Ne pas mélanger une migration fonctionnelle avec une montée de dépendance sensible |
| **Montée Next reportée en V24** | `next@16.3.4` (non semver-major) corrige un avis **critique** ; V24 dédiée avec retest complet du proxy, de la maintenance, des locales, de l'admin et du serveur custom |
| **Jamais `npm audit fix --force`** | Casserait des dépendances validées ; `nodemailer@10` est un saut majeur qui toucherait l'envoi des codes clients |
| **Jamais Turbopack en production** | o2switch : build **obligatoirement** `npm run build -- --webpack` |
| **`next.config.mjs` doit conserver `experimental: { cpus: 1, workerThreads: false }`** | Sans cela le build o2switch échoue (`pthread_create`, `SIGABRT`) |
| **Préserver `.env.local`, `server.js`, `data/`, `private/`, `tmp/`, `public/uploads/products/`, `node_modules/`, `backups/`** | Propriété du serveur ; `data/` contient les codes clients déjà distribués |
| **Ne jamais supprimer les PDF Eurofins authentiques** | `private/eurofins-docs/` — `tan-red-honey-analysis.pdf` et `jamrose-honey-analysis.pdf` sont irremplaçables |
| **Ne pas livrer la 2FA avant preuve SMTP en production** | La 2FA et le reset dépendent des mêmes variables : l'activer sans envoi opérationnel verrouille le client hors de son back-office, sans recours |
| **Livraisons = patchs cumulatifs depuis v20**, pas livraisons complètes | v20 est la version en ligne |
| **Travail étape par étape**, annoncer les fichiers avant modification | Règle posée par le client |
| **Après chaque tâche, chapitre dans `docs/EXPLICATION_ETAPES_IA.md`** | Cours cumulatif du projet — **16 chapitres** à ce jour |

---

## 6. Derniers fichiers modifiés

Depuis le début de l'audit, **5 fichiers** ont été touchés, et rien d'autre :

| Fichier | Nature |
|---|---|
| `frontend/maya-front-next/public/images/propolis-images/propolis.png` | ré-export (B2) |
| `frontend/maya-front-next/public/images/residence-images/flower-new.png` | ré-export (B2bis) — **optimisation appliquée** |
| `docs/DEPLOIEMENT_O2SWITCH.md` | réécrit (B5) |
| `docs/BILAN_PRE_MIGRATION_V23.md` | **créé** puis mis à jour 3 fois |
| `docs/EXPLICATION_ETAPES_IA.md` | chapitre 16 ajouté puis complété |
| `docs/MASTER_HANDOFF_V23.md` | **ce document** |

**Aucun code applicatif modifié. Aucune page publique modifiée. Aucun ZIP créé.
`data/`, `private/eurofins-docs/` et `public/uploads/products/` intacts** (10 fichiers,
15 PDF, 1 fichier respectivement).

Les 22 fichiers modifiés + 22 non suivis restants dans `git status` sont le travail
**antérieur** (v21, v22, analyses étapes 1-2), pas des modifications de cette passation.

---

## 7. Dernières vérifications

### Build

```bash
cd frontend/maya-front-next
NEXT_TELEMETRY_DISABLED=1 npm run build -- --webpack
```

**Résultat : `exit 0`.**

```
▲ Next.js 16.2.7 (webpack)
  · cpus: 1
✓ Compiled successfully in 10.4s
  Finished TypeScript in 15.6s
✓ Generating static pages using 1 worker (132/132) in 5.8s
ƒ Proxy (Middleware)
```

- **132 pages sur 132**, aucune erreur, aucun avertissement de compilation.
- **`ƒ Proxy (Middleware)` présent** — contrôle obligatoire : sans cette ligne, l'auth admin
  et la maintenance seraient inertes sans le moindre message d'erreur.

### TypeScript

```bash
npx tsc --noEmit      # exit 0, aucune erreur
```

### ESLint (informatif, non bloquant)

`src` seul : **13 erreurs, 35 avertissements** — inchangé depuis le 6 septembre.
Projet entier (avec `_deploy_v15..v18`) : 65 / 168. Next 16 ne lance plus ESLint au build.

### `npm audit --omit=dev`

**6 vulnérabilités : 1 critique, 4 hautes, 1 modérée.** C'était 0 le 6 septembre.
La critique porte sur `next@16.2.7`. **Traitée en V24** (décision §5). Analyse d'exposition :
RCE Windows → non applicable (o2switch est Linux) ; contournement proxy Turbopack → non
applicable (webpack + 6 locales) ; RCE AVIF via `/_next/image` → **applicable**, bien que
`next/image` ne soit utilisé nulle part.

### Taille estimée du ZIP

**~2,8 Mo pour 40 fichiers** (3,25 Mo non compressés : 2,72 Mo d'assets quasi
incompressibles + 603 Ko de code compressible ×4).

Contre 7 983 153 761 octets pour l'archive du 6 septembre — un facteur **2 850**.

### Ancien ZIP de 7,98 Go

**SUPPRIMÉ** le 9 septembre 2026, sur accord explicite du client, après vérification de sa
taille exacte. Les autres archives de `Downloads` sont intactes.

### Aucun ZIP imbriqué

Audit d'exclusion passé sur le manifeste, **16 contrôles sur 16 à zéro occurrence** :
`*.zip` · `_deploy_v1*` · `data/` · `private/` · `tmp/` · `.next/` · `node_modules` · `.git/`
· `public/uploads/` · `flower.png` · `.env*` · `server.js` · `public/videos/` ·
`public/sound-design/` · `public/images/videos/` · `backend/`.

---

## 8. Packaging V23

### Principe

**Le ZIP se construit à partir d'une liste explicite de 40 fichiers, jamais par balayage
d'un dossier.** C'est la leçon de B1 : un balayage ramasse les 1,2 Go de `public/`, les
2,1 Go de `_deploy_v15..v18` et les treize anciennes archives.

Structure **non imbriquée** : `src/` et `public/` à la racine de l'archive, comme la v22.
Racine de référence : `frontend/maya-front-next/`.

### Le ZIP doit exclure

`.env.local` · `data/` · `private/` · `tmp/` · `.next/` · `node_modules/` · `.git/` ·
`server.js` · `public/uploads/products/` · `public/images/residence-images/flower.png` ·
tous les `*.zip` · `_deploy_v15` `_deploy_v16` `_deploy_v17` `_deploy_v18` · `output/` ·
`v21_patch/` · `public/videos/` · `public/sound-design/` · `public/images/videos/` ·
`backend/maya-back-symfony/` · tout dossier de scratchpad ou d'archive locale.

### ⚠️ Point à trancher — les documents `docs/`

La demande initiale mentionnait « docs mises à jour » parmi le contenu du ZIP.
**Recommandation : ne pas les inclure**, pour deux raisons :

1. `docs/` est à la **racine du dépôt**, pas dans `frontend/maya-front-next/`. Il ne
   correspond à aucun chemin de `apps/maya-front-next/` sur le serveur : l'inclure créerait
   un dossier qui n'a pas de raison d'exister en production.
2. Ces documents sont **internes** — audits de sécurité, passation, ce handoff. Les déposer
   sur le serveur de production est exactement le point SEC-18 du rapport du 6 septembre.

`public/docs/cours-architecture.html` est un **cas différent** : il est servi publiquement,
il a été modifié depuis la v20, il est **déjà en ligne**, et il est bien dans le manifeste
ci-dessous — l'inclure maintient la parité avec la production. *(Que ce cours doive rester
accessible sans authentification est une question distincte, à trancher séparément.)*

### Manifeste — 40 fichiers, relatifs à `frontend/maya-front-next/`

**Assets (6) :**
```
public/docs/cours-architecture.html
public/images/entree-residence/reunion-island-logo-style.png
public/images/propolis-images/propolis.png                        <- optimisé, 295 Ko
public/images/residence-images/flower-new.png                     <- optimisé, 309 Ko
public/images/residence-images/logo-reunion-island-extrait.png
public/images/residence-images/reunion-island-logo-new.png
```

**Code (34) :**
```
src/app/[locale]/elegance-origines/page.js
src/app/[locale]/layout.js
src/app/[locale]/residence/page.js
src/app/[locale]/signature-du-terroir/propolis-originelle/page.js
src/app/admin/gestion/ProduitsGestion.tsx
src/app/admin/layout.js
src/app/api/admin/products/[id]/access-codes/route.ts
src/app/api/admin/products/[id]/note/route.ts
src/app/api/admin/products/[id]/route.ts
src/app/api/admin/products/[id]/send/route.js
src/app/api/admin/products/bulk/route.ts
src/app/api/admin/reply/route.js
src/app/api/admin/translate/route.js
src/app/globals.css
src/app/layout.js
src/app/reception-mails-correspondance-privee/ReplyForm.jsx
src/cms/components/AccessCodeManager.tsx
src/cms/components/ProductForm/AnalysesSection.tsx
src/cms/components/ProductForm/ProductForm.tsx
src/cms/components/ProductForm/formStyles.ts
src/cms/components/ProductList.tsx
src/cms/components/ProductViewModal.tsx
src/cms/data/analysisParameters.ts
src/cms/mock/accessCodesRepository.ts
src/cms/mock/productNotesRepository.ts
src/cms/mock/productsRepository.ts
src/cms/services/accessCodeService.ts
src/cms/services/productService.ts
src/cms/types/product.ts
src/components/layout/BackButton.jsx
src/components/layout/MobileMenu.jsx
src/data/translations.js
src/lib/rateLimit.js
src/lib/translate.js
```

> Note : `src/lib/rateLimit.js` est livré mais **n'est importé nulle part** — il est prêt à
> être branché en V24 (§14). Le livrer maintenant évite un aller-retour.

---

## 9. Commandes PowerShell exactes

> ⚠️ **Piège technique important.** Plusieurs chemins contiennent des crochets
> (`[locale]`, `[id]`), que PowerShell interprète comme des **jokers**. `Test-Path`,
> `Copy-Item` et `New-Item` échouent silencieusement dessus. Le script ci-dessous utilise
> `-LiteralPath` et les méthodes .NET `[System.IO.*]` pour cette raison. **Ne pas le
> « simplifier » en `Copy-Item -Path`.**

### 9.0 — Supprimer l'ancien ZIP (DÉJÀ FAIT le 09/09/2026)

```powershell
# Conservé pour mémoire — le fichier a déjà été supprimé.
$Old = 'C:\Users\damou\Downloads\update-mayalabdel-v23.zip'
if (Test-Path -LiteralPath $Old) {
    $size = (Get-Item -LiteralPath $Old).Length
    Write-Host "Taille : $size octets"
    if ($size -eq 7983153761) { Remove-Item -LiteralPath $Old -Force; Write-Host 'Supprime.' }
    else { Write-Host 'TAILLE INATTENDUE - suppression annulee.' }
} else { Write-Host 'Absent - deja supprime. OK.' }
```

### 9.1 — Préparer le staging et copier uniquement les fichiers utiles

```powershell
$ErrorActionPreference = 'Stop'

$Root    = 'C:\laragon\www\maya-labdel-refonte-v1\frontend\maya-front-next'
$Staging = 'C:\laragon\www\maya-labdel-refonte-v1\.staging-v23'
$Zip     = 'C:\laragon\www\maya-labdel-refonte-v1\update-mayalabdel-v23.zip'

$Files = @(
  'public/docs/cours-architecture.html'
  'public/images/entree-residence/reunion-island-logo-style.png'
  'public/images/propolis-images/propolis.png'
  'public/images/residence-images/flower-new.png'
  'public/images/residence-images/logo-reunion-island-extrait.png'
  'public/images/residence-images/reunion-island-logo-new.png'
  'src/app/[locale]/elegance-origines/page.js'
  'src/app/[locale]/layout.js'
  'src/app/[locale]/residence/page.js'
  'src/app/[locale]/signature-du-terroir/propolis-originelle/page.js'
  'src/app/admin/gestion/ProduitsGestion.tsx'
  'src/app/admin/layout.js'
  'src/app/api/admin/products/[id]/access-codes/route.ts'
  'src/app/api/admin/products/[id]/note/route.ts'
  'src/app/api/admin/products/[id]/route.ts'
  'src/app/api/admin/products/[id]/send/route.js'
  'src/app/api/admin/products/bulk/route.ts'
  'src/app/api/admin/reply/route.js'
  'src/app/api/admin/translate/route.js'
  'src/app/globals.css'
  'src/app/layout.js'
  'src/app/reception-mails-correspondance-privee/ReplyForm.jsx'
  'src/cms/components/AccessCodeManager.tsx'
  'src/cms/components/ProductForm/AnalysesSection.tsx'
  'src/cms/components/ProductForm/ProductForm.tsx'
  'src/cms/components/ProductForm/formStyles.ts'
  'src/cms/components/ProductList.tsx'
  'src/cms/components/ProductViewModal.tsx'
  'src/cms/data/analysisParameters.ts'
  'src/cms/mock/accessCodesRepository.ts'
  'src/cms/mock/productNotesRepository.ts'
  'src/cms/mock/productsRepository.ts'
  'src/cms/services/accessCodeService.ts'
  'src/cms/services/productService.ts'
  'src/cms/types/product.ts'
  'src/components/layout/BackButton.jsx'
  'src/components/layout/MobileMenu.jsx'
  'src/data/translations.js'
  'src/lib/rateLimit.js'
  'src/lib/translate.js'
)

if (Test-Path -LiteralPath $Staging) { Remove-Item -LiteralPath $Staging -Recurse -Force }
[System.IO.Directory]::CreateDirectory($Staging) | Out-Null

$missing = @()
foreach ($rel in $Files) {
    $src = Join-Path $Root ($rel -replace '/', '\')
    if (-not (Test-Path -LiteralPath $src)) { $missing += $rel; continue }
    $dst = Join-Path $Staging ($rel -replace '/', '\')
    [System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($dst)) | Out-Null
    [System.IO.File]::Copy($src, $dst, $true)
}

if ($missing.Count -gt 0) {
    Write-Host "FICHIERS MANQUANTS :" -ForegroundColor Red
    $missing | ForEach-Object { Write-Host "   $_" }
    throw "Manifeste incomplet - ne pas creer le ZIP."
}

$n = (Get-ChildItem -LiteralPath $Staging -Recurse -File).Count
Write-Host "Staging pret : $n fichiers (attendu : 40)"
```

### 9.2 — Garde-fou avant compression

```powershell
$forbidden = Get-ChildItem -LiteralPath $Staging -Recurse -Force | Where-Object {
    $_.FullName -match '\\(data|private|tmp|node_modules|\.next|\.git|_deploy_v\d+)\\' -or
    $_.FullName -match '\\public\\uploads\\'                                            -or
    $_.Name     -match '^\.env'                                                          -or
    $_.Name     -eq   'server.js'                                                        -or
    $_.Name     -eq   'flower.png'                                                       -or
    $_.Extension -eq  '.zip'                                                             -or
    $_.Extension -in  @('.mp4','.wav','.mp3')
}

# Exception EXPLICITE et UNIQUE : deux modules de code du manifeste vivent dans un dossier
# nomme "data" (src/data, src/cms/data). Ce ne sont PAS le data/ racine (codes clients).
# Sans cette liste, le motif ci-dessus les bloque a tort (faux positif constate le 24/09/2026).
# Ne rien ajouter a cette liste sans l'avoir justifie fichier par fichier.
$CodeDataOk = @(
    "$Staging\src\data",     "$Staging\src\data\translations.js",
    "$Staging\src\cms\data", "$Staging\src\cms\data\analysisParameters.ts"
)
$forbidden = $forbidden | Where-Object { $CodeDataOk -notcontains $_.FullName }

# Interdiction stricte a la racine de l'archive (= racine de l'application sur le serveur)
foreach ($d in 'data', 'private', 'tmp') {
    if (Test-Path -LiteralPath (Join-Path $Staging $d)) { throw "$d/ present a la racine - ne pas creer le ZIP." }
}

if ($forbidden) {
    Write-Host "CHEMINS INTERDITS DETECTES :" -ForegroundColor Red
    $forbidden | ForEach-Object { Write-Host "   $($_.FullName)" }
    throw "Ne pas creer le ZIP."
}
Write-Host "Garde-fou : OK, aucun chemin interdit." -ForegroundColor Green
```

> ⚠️ **Faux positif corrigé le 24 septembre 2026.** La version d'origine de ce garde-fou
> interdisait tout dossier nommé `data`, où qu'il soit. Elle bloquait donc à tort
> `src/data/translations.js` et `src/cms/data/analysisParameters.ts`, qui figurent au manifeste.
> La correction n'affaiblit aucun motif : elle autorise **ces deux chemins exacts et rien
> d'autre**, et ajoute une interdiction stricte de `data/`, `private/` et `tmp/` à la racine.

### 9.3 — Créer le ZIP

```powershell
Add-Type -AssemblyName System.IO.Compression.FileSystem
if (Test-Path -LiteralPath $Zip) { Remove-Item -LiteralPath $Zip -Force }

# $false en dernier argument = structure NON imbriquee (src/ et public/ a la racine)
[System.IO.Compression.ZipFile]::CreateFromDirectory(
    $Staging, $Zip, [System.IO.Compression.CompressionLevel]::Optimal, $false)

$mb = [math]::Round((Get-Item -LiteralPath $Zip).Length / 1MB, 2)
Write-Host "ZIP cree : $Zip  --  $mb Mo  (attendu : ~2,8 Mo)"
if ($mb -gt 50) { throw "ZIP > 50 Mo : le perimetre a derape, ne pas envoyer." }
```

### 9.4 — Contrôler le contenu du ZIP

```powershell
Add-Type -AssemblyName System.IO.Compression.FileSystem
$z = [System.IO.Compression.ZipFile]::OpenRead($Zip)
try {
    $names = $z.Entries | ForEach-Object { $_.FullName }
    Write-Host "Entrees : $($names.Count)  (attendu : 40)"

    $patterns = @(
        '(^|/)data/', '(^|/)private/', '(^|/)tmp/', '(^|/)\.next/',
        'node_modules', '(^|/)\.git/', '^public/uploads/',
        'flower\.png$', '\.env', '(^|/)server\.js$', '\.zip$', '_deploy_v\d+',
        '\.(mp4|wav|mp3)$'
    )
    # Seules exceptions autorisees : les deux modules de code places dans un dossier "data"
    $CodeDataOk = @('src/data/translations.js', 'src/cms/data/analysisParameters.ts')

    $bad = $false
    foreach ($p in $patterns) {
        $hit = $names | Where-Object { $_ -match $p -and $CodeDataOk -notcontains $_ }
        if ($hit) { $bad = $true; Write-Host "INTERDIT ($p) :" -ForegroundColor Red; $hit | ForEach-Object { Write-Host "   $_" } }
        else      { Write-Host ("OK  {0,-22} 0 occurrence" -f $p) -ForegroundColor Green }
    }

    # Interdiction stricte a la racine de l'archive, sans aucune exception
    foreach ($p in '^data/', '^private/', '^tmp/') {
        $hit = $names | Where-Object { $_ -match $p }
        if ($hit) { $bad = $true; Write-Host "INTERDIT racine ($p) :" -ForegroundColor Red; $hit | ForEach-Object { Write-Host "   $_" } }
        else      { Write-Host ("OK  {0,-22} 0 occurrence (racine)" -f $p) -ForegroundColor Green }
    }

    if ($names -notcontains 'public/images/residence-images/flower-new.png') {
        $bad = $true; Write-Host "flower-new.png ABSENT du ZIP !" -ForegroundColor Red
    }
    if ($bad) { throw "ZIP NON CONFORME - ne pas envoyer." }
    Write-Host "`nZIP CONFORME - pret a envoyer." -ForegroundColor Green
}
finally { $z.Dispose() }
```

### 9.5 — Nettoyage

```powershell
Remove-Item -LiteralPath $Staging -Recurse -Force
```

---

## 10. Migration o2switch — NE PAS EXÉCUTER SANS VALIDATION

> Aucune de ces commandes n'a été exécutée. Serveur : `/home/fulu7537`.
> Application active : `/home/fulu7537/apps/maya-front-next`.
> Point d'entrée Passenger : `/home/fulu7537/public_html` — **ne jamais y déposer le zip**.

### 10.1 — Upload

Déposer `update-mayalabdel-v23.zip` dans `/home/fulu7537/`.
**Jamais** dans `public_html`, **jamais** directement dans `apps/maya-front-next`.

### 10.2 — Sauvegarde (obligatoire, avant tout)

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

**Ne pas continuer** tant que l'archive n'apparaît pas avec une taille plausible.

### 10.3 — Extraction dans un dossier de transit

```bash
cd /home/fulu7537
rm -rf staging-v23 && mkdir -p staging-v23
unzip -q -o update-mayalabdel-v23.zip -d staging-v23

# Contrôles — doivent TOUS ne rien retourner :
find staging-v23 \( -name '.env*' -o -name 'server.js' -o -name '*.zip' \) -print
find staging-v23 -type d \( -name 'data' -o -name 'private' -o -name 'tmp' \
  -o -name 'node_modules' -o -name '.next' -o -name '.git' -o -name '_deploy_*' \) -print
find staging-v23 -path '*/public/uploads/*' -print
find staging-v23 -name 'flower.png' -print

# Doit afficher 40 :
find staging-v23 -type f | wc -l
du -sh staging-v23        # ~3 Mo
```

Si l'un de ces contrôles retourne quelque chose : **arrêter**, refaire le zip côté poste
de développement. Ne pas corriger à la main sur le serveur.

### 10.4 — `rsync` vers l'application

```bash
cd /home/fulu7537

RSYNC_EXCLUDES=(
  --exclude='.env.local'
  --exclude='.env*'
  --exclude='server.js'
  --exclude='data/'
  --exclude='private/'
  --exclude='tmp/'
  --exclude='backups/'
  --exclude='node_modules/'
  --exclude='.next/'
  --exclude='.git/'
  --exclude='public/uploads/'
  --exclude='_deploy_*/'
  --exclude='*.zip'
)

# 1) SIMULATION — obligatoire, a relire ligne par ligne
rsync -av --dry-run "${RSYNC_EXCLUDES[@]}" staging-v23/ apps/maya-front-next/

# 2) REEL — seulement si la simulation ne montre que des fichiers attendus
rsync -av "${RSYNC_EXCLUDES[@]}" staging-v23/ apps/maya-front-next/
```

- **La barre oblique finale de `staging-v23/` est significative.** Sans elle, rsync crée
  `apps/maya-front-next/staging-v23/` au lieu de fusionner.
- **Pas de `--delete`** : c'est un patch cumulatif, il ne contient que 40 fichiers.
  `--delete` supprimerait tout le reste de l'application.

### 10.5 — Contrôles immédiats après rsync

```bash
cd /home/fulu7537/apps/maya-front-next
ls -la .env.local server.js
ls data/ | wc -l
ls private/eurofins-docs/ | wc -l
ls public/uploads/products/ | wc -l
grep -n "cpus" next.config.mjs        # doit afficher cpus: 1
ls -la src/proxy.js                    # doit exister
```

### 10.6 — Dépendances et build

```bash
source /home/fulu7537/nodevenv/apps/maya-front-next/22/bin/activate
cd /home/fulu7537/apps/maya-front-next
npm install --omit=dev
rm -rf .next/cache
NEXT_TELEMETRY_DISABLED=1 npm run build -- --webpack
```

Attendu : `exit 0`, **132/132 pages**, et la ligne **`ƒ Proxy (Middleware)`**.
Si la ligne Proxy manque : **s'arrêter**, ne pas redémarrer.

### 10.7 — Redémarrage Passenger

```bash
mkdir -p tmp && touch tmp/restart.txt
```

### 10.8 — Nettoyage (après validation seulement)

```bash
cd /home/fulu7537 && rm -rf staging-v23
```

### 10.9 — Retour arrière

```bash
cd /home/fulu7537
tar -xzf backups/maya-front-next_AVANT_V23_<horodatage>.tar.gz -C apps/maya-front-next
cd apps/maya-front-next && touch tmp/restart.txt
```

---

## 11. Exclusions rsync impératives

Le `rsync` vers o2switch **doit préserver**, sans exception :

| Chemin | Conséquence d'une perte |
|---|---|
| `.env.local` | Sessions et jetons PDF forgeables, envoi d'e-mails cassé |
| `server.js` | Site injoignable, verrou maintenance perdu |
| `data/` | **Codes clients déjà distribués perdus, irrécupérables** |
| `private/` | **Rapports Eurofins authentiques perdus, irréversible** |
| `tmp/` | Redémarrage Passenger à recréer |
| `public/uploads/products/` | Images produit téléversées par le client perdues |

Plus, par bon sens : `node_modules/` et `backups/`.

> `public/uploads/products/` est le plus facile à oublier — il vit sous `public/`.

---

## 12. Checklist post-migration

### Routing réel — à lire avant de tester

- **Domaine canonique : `https://www.mayalabdel.com`** — confirmé, constante `SITE_URL`
  dans `src/lib/seo.js`. Canoniques, sitemap et hreflang pointent tous vers `www`.
- **`localePrefix: "as-needed"`** : la langue par défaut (français) **n'a pas de préfixe**.

| | |
|---|---|
| ✅ | `https://www.mayalabdel.com/residence` — français |
| ✅ | `https://www.mayalabdel.com/en/residence` — anglais |
| ❌ | `https://www.mayalabdel.com/fr/residence` — **n'existe pas, ne pas tester** |

### URLs à tester

| URL | Attendu |
|---|---|
| `https://www.mayalabdel.com/` | 200 (accueil, réexporte `residence`) |
| `https://mayalabdel.com/` | 301 → `www` |
| `http://www.mayalabdel.com/` | 301 → `https` |
| `/residence` | 200 |
| `/elegance-origines` | 200 — logo ENDEMIC, bouton vidéo |
| `/signature-du-terroir` | 200 |
| `/signature-du-terroir/propolis-originelle` | 200 — **image allégée (295 Ko)** |
| `/exigence` | 200 |
| `/heritage` | 200 |
| `/recherches-apicoles` | 200 |
| `/correspondance-privee` | 200 |
| `/acces-analyses-eurofins` | 200 |
| `/en/residence` | 200, `<html lang="en">` |
| `/ar/residence` | 200, `dir="rtl"` |
| `/exigence/analyses-eurofins` | 301 → `/acces-analyses-eurofins` |
| `/gestion` | 301 → `/admin/gestion` |
| `/admin` | 307 → `/admin/login` sans session |
| `/admin/gestion` | 307 → `/admin/login` sans session |
| `/robots.txt` | 200, `Disallow: /admin` |
| `/sitemap.xml` | 200, **108 URL**, hreflang présents |
| `/api/admin/products` | **401** sans session |
| `/api/eurofins/pdf` | **400** sans jeton |
| `/audio/bee-hive.mp3` | 200, `audio/mpeg` |
| `/videos/endemic-black-bee.mp4` | 200 |

### Tests fonctionnels

**Public** — navigation desktop ; mobile 320 px et 390 px ; menu mobile et effet
alvéoles/faisceau ; double-tap rapide sur le burger (verrou v22) ; page Résidence (vidéo,
logo hero, **image fleur allégée**, footer collé au contenu) ; Élégance & Origines (logo
ENDEMIC, bouton vidéo) ; **page Propolis : vérifier que l'image s'affiche correctement** ;
bascule sur les 6 langues ; formulaire de contact avec réception réelle.

**Maintenance** — activer `data/maintenance.json` → visiteur redirigé vers `/maintenance` ;
chemins de `ALWAYS_ALLOWED` en 200 ; `robots.txt` et `sitemap.xml` en 200 ; **admin
connecté : accès complet au site** ; désactiver → retour normal. Vérifier aussi
`server.js MAINTENANCE_ENABLED`, qui prime sur le JSON.

**Admin** — voir §13.

**Données** — après migration : `data/products.json` contient toujours les fiches du client,
`data/product-access-codes.json` ses 58 paires, `ls private/eurofins-docs/ | wc -l` = 15,
`ls public/uploads/products/` inchangé.

**Logs** — journaux Passenger/Node après redémarrage, aucune erreur au premier chargement
de chaque page publique.

---

## 13. Admin — état

### Ce qui est livré

| Élément | Emplacement |
|---|---|
| Liste des fiches | `src/cms/components/ProductList.tsx` |
| Bouton **« Voir »** + modale lecture seule | `ProductList.tsx:120`, `src/cms/components/ProductViewModal.tsx` |
| Bouton **« Envoyer »** (fiche **sans** les codes) | `src/app/api/admin/products/[id]/send/route.js` |
| **Codes produits / codes Eurofins** en modale | `src/cms/components/AccessCodeManager.tsx` |
| Bouton **« Tester les codes »** → `/acces-analyses-eurofins` | `AccessCodeManager.tsx:240` |
| Suppression d'une paire de codes (méthode `DELETE`) | `api/admin/products/[id]/access-codes/route.ts` |
| Bouton **« Tout réinitialiser »** | `ProduitsGestion.tsx:123` |
| Bouton **« Tout supprimer »** | `ProduitsGestion.tsx:124` |
| Confirmation par saisie + décompte préalable | `ProduitsGestion.tsx:163`, `GET /api/admin/products/bulk` |
| **Notes internes** | `api/admin/products/[id]/note/`, `src/cms/mock/productNotesRepository.ts` |
| **Section Analyses** montée dans le formulaire | `ProductForm.tsx:141` ← `AnalysesSection.tsx` |

**Formulaire produit — 8 sections montées** : Identification, Produit, Provenance,
Présentation, Documents, Galerie, Paramètres, **Analyses**.

**Point de sécurité métier vérifié :** `delete_all` supprime fiches + codes + notes mais
**ne touche pas à `private/eurofins-docs/`**. `deletePdfFile()` n'est jamais appelé.
Les rapports authentiques survivent à un « Tout supprimer ».

### Ce qui reste à faire

- ❌ Bouton **« Ajouter les informations du miel »** dans le formulaire de réponse aux mails
  (`src/app/reception-mails-correspondance-privee/ReplyForm.jsx`) — demandé, non commencé.
- ❌ **Étape 3 des analyses** : rendu du mail façon modèle WordPress
  (snippet `MAILS OBTENTION CODES CLIENTS V11 (V7) [maya_mail_eurofins]`, 38 000 caractères,
  table `snippets` du `database.sql` extrait de la sauvegarde `.wpress` du 28 avril 2026) et
  modale d'envoi. Palette orange `#fe9100` sur fond `#0d0d0d`, rangée de drapeaux `me-flags-row`.
- ❌ Saisie des données Eurofins réelles (tableaux dans `docs/PASSATION-CODEX-ANALYSES.md` §4).

### À tester manuellement après migration

1. Login admin ; mauvais mot de passe → message générique ; session 30 min glissantes ; logout.
2. `/admin/gestion` : liste, bouton « Voir » + modale, codes en modale, « Tester les codes ».
3. « Tout réinitialiser » et « Tout supprimer » : **ouvrir la modale, vérifier le décompte,
   puis ANNULER.** 53 codes distribués sont en jeu.
4. **Test décisif de compatibilité ascendante** : ouvrir la fiche **« Miel Tan Rouge »**.
   La section Analyses doit s'afficher **vide, sans écran blanc**. Cette fiche n'a pas de clé
   `analysis` sur disque ; c'est `withAnalysisDefaults()` qui la complète en mémoire.
5. Bouton « Charger les paramètres standards », ajout/suppression de ligne du tableau,
   enregistrement puis réouverture.
6. Parcours Eurofins : code fiche valide → fiche affichée ; **même code une 2ᵉ fois →
   actuellement refusé** (comportement connu, corrigé en V24) ; code document → PDF servi ;
   attendre 10 min → lien expiré.

### Données locales (ne partent pas en production)

3 fiches dans `data/products.json` : « Miel Tan Rouge » (53 codes, **sans `analysis` sur
disque**), « test », « TEST CODEX - Miel fictif ». 58 paires de codes (55 fiche + 56 document
disponibles). 15 PDF dans `private/eurofins-docs/`, dont **2 authentiques**
(`tan-red-honey-analysis.pdf`, `jamrose-honey-analysis.pdf`), 2 explicitement factices,
5 sans marque d'authenticité.

---

## 14. Sécurité — dettes restantes

**Aucune de ces failles n'est introduite par V23.** Elles tournent toutes en production
depuis la v20. Migrer V23 ne dégrade rien. Référence complète :
`docs/RAPPORT-COMPLET-AUDIT-SECURITE-CHATGPT-2026-09-06.md`.

### À faire en V24 — priorité 1

| # | Point | Détail |
|---|---|---|
| SEC-03 | **`rateLimit.js` existe mais n'est branché nulle part** | Recherche exhaustive : **zéro import**. Ni login, ni reset, ni `/api/eurofins/verify`, ni `verify-document`, ni contact. Le code est écrit et testé (11 tests) — il ne reste qu'à le brancher. |
| SEC-04 | **Codes fiche encore consommables** | `accessCodeService.ts` : `markFicheUsed()` est appelé à la 1ʳᵉ lecture et `ficheCodeStatus === "used"` bloque toute relecture. Le champ est `ficheUsedAt`, **il n'existe pas de `firstUsedAt`**. Format `NN-NNN/NNN` séquentiel et devinable → un attaquant qui énumère **brûle les codes des vrais clients**. Comportement voulu : code fiche **relisible**, `firstUsedAt` enregistré sans blocage ; code document reste à usage unique. |
| SEC-02 | **Mot de passe dans un cookie lisible par JavaScript** | `api/admin/reset-password/confirm/route.js:23` pose `maya-reset-prefill` (`httpOnly:false`) contenant `identifiant\|mot_de_passe` en Base64, lu par `src/app/admin/login/page.jsx:52`. À supprimer. |
| SEC-01 | **Secrets de secours en dur** | `src/lib/admin-auth.js:11` → `process.env.ADMIN_SECRET \|\| "maya-labdel-changez-ce-secret-en-production"` ; `src/lib/eurofinsDocs.js:17` → idem pour `EUROFINS_DOC_SECRET`. Si la variable manque en prod, sessions et jetons PDF sont forgeables. **`EUROFINS_DOC_SECRET` est absent du `.env.local` local — état en production inconnu.** |
| SEC-08 | **Reset password fragile** | Retourne `{ok:true}` même quand `SMTP_HOST` est absent (rien n'est envoyé). Jeton en clair dans un fichier **global** (`data/reset-tokens.json`, un seul à la fois, écrasé), comparé par `!==`. Sessions non révoquées après changement. Règle voulue : adresse inconnue → succès silencieux ; **config serveur absente → erreur claire côté serveur, message générique côté client, sans jamais nommer les variables**. |
| — | **Prouver le SMTP en production** | `grep -oE '^[A-Z_0-9]+=' /home/fulu7537/apps/maya-front-next/.env.local \| tr -d '='` — liste les noms, jamais les valeurs. Doivent figurer `ADMIN_EMAIL`, `SMTP_HOST/PORT/USER/PASS`, `NEXT_PUBLIC_BASE_URL`, `EUROFINS_DOC_SECRET`. |
| — | **Montée `next@16.3.4`** | Avis critique. Retest complet du proxy, maintenance, locales, admin, serveur custom. |

### À faire plus tard — priorité 2

- **SEC-09 — 2FA non implémentée.** Aucune occurrence de `ADMIN_2FA` dans `src`.
  ⚠️ **Ne pas la livrer avant preuve SMTP.** Spécification validée : `ADMIN_2FA` absent ou
  `off` = comportement actuel ; code à 6 chiffres, stocké en **HMAC**, expiration 10 min,
  limiteur sur la vérification, défi détruit après trop d'essais, **aucun login accordé si
  l'envoi échoue**.
- **SEC-10 — En-têtes de sécurité absents.** `next.config.mjs` ne définit **aucun** `headers()`.
  Ordre recommandé : `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`,
  anti-framing, puis CSP en mode **rapport**, HSTS **en dernier**.
- **SEC-06 — Uploads sans limite stricte.** `Buffer.from(await file.arrayBuffer())` sans
  plafond de taille. `saveUploadedPdf` force l'extension `.pdf` sans jamais inspecter l'en-tête
  `%PDF-`. `saveProductImage` conserve **l'extension d'origine** et écrit sous `public/` :
  un `.svg` ou `.html` devient une ressource servie depuis le domaine.
- **SEC-12 — Écritures JSON sans verrou.** Lecture → modification → réécriture intégrale,
  sans renommage atomique. Deux requêtes simultanées peuvent perdre des données.
- **SEC-05 — Fichiers `data/` suivis dans l'historique Git.** `data/admin-credentials.json`
  (hash du mot de passe admin), `eurofins-clients.json`, `eurofins-prospects.json`,
  `eurofins-products.json`, `reset-tokens.json`, `sent-emails.log` (nom, adresse et corps de
  message des visiteurs) sont dans `git ls-files`. L'historique les conserve même après
  retrait. **Bloque toute publication du dépôt.** `.gitignore` ne couvre pas non plus les JSON
  métier récents (`products.json`, `product-access-codes.json`, `product-admin-notes.json`) —
  un `git add -A` les committerait.
- **Divergence `ALLOWED_PATHS` / `ALWAYS_ALLOWED`.** `server.js` (serveur) et `src/proxy.js`
  maintiennent chacun leur liste de chemins autorisés en maintenance. `server.js` ne contient
  ni `/heritage`, ni `/sitemap.xml`, ni `/robots.txt`, ni `/videos`, `/docs`, `/sound-design`.
  **Sans effet tant que `MAINTENANCE_ENABLED = false`** ; si la maintenance serveur est
  réactivée, ces routes tomberont.
- SEC-13 unicité des codes · SEC-14 lien PDF irrécupérable après 10 min · SEC-11 CSRF
  seulement implicite · SEC-15 données personnelles dans `sent-emails.log` sans rétention ·
  SEC-17 traduction de correspondances par un tiers · SEC-20 backend Symfony dormant.

### Non bloquant pour V23

**Tous les points ci-dessus.** Ils sont antérieurs et déjà en production. Le seul arbitrage
de sécurité de V23 — la montée de Next — a été **explicitement reporté en V24** par le client.

---

## 15. SEO

### Ce qui est en place

- **`src/app/robots.js`** — `allow: "/"`, `disallow` : `/admin`,
  `/reception-mails-correspondance-privee`, `/api/`, `/maintenance`, `/entree-residence`.
- **`src/app/sitemap.js`** — 18 routes × 6 langues = **108 URL**, chacune avec son bloc
  `alternates.languages` complet. Statique dans le build (`○`), autorisé en maintenance.
- **Metadata** — chaque route publique a son `layout.js` avec `generateMetadata(locale)` :
  `title`, `description`, **canonical**, **6 hreflang**, `openGraph` (avec `og:locale` mappé),
  `twitter: summary_large_image`. **18 routes couvertes, aucune oubliée.** Titres et
  descriptions composés depuis `translations.js`, donc réellement traduits.
- **`noindex` admin** — ✅ `robots: { index: false, follow: false }` dans `src/app/admin/layout.js`,
  + `Disallow` dans `robots.txt`.
- **`noindex` `/entree-residence`** — ✅ présent, hors sitemap.
- **Données structurées** — `Organization` + `PostalAddress` dans `src/app/layout.js`.

### À vérifier / à faire

- ⚠️ **`/maintenance` n'a pas de balise `robots` noindex** — seulement le `Disallow` dans
  `robots.txt`. À ajouter.
- ⚠️ **Redirections `mayalabdel.com` → `www` et `http` → `https`** : relèvent d'Apache /
  `.htaccess` côté o2switch, **à vérifier après migration**. Sans elles, les URL sont
  dupliquées pour les moteurs.
- **Données structurées manquantes**, par ordre d'utilité : `WebSite` (avec `inLanguage`),
  `BreadcrumbList` (sous-pages de `signature-du-terroir` et `exigence`), `Product` (fiches
  miel, après l'étape 3 des analyses). `FAQPage` seulement si une vraie FAQ est rédigée.

### Assets

**Corrigés :** `propolis.png` 9,09 Mo → 295 Ko · `flower-new.png` 7,11 Mo → 309 Ko.
Ensemble : **16,2 Mo → 604 Ko**, sans écart visible et sans modification de code.

**Restants, non bloquants :**
- `honey-hexagons.png` 2,9 Mo (utilisée).
- `reunion-island-logo-style.png` 1 039 Ko (utilisée) — asset le plus lourd du patch.
- `reunion-island-logo-new.png` (927 Ko) et `logo-reunion-island-extrait.png` (152 Ko) :
  **référencés nulle part**, embarqués par défaut, ≈ 1 Mo. Probablement destinés à un travail
  à venir. Les retirer est une simple décision.
- **32 balises `<img>`** au lieu de `next/image` — pas de `srcset`, pas de lazy automatique,
  pas de WebP/AVIF. `next/image` n'est utilisé **nulle part** dans le projet.
- ~700 Mo de vidéos et de sons **jamais référencés** dans `public/` (déjà en ligne, hors patch).

### À tester après migration

Poids réel de la page Propolis et de la page d'accueil ; `sitemap.xml` (108 URL, hreflang) ;
`robots.txt` ; canonique `www` ; `<html lang>` correct sur les 6 langues ; `dir="rtl"` en arabe.

---

## 16. Risques

### Risques bloquants avant le ZIP

**Aucun.** B1 à B5 et B2bis sont corrigés, B6 est tranché.

### Risques non bloquants

| Risque | Niveau | Commentaire |
|---|---|---|
| Avis critique `next@16.2.7` | 🟠 | Reporté en V24 par décision explicite. La production tourne déjà dessus. |
| Failles P0 de sécurité (SEC-01/02/03/04) | 🟠 | Toutes antérieures, déjà en production. Contenu naturel de V24. |
| `server.js ALLOWED_PATHS` désynchronisé | 🟡 | Sans effet tant que la maintenance serveur est à `false`. |
| ~1 Mo d'images non référencées dans le patch | 🟡 | Simple décision à prendre. |
| `public/docs/cours-architecture.html` servi publiquement | 🟡 | Déjà en ligne ; SEC-18, à trancher séparément. |
| 13 erreurs ESLint dans `src` | 🟢 | Ne bloquent pas le build. |
| Aucun test automatisé métier | 🟢 | Dette de fond, hors périmètre V23. |

### Décision

> ## ✅ **Prêt à créer le ZIP V23.**
>
> Build `exit 0` / 132 pages / `ƒ Proxy` présent · `tsc --noEmit` `exit 0` ·
> manifeste de 40 fichiers ~2,8 Mo · audit d'exclusion 16/16 · archive de 7,98 Go supprimée ·
> `data/`, `private/` et `public/uploads/products/` intacts.

---

## 17. Commande de reprise Codex

```text
Lis docs/MASTER_HANDOFF_V23.md et reprends à l'étape suivante : fabriquer
update-mayalabdel-v23.zip.

Contexte : dépôt maya-labdel-refonte-v1, branche develop, app frontend/maya-front-next,
Next 16.2.7 (NE PAS monter de version, c'est reporté en V24). La v20 est en ligne sur
o2switch ; V23 est un patch cumulatif de 40 fichiers, ~2,8 Mo.

Fais exactement ceci, dans l'ordre, en t'arrêtant à la moindre anomalie :

1. Vérifie l'état : NEXT_TELEMETRY_DISABLED=1 npm run build -- --webpack (attendu exit 0,
   132/132 pages, ligne "ƒ Proxy (Middleware)") puis npx tsc --noEmit (attendu exit 0).
2. Exécute les scripts PowerShell de la section 9 du handoff, dans l'ordre 9.1 → 9.4.
   Le manifeste des 40 fichiers est en section 8. N'invente aucun chemin, ne remplace pas
   la liste explicite par un balayage de dossier : c'est exactement ce qui avait produit
   une archive de 7,98 Go.
   Attention : plusieurs chemins contiennent des crochets ([locale], [id]) que PowerShell
   traite comme des jokers — utilise -LiteralPath et les méthodes .NET comme indiqué.
3. Le ZIP doit peser environ 2,8 Mo pour 40 entrées, structure non imbriquée (src/ et
   public/ à la racine). Le garde-fou 9.4 doit être vert sur les 13 motifs interdits.
   Refuse tout ZIP dépassant 50 Mo.
4. Arrête-toi là et rends la main. NE MIGRE PAS, ne lance aucune commande o2switch.

Interdits absolus : Turbopack en production ; npm audit fix --force ; toucher à
next.config.mjs (experimental cpus:1 / workerThreads:false) ; inclure ou écraser data/,
private/, .env.local, tmp/, server.js, public/uploads/products/ ; supprimer les PDF
Eurofins de private/eurofins-docs/ ; modifier les pages publiques ou le modèle des
analyses (étapes 1 et 2 sont faites, ne les recommence pas).

Après toute tâche réellement implémentée, ajoute un chapitre à
docs/EXPLICATION_ETAPES_IA.md (il en compte 16).
```

---

## Annexe — Documents de référence du projet

| Fichier | Contenu | Fiabilité |
|---|---|---|
| `docs/MASTER_HANDOFF_V23.md` | **Ce document** — passation opérationnelle | ✅ à jour 09/09/2026 |
| `docs/BILAN_PRE_MIGRATION_V23.md` | Audit pré-migration détaillé, 15 sections | ✅ à jour 09/09/2026 |
| `docs/DEPLOIEMENT_O2SWITCH.md` | Procédure serveur, maintenance, proxy | ✅ réécrit 09/09/2026 |
| `docs/EXPLICATION_ETAPES_IA.md` | Cours cumulatif, **16 chapitres** | ✅ à jour |
| `docs/RAPPORT-COMPLET-AUDIT-SECURITE-CHATGPT-2026-09-06.md` | Audit sécurité SEC-01 à SEC-20 | ✅ valable, sauf `npm audit` (0 → 6 vulnérabilités depuis) |
| `docs/PASSATION-CODEX-ANALYSES.md` | Analyses biologiques, données Eurofins réelles | ⚠️ **périmé** sur l'étape 2 (annoncée à faire, elle est faite) ; §4 (données Eurofins) et §6 (règles client) restent valables |
| `docs/GOLD-MASTER-AUDIT.md`, `SEO-INTERNATIONAL-AUDIT.md`, `MODIFICATIONS_FRONTEND.md`, `TUTORIELS_TECHNIQUES.md` | Historique | non revérifiés |
| `frontend/maya-front-next/update-mayalabdel-v22-LISEZMOI.md` | Procédure de la livraison v22 | ⚠️ parle encore de `middleware.js` |
