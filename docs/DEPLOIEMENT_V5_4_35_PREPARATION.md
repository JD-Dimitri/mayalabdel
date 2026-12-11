# Déploiement V5.4.35 — préparation (étapes 1 à 12) — 11/12/2026

Branche : `gestion-recoltes-codes-2026-12-04`. Site concerné : www.mayalabdel.com.
Procédure : `docs/DEPLOIEMENT_O2SWITCH.md` § 13.

**État : préparation terminée. Arrêt à l'étape 13.** Rien n'a été installé, remplacé,
construit ou redémarré dans l'application de production.

## Périmètre

| Commit | Objet | Dans le patch |
|---|---|---|
| `b40db32` | Correctif GPSGM V5.4.34.8 (une carte, un formulaire, clic sur la carte sans erreur) | oui |
| `334746a` | Image Endemic Cinnamon Honey corrigée (§ 49) | oui |
| `6a7f282` | Documentation SSH Windows (aucun fichier applicatif) | non applicable |

Base en ligne : `491d69e`. Vérifié par SHA-256 : les 5 fichiers modifiés existent sur le serveur à l'identique de `491d69e`. Les 2 nouveaux fichiers sont absents du serveur.

Exclus volontairement (modifications locales non commitées, préservées) :
- `data/products.json` : contient le produit fictif « Miel de Tamarin des Hauts — TEST » (MLT-0999) ;
- `src/app/[locale]/client/informations-gestion/page.js` : lien d'accès à l'espace privé, inachevé ;
- `commit_msg.txt`.

## Étapes réalisées

| # | Étape | Résultat |
|---|---|---|
| 1 | Branche et `git status` | branche autorisée, à jour avec le distant (`6a7f282`) ; seuls les 3 fichiers locaux connus sont modifiés |
| 2 | Tests (copie propre de `6a7f282`) | 8 suites, **102/102** (gestion, gpsgm, reset, client-secret, auth, maintenance, routes, surveillance) |
| 3 | Build local webpack (copie propre) | réussi, code 0 ; BUILD_ID local `dmOJ5w62qbufIOLh3nqon` |
| 4 | Commits et push | `b40db32`, `334746a`, `6a7f282` déjà poussés |
| 5 | Sauvegarde serveur | `~/backups/maya-front-next_AVANT_V5435_20261211-130648.tar.gz` (718 Mo, 1 308 entrées) ; `.env.local`, `server.js`, `data/`, `private/` présents |
| 6 | SHA-256 de la sauvegarde | `87ac699828c5e92a8ba5c9ab3cbe8df6cd98efea793bacf55cb31e3367d46126` — `sha256sum -c` : OK |
| 7 | ZIP différentiel | `git archive` de `6a7f282`, 7 fichiers, 1 078 984 octets ; SHA-256 `7b7e0e0c22924f1e434eca4108c8fb9e84bcaad9f0074b990efed526e98614d9` |
| 8 | Contrôle du ZIP | aucun `.env*`, `data/`, `private/`, `public/uploads/`, `server.js`, `node_modules/` ni sauvegarde |
| 9 | Transfert | `~/deployments/V5435/` ; `sha256sum -c` à l'arrivée : OK |
| 10 | Extraction | `~/deployments/V5435/extrait/` ; les 7 fichiers ont un SHA-256 identique à `6a7f282` |
| 11 | Simulation rsync sans `--delete` | 5 fichiers mis à jour, 2 créés, rien d'autre (voir ci-dessous) |
| 12 | Fichiers protégés | empreintes « avant » enregistrées dans `~/deployments/V5435/protege_AVANT.txt` |

### Piège rencontré : fins de ligne

Le premier ZIP avait des fins de ligne CRLF : `git archive` applique `core.autocrlf=true` du poste Windows. La production est en LF. Il a été détecté par comparaison des SHA-256 après extraction, supprimé, puis refait avec :

```powershell
git -c core.autocrlf=false -c core.eol=lf archive --format=zip -o <zip> 6a7f282:frontend/maya-front-next <fichiers>
```

