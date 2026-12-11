# Journal SEC-00 / V5.4.40 — 11/12/2026

English summary at the end.

## Résultat

| Élément | Avant | Après (commit `c393625`) |
|---|---|---|
| Next.js | 16.2.7 (1 critique, 25 avis) | **16.5.1** |
| nodemailer | 8.0.11 (15 avis élevés) | **10.6.6** |
| `npm audit --omit=dev` | 7 vulnérabilités (1 critique, 5 élevées, 1 modérée) | **0** |
| En-têtes HTTP | aucun | HSTS (1 jour), nosniff, SAMEORIGIN, Referrer-Policy, Permissions-Policy, **CSP en observation** + `/api/csp-report` |
| Limitation des tentatives | accès client seulement | + connexion Admin (10 / 15 min / IP), réinitialisation (3 / h / IP, 10 / h au total), contact (5 / h / IP) |
| HTTP → HTTPS | non redirigé | étape 1 : en-tête de diagnostic `x-maya-proto` ; HSTS (les navigateurs repassent en HTTPS) |
| `www` | — | **non redirigé** (V6.5.1 §04 ; domaine historique `www.mayalabdel.com` conservé) |

## Tests

- **Tests unitaires** : 126/126 (dont en-têtes, rapport CSP, nodemailer 10 sans envoi, suppressions V6.2).
- **Build local** : 157 pages.
- **Serveur de production local** : en-têtes, limitations (11e tentative → 429), rapport CSP (204), 8 pages parcourues en navigateur headless sans erreur JS ni rapport CSP.
- **Serveur o2switch, copie isolée** (`~/deployments/V5440/essai`, sans l'environnement cPanel) : build réussi (157 pages), 11 pages en 200, API protégée en 401, 6 en-têtes, journal sans erreur.

## Incident pendant la première tentative (V5.4.40, 21:17–21:30) et retour arrière

1. **Échec du build serveur** : le compilateur natif de Next 16.5.1 exige GLIBC 2.29, alors qu'o2switch a la glibc 2.28. Le build a échoué et `.next` a été vidé.
2. **Retour arrière immédiat** depuis les sauvegardes vérifiées (SHA-256) :
   - fichiers et `.next` restaurés ;
   - nouveaux fichiers retirés ;
   - `node_modules` restauré.

   Résultat : build V5.4.38 `U-TQx6UCrgjs_MBTXcLea` servi, Next 16.2.7, fichiers protégés identiques. **Aucun redémarrage n'a été nécessaire ; le site est resté en ligne.**
3. **Second incident, pendant l'essai** : `npm install` lancé avec l'environnement cPanel activé a écrit dans les `node_modules` de production (Next inchangé). Ils ont été restaurés de nouveau, avec une liste identique à la sauvegarde (0 différence).
4. **Solution retenue** : `@next/swc-wasm-nodejs@16.5.1` en dépendance. Next bascule alors automatiquement sur le compilateur WebAssembly (build plus lent, résultat identique). Les essais se font désormais sans activer l'environnement cPanel.

## Plan de mise en ligne (à autoriser)

1. Contrôler que la production est à `608b53a`.
2. Sauvegarder : fichiers, `.next`, `package*.json` et `node_modules` (tar + SHA-256).
3. Faire une simulation rsync (23 fichiers), puis la copie réelle avec exclusions ancrées.
4. Lancer `npm install` dans l'environnement de production, puis contrôler Next 16.5.1, nodemailer 10.6.6 et le paquet WASM.
5. Lancer le build serveur. **En cas d'échec, restauration immédiate** (procédure testée aujourd'hui).
6. Redémarrer avec `touch tmp/restart.txt`.
7. Contrôles en ligne : 6 langues, admin (307/200), API (401), nouveau `_buildManifest` (200) et ancien (404), en-têtes, valeur de `x-maya-proto` en HTTP et en HTTPS.

## Retour arrière

Les sauvegardes du 11/12, `maya-front-next_AVANT_V5440_20261211-211751.tar.gz` et `node_modules_AVANT_V5440_20261211-211751.tar.gz`, sont vérifiées et déjà utilisées avec succès. Une nouvelle sauvegarde sera faite juste avant l'installation.

Procédure :
1. Extraire l'archive des fichiers dans l'application (`.next` compris).
2. Supprimer les nouveaux fichiers (`csp-report`, `cspReport.mjs`, `securityHeaders.mjs`, les tests).
3. Remplacer `node_modules` par l'archive.
4. Redémarrer.

## Étape 2 (après la mise en ligne)

