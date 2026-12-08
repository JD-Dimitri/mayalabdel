# Registre — correctif d'authentification administrateur V4.1 (08/12/2026)

> Version française d'abord ; version anglaise plus bas (*English version below*).

Branche de travail : `gestion-recoltes-codes-2026-12-04`, à partir du commit `c557b71`. Aucune fusion dans `main`, aucun déploiement, aucun push. Aucun secret, identifiant ou cookie n'a été affiché ni modifié. Le mot de passe et `ADMIN_SECRET` sont inchangés.

## 1. Cause exacte du blocage

Une modification locale non commitée a ajouté une **session exclusive** :

- `api/admin/login/route.js` enregistrait l'**horodatage** du jeton dans `data/admin-session.json` ;
- `verifySession` exigeait ensuite que l'horodatage du cookie soit égal à cette valeur.

Or `src/proxy.js` renouvelle le cookie **à chaque requête** avec un **nouvel horodatage** (session glissante). Dès la deuxième requête après la connexion, l'horodatage du cookie ne correspondait plus à la session active. Les pages et les API refusaient donc la session et renvoyaient vers la page de connexion. Le symptôme : « mot de passe correct, mais impossible d'entrer ».

**Preuves :**
- `data/admin-session.json` avait été écrit à 16 h 43 (heure locale), ce qui montre que la vérification des identifiants avait réussi.
- Lecture du code : le proxy calcule `newTs = Date.now()`, tandis que `verifySession` compare avec `activeSessionId`.

**Autres défauts trouvés :**
- Le proxy pouvait réécrire le cookie sur la réponse de connexion elle-même avec l'ancien jeton renouvelé.
- Fichier de session absent ou illisible : l'exclusivité était silencieusement désactivée.
- Secret de secours public codé en dur (deux copies).
- `data/admin-session.json` n'était pas exclu de Git.
- La vérification était dupliquée entre le proxy et `admin-auth.js`.

**Priorité des identifiants (vérifiée, inchangée) :** `data/admin-credentials.json`, s'il contient un hash, prime sur `ADMIN_PASSWORD`. Le nom d'utilisateur vient toujours de `ADMIN_USERNAME`.

**Runtime :** Next.js 16.2.7. Le proxy s'exécute dans le runtime **Node.js** (documentation embarquée `node_modules/next/dist/docs/.../proxy.md`, section « Runtime »). Les anciens commentaires sur le runtime Edge étaient obsolètes.

## 2. Architecture retenue

Un **module unique**, `src/lib/admin-session.mjs`, est utilisé par le proxy, les pages et les routes (via `admin-auth.js`).

- **Jeton** : `base64url({ v: 2, sid, iat, lat })` + `.` + HMAC-SHA256 (contexte `maya-admin-session-v2.`).
  - `sid` = `crypto.randomUUID()`, fixe pendant toute la session ;
  - `iat` = ouverture de la session ;
  - `lat` = dernière activité.
  - Toute modification de la charge invalide la signature (comparaison à temps constant).
- **Renouvellement** : même `sid`, même `iat`, `lat` actualisé, nouvelle signature. Inactivité maximale : 30 minutes. Durée absolue maximale : 12 heures.
- **Exclusivité** : le fichier `data/admin-session.json` vaut `{ v: 2, activeSessionId, issuedAt, updatedAt }`.
  - Il est écrit de façon **atomique** (fichier temporaire puis renommage), ce qui est sûr entre plusieurs processus Passenger.
  - Il n'est écrit **qu'à la connexion et à la déconnexion**, jamais au renouvellement.
  - Chaque requête privilégiée relit la session active : pages, API et contournement de la maintenance.
- **Échec fermé** : fichier absent, corrompu ou d'un ancien format → aucune session n'est valide. Une nouvelle connexion légitime le recrée (procédure de récupération).
- **Déconnexion** : la session est révoquée côté serveur seulement si le jeton présenté est la session active (un ancien onglet ne coupe pas la nouvelle session). Le bouton « Déconnecter » de Gestion (formulaire) renvoie vers la connexion.
- **Proxy** : la session est évaluée une seule fois par requête. Le proxy ne renouvelle jamais le cookie sur `/api/admin/login` ni sur `/api/admin/logout`. Une session révoquée perd aussi l'accès pendant la maintenance.
- **Secret** : `ADMIN_SECRET` est obligatoire en production (échec explicite : connexion indisponible, réponse 503). En développement seulement, un secret aléatoire propre au processus est utilisé, jamais une constante publique. La valeur existante n'est ni modifiée ni contrôlée.
- **Cookie** : `HttpOnly`, `SameSite=Lax`, `Path=/`, 30 minutes, `Secure` en production. Seule exception : HTTP sur `localhost` / `127.0.0.1`, parce que `npm run start` force `NODE_ENV=production`. Le domaine public reste toujours en `Secure`.

## 3. Migration

Les anciens cookies (`horodatage.signature`) et l'ancien fichier de session sont refusés. **Le propriétaire se reconnecte une seule fois** ; la connexion réécrit le fichier au nouveau format. Rien n'est supprimé.

## 4. Fichiers modifiés

**Correctif d'authentification :**
- `src/lib/admin-session.mjs` (nouveau)
- `src/lib/admin-auth.js`
- `src/proxy.js`
- `src/app/api/admin/login/route.js`
- `src/app/api/admin/logout/route.js`