Le fichier `.sha256` doit aussi être écrit en LF (sinon `sha256sum -c` échoue sur `\r`).

### Simulation retenue (étape 11)

```bash
rsync -rlt -c --no-perms --dry-run --itemize-changes \
  --exclude='.env*' --exclude='data/' --exclude='private/' --exclude='public/uploads/' \
  --exclude='server.js' --exclude='node_modules/' --exclude='tmp/' \
  deployments/V5435/extrait/ apps/maya-front-next/
```

```
>fcst...... public/images/endemic-cinammon/Endemic-Cinnamon-Honey-.png
>fcst...... src/app/admin/gestion/GestionModule.jsx
>fcst...... src/app/admin/gestion/HarvestFlow.jsx
>fcst...... src/app/admin/gestion/TerrainTab.jsx
>f+++++++++ src/app/admin/gestion/gpsgmPoint.mjs
>fcst...... src/lib/gestion/service.mjs
>f+++++++++ tests/gestion/gpsgm.test.mjs
```

`--no-perms` conserve les droits existants des fichiers serveur (644, 600, 664 selon les fichiers). Avec `-a`, rsync les aurait alignés sur ceux du ZIP.

### Empreintes protégées (avant)

| Élément | Empreinte / état |
|---|---|
| `.env.local` | empreinte conservée uniquement sur le serveur (`protege_AVANT.txt`) |
| `server.js` | `66cb3e70…a94d830` |
| `.htaccess` du docroot réel (`~/mayalabdel-public/`, 25 lignes) | `7e327784…7a76ca8` |
| `package.json` / `package-lock.json` | `77789ebe…cd35598` / `eac38fa7…ff9048651` |
| `data/` | 25 fichiers, empreinte globale `7ead26fcdf487abf` |
| `private/` | 9 fichiers, empreinte globale `5baf29ce3664a619` |
| `public/uploads/` | absent du serveur |
| `node_modules/` | 303 paquets |
| `tmp/restart.txt` | 10/12/2026 23:26:40 |
| BUILD_ID en ligne | `2C-lo4MzJBYiEzl7i4REK` |
| Maintenance | `enabled: false` |

Remarques :
- `~/public_html/.htaccess` est vide (0 octet). Le docroot réel du domaine est `~/mayalabdel-public/`.
- Aucune copie de `Endemic-Cinnamon-Honey*` dans le docroot réel : pas d'ancienne copie qui masquerait la nouvelle image.

## Contrôle complémentaire avant autorisation — 11/12/2026 (après-midi)

Les étapes 1 à 12 n'ont pas été refaites. Rien n'a été installé en production.

### Correspondance des versions

| Comparaison | Résultat |
|---|---|
| Local Windows ↔ GitHub | `HEAD` = `origin/gestion-recoltes-codes-2026-12-04` = `84ad8bd` (après `git fetch`) |
| `84ad8bd` ↔ candidat `6a7f282` | aucune différence dans `frontend/` (`84ad8bd` ne contient que de la documentation) |
| Fichiers locaux ↔ `HEAD` (les 7 fichiers du patch) | identiques (`git diff` vide) |
| ZIP d'origine (`7b7e0e0c…`) ↔ `6a7f282` | 7 fichiers, SHA-256 identiques un à un ; aucun fichier interdit |
| Copie de `491d69e` + ZIP d'origine ↔ arborescence complète de `6a7f282` | identiques (`diff -r`, hors `node_modules/`, `.next/` et `next-env.d.ts` généré) |
| Extrait sur le serveur ↔ `6a7f282` | contrôlé à l'étape 10 ; **non recontrôlé** : le SSH est bloqué (voir plus bas) |
| Production ↔ `491d69e` | contrôlé lors de la préparation ; **non recontrôlé** pour la même raison |

Un ZIP refait aujourd'hui avec la même commande n'a pas le même SHA-256 global, mais son contenu est identique. Cause : `git archive` d'un sous-arbre (`6a7f282:chemin`) horodate les entrées à l'heure de création. C'est donc le ZIP d'origine qui fait foi.

### Le bug existait-il dans `491d69e` ? Oui.

