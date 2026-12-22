# Journal de mise en ligne — V10-04 (22/12/2026)

Autorisation : demande de Dimitri du 22/12 (« commit et push déploie je check »).

| Étape | Résultat |
|---|---|
| Version précédente | BUILD_ID `tpiU-vJ7__EdY9cDYJ3-S`, sources en ligne identiques au commit `bd5b219` |
| Commit déployé | `eb6d0f0`, branche `gestion-recoltes-codes-2026-12-04` |
| Contrôles locaux | 244/244 tests, eslint 0 erreur, build réussi, recette navigateur sur données fictives |
| Paquet | 30 fichiers, 232 Ko, SHA-256 contrôlé à l'arrivée ; aucun fichier protégé |
| Sauvegarde | `maya-front-next_AVANT_V1004_20261222-213220.tar.gz` (SHA-256 contrôlé), base commerciale (`VACUUM INTO`), copie de `.next` |
| Simulation | 30 fichiers, sans `--delete`, conforme |
| Tests sur le serveur | Gestion 94/94, commerce 40/40 |
| Build serveur | réussi à 21 h 36, BUILD_ID `_UK198MosTBxsiMbxcx1q` |
| Fichiers protégés | `.env.local`, `server.js`, `package.json` inchangés |
| Contrôles en ligne | accueil en six langues : 200 ; pages Admin sans session : redirection vers la connexion ; rapport sans session : 403 ; maintenance inactive |

Incident sans effet : le premier script s'est arrêté après l'installation des fichiers, avant le build, car son filtre attendait un autre format d'affichage des tests. L'ancienne version est restée en service jusqu'au build.

Non contrôlé en ligne : les écrans connectés de l'administration, à vérifier par Dimitri.

Retour arrière : remettre les fichiers de la sauvegarde et la copie de `.next` (`~/deployments/V1004/next_avant`), puis `touch tmp/restart.txt`.

---

## English summary

V10-04 went live on 22 Dec 2026 at 21:36 (commit `eb6d0f0`, BUILD_ID `_UK198MosTBxsiMbxcx1q`): read-only GESTION reports, separate saves for the apiary GPS point and the apiary information, harvest weather chosen in tab 1, and full-white text in the private areas. Backups were verified, protected files are unchanged, server tests passed (134) and public pages answer 200 in six languages. Signed-in admin screens were not checked online; the owner will check them.
