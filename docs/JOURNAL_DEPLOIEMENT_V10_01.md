# Journal de déploiement V10-01 — code obligatoire Admin et correctif Collaboration privée (16/12/2026)

Commits : `64526db` (V9.2-02) + `48f0575` (V10-00b). Mise en ligne autorisée par Dimitri, présent.

| Étape | Résultat |
|---|---|
| Paquet différentiel depuis Git (`a6a5def..48f0575`) | 27 fichiers, aucun fichier protégé, empreinte contrôlée à l'arrivée |
| Sauvegarde | `~/backups/maya-front-next_AVANT_V1001_20261216-215317.tar.gz` (19 fichiers existants, droits 600, SHA-256 vérifié) ; `.next` d'avant copié (`Jxcv-19uufe4VJh7eUxzh`) dans `~/deployments/V1001/next_avant` |
| Simulation `rsync --dry-run` (sans `--delete`) | 24 fichiers modifiés ou ajoutés ; les 3 fichiers du correctif du 16/12 déjà identiques |
| Installation | `rsync -rlt -c --no-perms` ; `.env.local` et `server.js` inchangés (empreintes) |
| Incident sans effet | le premier enchaînement s'est arrêté après l'installation (filtre d'affichage des tests inadapté au format du serveur), avant le build : le site servait encore l'ancien build |
| Tests sur le serveur | 32/32 (comptes, portail, vue des fiches, code Admin) |
| Build | réussi ; BUILD_ID **`tpiU-vJ7__EdY9cDYJ3-S`** ; redémarrage à 22 h 21 |
| Contrôles HTTP | 10 pages publiques et de connexion en 200 (six langues) ; `/admin/securite` et `/admin/gestion` redirigent vers la connexion (307) ; `/api/admin/login/code` sans demande → 401 |
| Portail servi | sélecteur unique présent (`portail-select`) |
| Connexion Admin réelle avec code | ✅ **confirmée par Dimitri** : code reçu dans la boîte d'envoi de la Maison (`ADMIN_EMAIL` absent), connexion réussie. Script de secours non utilisé |

Retour arrière : `tar xzf` de la sauvegarde dans l'application, puis `cp -a ~/deployments/V1001/next_avant/. .next/` et `touch tmp/restart.txt`.

---

**English summary.** V10-01 (Admin mandatory code + merged collaboration patch) went live on 16 Dec 2026 at 22:21, BUILD_ID `tpiU-vJ7__EdY9cDYJ3-S`. Backup, dry-run, 32/32 server tests, build and HTTP checks passed. Dimitri confirmed the first real Admin sign-in: the code arrived in the house mailbox and the sign-in succeeded.