- Introduit par `565dffc` (Gestion V5.3, 09/12/2026) : `ManualGpsForm` est une fonction définie au niveau du module et utilise `<Field>`. Or `Field` n'existe que dans la portée de `TerrainTab` (`const { Field } = ui`).
- Un clic sur la carte crée un point sans identifiant. Le point passe en mode création, ce qui affiche `ManualGpsForm` et lève `ReferenceError: Field is not defined`.
- Le même chemin est emprunté avec « Modifier le point ».
- Le bug est présent sans interruption de `565dffc` à `491d69e`. Le correctif est `b40db32`.

### Reproduction locale (copie isolée, `npm ci`, sans lien vers `node_modules`, données temporaires)

| Version | Mode | Clic sur la carte |
|---|---|---|
| `491d69e` | `next dev` (Turbopack) | **erreur** « Runtime ReferenceError — Field is not defined », `TerrainTab.jsx (53:10) @ ManualGpsForm` |
| `491d69e` | `next build --webpack` puis `next start` | **erreur** `Field is not defined` ; page « This page couldn't load » |
| `491d69e` + ZIP d'origine (= `6a7f282`) | `next build --webpack` puis `next start` | **aucune erreur** ; formulaire ouvert, coordonnées remplies, repère « + », iframe Google |

Conclusion : la différence entre développement et production **n'explique pas** le fonctionnement apparent dans VS Code, car le bug se reproduit dans les deux modes. Les preuves historiques ne permettent pas de dire ce qui avait été testé dans VS Code avant le déploiement. Hypothèses compatibles, non démontrées :
- clic sur la carte jamais fait en mode création ;
- serveur de développement resté sur un état antérieur à `565dffc`.

À noter aussi : ESLint signalait 8 erreurs `no-undef` sur ce fichier, et aucun test ne couvrait ce clic avant `b40db32`.

### Mode des tests

- La recette GPSGM 33/33 du matin avait été faite avec `next dev` (port 3123).
- Le contrôle Cinnamon 18/18 avait été fait avec `next start`.
- Refaits aujourd'hui sur le **build de production** du candidat, obtenu en appliquant le ZIP d'origine sur `491d69e` (BUILD_ID local `r_nNNO0imdW6SEpt1DPrn`) :
  - tests automatiques : **102/102** ;
  - recette GPSGM : **33/33**. Elle couvre le clic, le formulaire, le repère, la saisie manuelle, Google, le zoom, le calque Windy à 50 %, l'enregistrement, la réouverture, la modification, la suppression, une erreur d'API, mobile et les largeurs 320 à 1920 px, sans erreur JavaScript ;
  - image Cinnamon : **18/18** (6 langues × 1440, 390 et 320 px). Image servie : 988 868 octets, SHA-256 `b98b5727…`.
- Le build ne contient plus le texte de l'ancien `ManualGpsForm`.

### Blocage constaté : SSH

Le port 22 du serveur ne répond plus depuis le poste (délai dépassé), alors que HTTPS répond (200). L'adresse IP publique du poste a changé depuis l'autorisation SSH donnée à o2switch.

Avant l'étape 13 :
1. Autoriser la nouvelle adresse dans cPanel (accès SSH).
2. Recontrôler l'extrait et les empreintes protégées.

## Après autorisation (étapes 14 à 19)

1. Recontrôler les empreintes protégées (aucun changement depuis la préparation).
2. Lancer le `rsync` réel : la commande ci-dessus, sans `--dry-run`.
3. Recontrôler les empreintes protégées.
4. Lancer le build sur o2switch : webpack, Node 22 de l'environnement de l'application, `NODE_OPTIONS=--max-old-space-size=4096`. Noter le nouveau BUILD_ID.
5. Redémarrer : `touch tmp/restart.txt`.
6. Tests HTTP espacés :
   - pages publiques dans les 6 langues ;
   - `/admin/gestion` non authentifié doit rediriger (307) ;
   - image servie : 988 868 octets, SHA-256 `b98b5727…`.
7. Rédiger le journal de déploiement.

## Retour arrière

