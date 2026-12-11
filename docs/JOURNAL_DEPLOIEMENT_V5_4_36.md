# Journal de déploiement V5.4.36 — 11/12/2026

**Résultat : EN LIGNE.** Ancien BUILD_ID `ijrWjqCWcHR1curz3lVBW` (V5.4.35), nouveau BUILD_ID `4eGapv4Xqi-6iLSQRz45C`.
Autorisation du propriétaire : « RELANCE L'EXEMPLE. ET MET EN LIGNE » (11/12/2026).

## Contenu

Commits `55d3e33` et `dc14a8d` (branche de travail, pas de fusion dans `main`) :
- police unique de l'espace Gestion (celle du site), majuscules conservées ;
- « Since 2007 » en italique, sans majuscules forcées (6 langues) ;
- barre « Rechercher un point de récolte » sur la carte GPSGM ;
- captage automatique après le clic (altitude, relief, climat, météo du moment, commune, secteur, lieu-dit, distance à la mer), sans bloquer la saisie ;
- doublons retirés de la fiche rucher dans le point ; « Chemins et accès détaillés (internes) ».

## Étapes

| Étape | Résultat |
|---|---|
| Contrôles locaux | 111/111 tests ; build webpack 156/156 ; recette navigateur sur l'exemple isolé conforme |
| Recontrôle production | les 8 fichiers concernés ont exactement les empreintes de `6a7f282` (V5.4.35) |
| Paquet | `git archive` en LF de `dc14a8d`, 8 fichiers ; SHA-256 `7221fd5e…c269` ; `sha256sum -c` à l'arrivée : OK ; extrait conforme (8/8) |
| Sauvegarde | `~/backups/maya-front-next_AVANT_V5436_20261211-175343.tar.gz` (8 fichiers + `.next` sans cache, BUILD_ID `ijrWjqCWcHR1curz3lVBW`), `sha256sum -c` : OK |
| Simulation rsync | 8 fichiers mis à jour, rien d'autre ; sans `--delete`, mêmes exclusions |
| Installation | `rsync -rlt -c --no-perms`, code 0 ; 8/8 contrôlés par SHA-256 |
| Fichiers protégés | `.env.local`, `server.js`, `.htaccess`, `package*.json`, `data/`, `private/`, `node_modules/` inchangés |
| Build serveur | Node 22.24.0, webpack, code 0, 156/156, `ƒ Proxy (Middleware)` |
| Redémarrage | `touch tmp/restart.txt` à 17:54:55 ; seules différences ensuite : `BUILD_ID` et `restart.txt` |

## Contrôles en ligne

- 6 langues : 200 ; `/remise-internationale` (FR, EN) : 200 ; règle `.wg-since` en italique servie.
- `/admin/gestion` → 307 (connexion) ; API terrain sans connexion → 401.
- Nouveau `_buildManifest` → 200 ; ancien → 404.
- Code compilé : captage, recherche, bouton d'observation et fiche sans doublon présents ; ancien libellé « jamais montrés au client » absent.
- Maintenance : désactivée (inchangée).

## Retour arrière

```bash
cd ~/apps/maya-front-next
B=~/backups/maya-front-next_AVANT_V5436_20261211-175343.tar.gz
(cd ~/backups && sha256sum -c $(basename $B).sha256)
mv .next ~/deployments/V5436/next_V5436_retire && tar -xzf $B   # 8 sources + .next V5.4.35
touch tmp/restart.txt
```

## À faire par le propriétaire

1. Connecté à `/admin/gestion`, onglet 1 : cliquer sur la carte et vérifier le remplissage automatique.
2. Vérifier « Since 2007 » sur la page Remise internationale.

---

# Deployment log V5.4.36 — 11/12/2026 (English)

- **Status:** live. BUILD_ID `ijrWjqCWcHR1curz3lVBW` → `4eGapv4Xqi-6iLSQRz45C`. Authorized by the owner.
- **Content:** commits `55d3e33` and `dc14a8d`: single site font in Gestion, "Since 2007" without forced capitals, harvest-point search bar, automatic capture after the map click (altitude, relief, climate, current weather, commune, sector, place, sea distance) without blocking the form, duplicate fields removed.
- **Process:** production matched `6a7f282`; LF patch of 8 files verified by SHA-256; backup of the 8 files and the running `.next`; dry run then `rsync -rlt -c --no-perms` without `--delete`; protected files unchanged; server build exit 0, 156/156; restart at 17:54:55.
- **Live checks:** six languages 200; admin redirects to login; terrain API returns 401 without login; new build served, old one 404; new code present in the compiled output; maintenance off.
- **Rollback:** restore the backup archive above, then `touch tmp/restart.txt`.
