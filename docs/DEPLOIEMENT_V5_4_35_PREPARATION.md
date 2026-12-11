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
- **Rollback:**
  1. Restore the 5 files and `./.next` from the backup.
  2. Move the 2 new files aside.
  3. Restart Passenger, with approval.