Si le build échoue (avant le redémarrage), l'ancien `.next` reste celui en service : il suffit de restaurer les sources.

```bash
cd ~/apps/maya-front-next
B=~/backups/maya-front-next_AVANT_V5435_20261211-130648.tar.gz
sha256sum -c ${B}.sha256        # depuis ~/backups
# 1. Sources : les 5 fichiers modifiés reviennent à 491d69e
tar -xzf $B ./public/images/endemic-cinammon/Endemic-Cinnamon-Honey-.png \
  ./src/app/admin/gestion/GestionModule.jsx ./src/app/admin/gestion/HarvestFlow.jsx \
  ./src/app/admin/gestion/TerrainTab.jsx ./src/lib/gestion/service.mjs
# 2. Les 2 fichiers créés sont mis de côté (pas supprimés)
mkdir -p ~/deployments/V5435/retires
mv src/app/admin/gestion/gpsgmPoint.mjs tests/gestion/gpsgm.test.mjs ~/deployments/V5435/retires/
# 3. Build : remettre le .next de la sauvegarde (BUILD_ID 2C-lo4MzJBYiEzl7i4REK)
mv .next ~/deployments/V5435/next_V5435_retire && tar -xzf $B ./.next
# 4. Redémarrage (sur autorisation)
touch tmp/restart.txt
```

Ensuite, vérifier que `.next/BUILD_ID` vaut `2C-lo4MzJBYiEzl7i4REK`, puis refaire les tests HTTP.
Le `.next/cache` n'est pas dans la sauvegarde. Ce n'est pas nécessaire pour servir le site.

---

# Deployment V5.4.35 — preparation (steps 1–12) — 11/12/2026 (English)

- **Status:** preparation done; stopped at step 13. Nothing was installed, replaced, built or restarted in the production app.
- **Scope:** `b40db32` (GPSGM fix) and `334746a` (Endemic Cinnamon image). `6a7f282` contains docs only. The live base is `491d69e`, verified by SHA-256 on the server.
- **Excluded local changes:**
  - the fake product MLT-0999 in `products.json`;
  - the unfinished private-area link in `informations-gestion/page.js`;
  - `commit_msg.txt`.
- **Tests and build:**
  - tests 102/102 on a clean copy of `6a7f282`;
  - local webpack build OK.
- **Server backup:** `maya-front-next_AVANT_V5435_20261211-130648.tar.gz`; SHA-256 checked OK.
- **Patch ZIP:**
  - 7 files, 1.08 MB, SHA-256 `7b7e0e0c…`;
  - verified on arrival;
  - extracted files are byte-identical to the commit.
- **Trap: line endings.** The first ZIP had CRLF line endings because Windows `core.autocrlf=true` affects `git archive`. Always build the ZIP with `-c core.autocrlf=false -c core.eol=lf`.
- **Dry run** (`rsync -rlt -c --no-perms`, no `--delete`): 5 updated files and 2 new files only.
- **Protected files:** their fingerprints were saved in `~/deployments/V5435/protege_AVANT.txt`.
  - The real docroot is `~/mayalabdel-public/`.
  - It holds no stale Cinnamon image copy.
- **Extra check (same afternoon), steps 1–12 not redone:**
  - Local, GitHub and candidate code match. The original ZIP's 7 files match `6a7f282` byte for byte. A `491d69e` copy with that ZIP applied equals the full `6a7f282` tree.
  - The bug was present in `491d69e`: it was introduced by `565dffc`, where `ManualGpsForm` uses `Field` outside its scope.
  - It reproduces in both `next dev` and `next start`, so dev vs prod does not explain why it seemed to work in VS Code. The history is not enough to prove the cause.
  - The candidate was tested as a production build: tests 102/102, GPSGM browser check 33/33, Cinnamon check 18/18.
  - SSH is now blocked because the workstation's public IP changed. Authorize the new IP in cPanel, then re-check the server extract before step 13.
- **Rollback:**
  1. Restore the 5 files and `./.next` from the backup.
  2. Move the 2 new files aside.
  3. Restart Passenger, with approval.
