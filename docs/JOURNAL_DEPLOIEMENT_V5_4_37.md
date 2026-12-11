# Journal de déploiement V5.4.37 — 11/12/2026

**Résultat : EN LIGNE.** BUILD_ID `4eGapv4Xqi-6iLSQRz45C` (V5.4.36) → `GWeRgwyyon5EhMbCQag76`.
Autorisation du propriétaire : « oui pour espace client, recherche limitée ». Le renommage de l'onglet 1 (`608b53a`) n'a pas été cité : il **n'est pas déployé** et attend une autorisation.

## Contenu (état du commit `1b83b00`)

- `9dede6c` : la page d'administration `/admin/espace-client` plantait (« del is not defined ») ; contexte de suppression ajouté.
- `1b83b00` : recherche de point de récolte limitée à l'île de La Réunion (zone bornée, double filtre, GPS hors île refusé), combinaisons de mots (« ruche saint pierre » → ruche saint, saint pierre, ruche pierre, ruche…), points enregistrés cherchés mot par mot.

## Étapes

| Étape | Résultat |
|---|---|
| Contrôles locaux | 113/113 tests ; build webpack 156/156 ; essais navigateur sur l'exemple isolé conformes |
| Recontrôle production | 5 fichiers identiques à la V5.4.36 (`22d42ac`) |
| Paquet | `git archive` LF de `1b83b00`, 5 fichiers, SHA-256 `9da6bff1…8bda4d` ; vérifié à l'arrivée et après extraction |
| Sauvegarde | `~/backups/maya-front-next_AVANT_V5437_20261211-183437.tar.gz` (5 fichiers + `.next` sans cache, BUILD_ID `4eGapv4Xqi-6iLSQRz45C`), `sha256sum -c` OK |
| Simulation puis installation | `rsync -rlt -c --no-perms` sans `--delete` : 5 fichiers seulement ; 5/5 conformes |
| Fichiers protégés | inchangés |
| Build serveur | code 0, 156/156, `ƒ Proxy (Middleware)` |
| Redémarrage | 18:35:39 ; seules différences : `BUILD_ID` et `restart.txt` |

## Contrôles en ligne

6 langues 200 ; espace client public (FR, EN) 200 ; `/admin/espace-client` et `/admin/gestion` → 307 (connexion) ; API terrain sans connexion → 401 ; nouveau build 200, ancien 404 ; intitulé de l'onglet 1 inchangé (renommage non déployé).

## Retour arrière

```bash
cd ~/apps/maya-front-next
B=~/backups/maya-front-next_AVANT_V5437_20261211-183437.tar.gz
(cd ~/backups && sha256sum -c $(basename $B).sha256)
mv .next ~/deployments/V5437/next_retire && tar -xzf $B && touch tmp/restart.txt
```

---

# Deployment log V5.4.37 — 11/12/2026 (English)

- **Status:** live, BUILD_ID `GWeRgwyyon5EhMbCQag76`. Authorized for the client-space fix and the Réunion-only search; the tab rename (`608b53a`) was not deployed.
- **Content:** `/admin/espace-client` crash fixed (missing deletion context); harvest-point search restricted to Réunion Island with word-combination variants.
- **Process:** production matched V5.4.36; LF patch of 5 files verified by SHA-256; backup; dry run then rsync without `--delete`; protected files unchanged; server build 156/156; restart at 18:35:39.
- **Live checks:** six languages 200; client page 200; admin pages redirect to login; terrain API 401 without login; new build served, old one 404.

## Complément V5.4.38 — 11/12/2026, 18:39 / Addendum V5.4.38

- **FR** — Autorisation « oui pour le nouvel intitulé » puis « OUI POUR TOUTES LES DEMANDES ». Mise en ligne de `608b53a` : onglet 1 « 1. Données GPS-géo-météorologiques du lieu de récolte ». Production vérifiée identique à `1b83b00` ; paquet LF de 2 fichiers (`GestionModule.jsx`, test) vérifié par SHA-256 ; sauvegarde `~/backups/maya-front-next_AVANT_V5438_20261211-183849.tar.gz` (BUILD_ID `GWeRgwyyon5EhMbCQag76`) ; simulation puis rsync sans `--delete` (2 fichiers) ; fichiers protégés inchangés ; build serveur 156/156 ; redémarrage 18:39:25 ; BUILD_ID `U-TQx6UCrgjs_MBTXcLea`. Contrôles en ligne : 6 langues 200, espace client 200, administration → connexion (307), nouveau build 200, ancien 404.
- **EN** — Tab 1 rename (`608b53a`) deployed at 18:39:25, BUILD_ID `U-TQx6UCrgjs_MBTXcLea`, same procedure (2 files, backup, dry run, rsync without `--delete`, protected files unchanged, server build 156/156, live checks OK). All commits of the working branch are now live.