**Tests :**
- `tests/auth/admin-session.test.mjs`
- `tests/auth/session-child.mjs`
- script `test:auth` dans `package.json`

**Chemins de remplacement réservés aux tests isolés :**
- `ADMIN_SESSION_FILE`, `ADMIN_CREDENTIALS_FILE` (dans `admin-auth.js` / `admin-session.mjs`) ;
- `MAINTENANCE_FILE` (dans `src/lib/maintenance.js`).

**Configuration :** `.gitignore` exclut `data/admin-session.json` et ses fichiers temporaires.

Aucune fonctionnalité de Gestion n'a été modifiée.

## 5. Tests exécutés

Identifiants, secret, fichier de session et maintenance de **test**, dans des dossiers temporaires. Les identifiants et la session réels n'ont jamais été utilisés.

| Tests | Résultat |
|---|---|
| Tests unitaires `test:auth` : T01-T18, T21-T24, secret absent | 14/14 |
| Tests HTTP sur un serveur de production isolé (port 3100, vrai proxy) | 19/19 |
| Non-régression `test:gestion` | 30/30 |
| Non-régression `test:surveillance` | 2/2 |
| Lint des fichiers du correctif | Propre |
| Build de production | OK (avertissement préexistant de traçage de fichiers, sans lien avec l'authentification) |

**Détail des tests unitaires :** connexion et refus ; requêtes successives ; `sid` et `iat` conservés au renouvellement ; expiration à 30 min ; ancienne session invalidée et non renouvelable ; déconnexion ; jeton falsifié ou mauvaise signature ; fichier absent ou corrompu ; 50 renouvellements simultanés ; deux processus distincts ; options du cookie ; ancien format ; aucune donnée sensible.

**Détail des tests HTTP :** 10 pages d'administration successives avec le cookie renouvelé à chaque réponse (le scénario exact du blocage) ; API successives ; maintenance active (visiteur redirigé, administrateur admis, privilège retiré après révocation) ; un seul `Set-Cookie` à la connexion malgré un ancien cookie (T25) ; déconnexion par appel et par formulaire.

## 6. Redémarrage local

- Le serveur MAYALABDEL du port 3000 (`next start`) a été arrêté seul, l'application reconstruite, puis le serveur relancé sur le port 3000. Disponibilité vérifiée : page de connexion 200, `/admin` sans session renvoie vers la connexion.
- Un serveur `next dev` lancé par le propriétaire pendant l'intervention (port 3001) n'a pas été arrêté.
- Une connexion faite sur ce serveur pendant les modifications a écrit un fichier de session de format intermédiaire. Il est simplement refusé : se reconnecter.

## 7. Risques résiduels

- Le fichier de session sur disque suppose que tous les processus Passenger partagent le même dossier `data/` (cas d'o2switch). Deux connexions strictement simultanées : la dernière écrite l'emporte, ce qui reste conforme à l'exclusivité.
- La durée absolue de 12 heures demande une reconnexion après une très longue journée d'activité continue.
- Aucune double authentification n'existe dans la version actuelle : rien à rendre compatible.

## 8. Validation manuelle restant à faire (propriétaire)

1. Ouvrir `http://localhost:3000/admin`.
2. Saisir les identifiants habituels.
3. Accéder au tableau de bord.
4. Ouvrir Gestion et naviguer entre toutes les rubriques.
5. Rester connecté pendant l'activité.
6. Se déconnecter.

Le correctif n'est **pas** déclaré validé avant cette vérification.

---

# Register — admin authentication hotfix V4.1 (2026-12-08)

Branch `gestion-recoltes-codes-2026-12-04`, from commit `c557b71`. No merge, deployment or push. No secret, credential or cookie was displayed or changed.

## 1. Root cause

An uncommitted local change stored the token **timestamp** as the active session ID. The proxy renews the cookie on every request with a **new timestamp**, so from the second request on the cookie no longer matched, and pages and APIs bounced the owner back to the login page.

**Evidence:** the session file was written at login time, which proves the credentials were accepted.

**Further defects:**
- the proxy could overwrite the login response cookie;
- a missing session file silently disabled exclusivity;
- a public hard-coded fallback secret;
- the session file was not git-ignored;
- verification logic was duplicated.

**Runtime:** Next.js 16.2.7 runs the proxy on Node.js.

## 2. Design

A single module, `src/lib/admin-session.mjs`:

- **Token**: signed payload `{ v: 2, sid (randomUUID, fixed), iat, lat }`.
- **Renewal**: keeps `sid` and `iat` and updates `lat`. 30-minute idle limit, 12-hour absolute limit.
- **Exclusivity**: the active session is written atomically to `data/admin-session.json`, only on login and logout, and re-checked on every privileged request, including the maintenance bypass.
- **Fail closed** on a missing or corrupt file; a new login recovers.
- **Logout** revokes server-side.
- **Proxy**: never renews on the login and logout routes.
- **Secret**: `ADMIN_SECRET` is mandatory in production.
- **Cookie**: `Secure` in production except plain HTTP on localhost.

## 3. Migration

Old cookies and the old file format are rejected; one re-login is needed.

## 4. Tests

| Tests | Result |
|---|---|
| Unit | 14/14 |
| Isolated HTTP against the real proxy | 19/19 |
| Gestion | 30/30 |
| Surveillance | 2/2 |
| Lint | Clean |
| Build | OK |

Test credentials and temporary files only.

## 5. Manual validation pending

The owner logs in on `localhost:3000`, browses every admin section, stays signed in and logs out.
