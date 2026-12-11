# Journal de déploiement V5.4.35 — 11/12/2026

Site : www.mayalabdel.com. Branche : `gestion-recoltes-codes-2026-12-04`.
Préparation et contrôle complémentaire : `docs/DEPLOIEMENT_V5_4_35_PREPARATION.md`.
Autorisation explicite du propriétaire : commit, push et déploiement (11/12/2026, après-midi).

**Résultat : EN LIGNE.** Ancien BUILD_ID `2C-lo4MzJBYiEzl7i4REK`, nouveau BUILD_ID `ijrWjqCWcHR1curz3lVBW`.

## Contenu déployé

- `b40db32` — correctif GPSGM V5.4.34.8 : une carte, un formulaire, clic sur la carte sans `ReferenceError: Field is not defined`.
- `334746a` — image Endemic Cinnamon Honey corrigée (§ 49).

Patch : 7 fichiers, ZIP d'origine `7b7e0e0c…`. Les modifications locales non commitées ont été exclues.

## Préalable : accès SSH

Le port 22 était fermé depuis le poste, car l'adresse IP publique avait changé. Le propriétaire a autorisé la nouvelle adresse dans cPanel. La connexion par clé a été revérifiée ensuite, sans désactiver le contrôle de l'hôte.

## Étapes 13 à 19

| # | Étape | Résultat |
|---|---|---|
| 13 | Autorisation | donnée par le propriétaire |
| 14 | Recontrôle avant installation | extrait identique à `6a7f282` (7 SHA-256) ; production encore en `491d69e` ; ZIP `sha256sum -c` OK ; simulation rsync : 5 mis à jour, 2 créés. Une seule différence d'empreinte depuis la préparation : `data/admin-session.json`, modifié à 15:59 par une connexion d'administration (hors périmètre, exclu du transfert) |
| 15 | Installation | `rsync -rlt -c --no-perms`, sans `--delete`, mêmes exclusions ; code 0 ; les 7 fichiers installés contrôlés un à un (`sha256sum -c` : OK) |
| 16 | Fichiers protégés | inchangés après l'installation (`.env.local`, `server.js`, `.htaccess` des deux docroots, `package*.json`, `data/`, `private/`, `node_modules/`) |
| 17 | Build serveur | Node v22.24.0 (environnement de l'application), `.next/cache` supprimé, `npm run build -- --webpack`, `NODE_OPTIONS=--max-old-space-size=4096`. Sortie : « Compiled successfully », 156/156 pages, « ƒ Proxy (Middleware) » présent, code 0 |
| 18 | Redémarrage | `touch tmp/restart.txt` à 16:33:27 |
| 19 | Contrôles en ligne | voir ci-dessous |

Après redémarrage, les seules différences d'empreinte sont celles attendues : `BUILD_ID` et `tmp/restart.txt`. Aucun `npm install`, car les dépendances sont inchangées. `server.js` et `.htaccess` n'ont pas été modifiés.

## Contrôles en ligne

| Contrôle | Résultat |
|---|---|
| Build servi | `/_next/static/ijrWjqCWcHR1curz3lVBW/_buildManifest.js` → 200 ; ancien BUILD_ID → 404 |
| Accueil (6 langues) | `/` 200 ; `/fr` 307 vers `/` (langue par défaut) ; `/en`, `/ar`, `/zh`, `/ja`, `/ko` 200 |
| Collections millésimes (6 langues) | 200 |
| `/admin/gestion` sans connexion | 307 vers `/admin/login?next=%2Fadmin%2Fgestion` |
| Image Cinnamon | 200, `image/png`, 2560×2086, 988 868 octets, SHA-256 `b98b5727…` ; aucune copie dans le docroot `~/mayalabdel-public` |
| Code compilé | l'ancien formulaire « Saisie manuelle des coordonnées » est absent ; le nouveau contrôle « Latitude invalide » est présent |
| Maintenance | `enabled: false` |

### Limite constatée

Un navigateur automatisé (Chromium sans interface) reçoit **429** sur l'image, et parfois sur les pages, après une série de requêtes. La réponse vient de la protection de l'hébergeur (`o2switch-PowerBoost`), pas de l'application. Une requête HTTP isolée reçoit bien l'image (200). Cette protection n'a pas été contournée.

## Reste à faire par le propriétaire

1. Vérifier visuellement, dans son navigateur, la page Collections millésimes : nouvelle image, sans l'ancien titre.
2. Dans `/admin/gestion`, onglet 1, cliquer sur la carte : le formulaire doit s'ouvrir sans erreur. Ce clic demande une connexion d'administration, que les contrôles automatiques n'utilisent pas.

## Retour arrière

Procédure : `docs/DEPLOIEMENT_V5_4_35_PREPARATION.md`, section « Retour arrière ». Sauvegarde : `maya-front-next_AVANT_V5435_20261211-130648.tar.gz`.

---

# Deployment log V5.4.35 — 11/12/2026 (English)

- **Status:** live. BUILD_ID `2C-lo4MzJBYiEzl7i4REK` → `ijrWjqCWcHR1curz3lVBW`.
- **Content:** `b40db32` (GPSGM fix) and `334746a` (Cinnamon image). Patch of 7 files, original ZIP `7b7e0e0c…`.
- **Prerequisite:** SSH port 22 was closed because the workstation's public IP changed. The owner authorized the new IP in cPanel.
- **Step 14:** the server extract matches `6a7f282`. The only fingerprint change since preparation was `data/admin-session.json`, from an admin login; it is excluded from the transfer.
- **Step 15:** `rsync -rlt -c --no-perms`, no `--delete`. The 7 files were verified by SHA-256.
- **Step 16:** protected files unchanged.
- **Step 17:** server build with webpack, Node 22, exit code 0, 156/156 pages, `ƒ Proxy (Middleware)` present.
- **Step 18:** restart with `touch tmp/restart.txt` at 16:33:27. Afterwards only `BUILD_ID` and `restart.txt` changed.
- **Live checks:**
  - new build served, old one returns 404;
  - six languages return 200 (`/fr` redirects to `/`);
  - `/admin/gestion` redirects to login (307);
  - Cinnamon image is 200 with the expected size and hash;
  - the old form is absent from the compiled code.
- **Limit:** headless Chromium receives 429 from the host's protection (`o2switch-PowerBoost`). A single plain HTTP request gets the image. The protection was not bypassed.
- **Owner to do:**
  1. Visually check the Collections page.
  2. Click the GPSGM map in `/admin/gestion` while logged in.

## Validation par le propriétaire — 11/12/2026 / Owner validation

- **FR** — Le propriétaire a validé visuellement en ligne l'image Endemic Cinnamon (« image validée, la modification a été déployée ») et a confirmé que le clic sur la carte GPSGM fonctionne et donne le point (point 2 de la liste « à faire »). La V5.4.35 est donc validée en production.
- **EN** — The owner visually validated the Endemic Cinnamon image online and confirmed that clicking the GPSGM map works and returns the point (item 2 of the to-do list). V5.4.35 is therefore validated in production.
- Les évolutions suivantes (police unique de l'espace Gestion, recherche de point, captage automatique) sont commitées sur la branche de travail et **ne sont pas déployées** : elles attendent une nouvelle autorisation. / Later changes are committed on the working branch and **not deployed**; they await a new authorization.