Relever `x-maya-proto` sur `http://` et `https://` :
- si o2switch transmet correctement le protocole, activer la redirection 308 HTTP → HTTPS ;
- sinon, garder HSTS et demander une règle côté hébergeur (`.htaccess` reste intouché).

Puis allonger HSTS et lire les rapports CSP.


## MISE EN LIGNE RÉALISÉE (11/12/2026)

### V5.4.40 — SEC-00 (commit `c393625`), BUILD_ID `tZULhEj6DqPr4XU9sDW2L`, redémarrage à 21:40:58

1. **Deuxième échec de build** (21:35) : `Cannot find module '@tailwindcss/postcss'`. **Vraie cause, y compris du premier échec** : l'environnement Node de cPanel impose `omit=dev` à npm, ce qui retire les dépendances de développement nécessaires au build. Le message glibc n'était qu'un avertissement, compensé par le compilateur WebAssembly.
2. Retour arrière immédiat. Une page (`/`) a renvoyé une erreur 500 transitoire pendant le build raté et la restauration (dossier `.next` vide) ; tout est revenu à 200 en quelques secondes.
3. **Correction** : `npm install --include=dev`, puis contrôle « dépendances complètes » **avant** le build. Build réussi (157 pages).
4. **Contrôles en ligne** :
   - 6 langues et pages principales en 200 ; admin 307 ; API protégée 401 ;
   - nouveau `_buildManifest` en 200, ancien en 404 ;
   - 6 en-têtes de sécurité présents ;
   - vidéo (206), images, scripts, `/api/csp-report` (204) ;
   - fichiers protégés inchangés (seuls `package*.json`, `node_modules`, `restart.txt` et BUILD_ID changent, comme prévu).
5. **Relevé du protocole** (`x-maya-proto`) : **`https` en HTTPS, `http` en HTTP**. L'en-tête est fiable.

### V5.4.41 — SEC-00 étape 2 (commit `40c0f02`), BUILD_ID `F2XlVjY6n55I40TOB_bEq`, redémarrage à 21:45:03

- Redirection **308** de HTTP vers HTTPS, sur le même hôte, avec le chemin et les paramètres conservés.
- **Vérifié en ligne** : `http://mayalabdel.com/` → `https://mayalabdel.com/` ; `http://mayalabdel.com/admin/login` → HTTPS ; `http://www.mayalabdel.com/heritage?x=1` → `https://www.mayalabdel.com/heritage?x=1` (www conservé).
- Les pages HTTPS sont toutes en 200.
- Tests : 127/127. Sauvegarde : `maya-front-next_AVANT_V5441_20261211-214420.tar.gz`.

### Nettoyage

Les copies de dépendances ratées et la copie d'essai (qui contenait un double de `products.json`) ont été supprimées sur le serveur.

### Pièges désormais documentés

- Sur o2switch, `npm install` doit toujours être lancé avec `--include=dev`, suivi d'un contrôle `npm ls --include=dev`.
- Avec l'environnement cPanel activé, npm écrit dans les `node_modules` de production, quel que soit le dossier courant.
- Sous Windows, l'arrêt d'une tâche ne tue pas forcément le serveur Node local qu'elle a lancé. Il faut vérifier le port.

### Restant

- HSTS à allonger après quelques jours (1 jour → 6 mois).
- Lire `data/csp-reports.log` avant d'appliquer la CSP (SEC-04).
- Contrôles visuels de Google Maps et Windy dans la Gestion par Dimitri (CSP en simple observation, donc rien n'est bloqué).

---

## English summary

- **SEC-00 result** (commit `c393625`): Next 16.2.7 → 16.5.1 and nodemailer 8 → 10.6.6, so `npm audit` reports 0 vulnerabilities, down from 7 including 1 critical.
- **New protections:** security headers, CSP in report-only mode with a report endpoint, and rate limits on admin login, password reset and contact. HTTPS redirect is staged: a diagnostic header first, then the redirect once the server's real behaviour is known.
- **Tests:** 126/126 unit tests; local and isolated-server production builds pass.
- **Incidents:** the first live attempt failed because Next 16.5.1's native SWC needs glibc 2.29 while o2switch has 2.28. Production was rolled back from verified backups with no downtime. The fix is the official WASM SWC package.
- **Status:** deployed 11 Dec 2026 as V5.4.40, then V5.4.41 (HTTP→HTTPS 308 redirect, www kept). The real cause of the build failures was cPanel's npm `omit=dev`, fixed with `--include=dev`. Live checks passed.
