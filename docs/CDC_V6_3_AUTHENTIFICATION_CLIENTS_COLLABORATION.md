# V6.3 — Authentification centralisée, codes de sécurité, espace Clients Collaboration

Date : 11/12/2026. Branche : `gestion-recoltes-codes-2026-12-04`. Complète `CDC_V6_AUDIT_ARCHITECTURE.md` (V6, V6.1) et `V6_2_PROCEDURE_NETTOYAGE.md`.
Statut : **proposition à valider**. Aucun code V6.3 écrit, aucune migration faite. English summary at the end.

---

## 1. Audit de l'authentification existante (vérifié dans le code et en lecture seule sur le serveur)

| Espace | Mécanisme actuel | Points forts | Écarts constatés |
|---|---|---|---|
| **Admin** | Identifiant et mot de passe (`/api/admin/login`) → jeton signé HMAC (cookie `maya-admin`, HttpOnly, Secure en production, SameSite=Lax), 30 min d'inactivité ; **session exclusive** (une nouvelle connexion révoque l'ancienne) ; contrôle dans `proxy.js` et dans chaque route | Échec fermé si le secret manque ; aucune valeur de secours publique | **Pas de second facteur** ; mot de passe haché par HMAC-SHA256 (rapide, pas de fonction lente comme scrypt) ; en production, `data/admin-credentials.json` est **absent**, donc le mot de passe est comparé à la variable d'environnement ; limitation des tentatives réduite à un délai de 800 ms (pas de compteur par IP ni par compte) ; protection CSRF par SameSite=Lax uniquement |
| **Mot de passe oublié (admin)** | Jeton envoyé à `ADMIN_EMAIL` | Jeton à usage unique, expirant | Réinitialise le mot de passe seul (normal), mais aucun second facteur n'existe à récupérer |
| **Client (millésime)** | Code client (`MLC-…`) → empreinte HMAC → session client signée (`maya-client`, 12 h max, plafonnée à l'échéance du droit), validité de 6 mois à la première activation | Codes jamais stockés en clair ; limitation des tentatives ; session indépendante de la langue | Pas de compte : l'identité, c'est le coffret |
| **Double vérification client** | Codée et testée (V5) : code e-mail `XXX-123-E1` (10 min, 5 tentatives, renvoi après 60 s, 5 envois par heure, HMAC lié à la demande, `crypto.randomInt`) plus code SMS à 6 chiffres | Bonnes bases réutilisables | **Désactivée en production** (réglage `clientOtp` absent du magasin réel) et **impossible à activer** : le serveur refuse tant que le SMS n'est pas opérationnel |
| **Collaborateurs, clients de collaborateurs** | N'existent pas | — | À créer |

## 2. État réel de la double authentification

- **Admin** : aucune.
- **Client** : prête dans le code, inactive en production, bloquée par l'absence de SMS.
- **Conclusion** : aucune authentification multifacteur n'est en service aujourd'hui.

## 3. État des services SMTP et SMS

- **SMTP** : la production accepte les envois (réponse 250 OK du serveur le 06/12). **La réception réelle dans une boîte reste à confirmer** par un envoi de test vers une adresse fournie par Dimitri, avant toute vérification obligatoire par e-mail.
- **SMS** : `SMS_PROVIDER` non configuré en production, donc **désactivé**. Aucun service fictif ne sera activé. Pour l'activer, il faut un fournisseur réel (contrat, expéditeur), un test de réception, puis une validation.

## 4. Codes de sécurité `XXXX-XXXX-XXXX-XXXX`

- **Génération** : `crypto.randomInt` sur un alphabet de **32 signes** (`A–Z` sans `I` ni `O`, et `2–9`), soit **80 bits d'aléa**. Les signes ambigus (`0/O`, `1/I`) sont écartés pour faciliter la saisie. L'exemple du cahier des charges contient un « 1 » : si Dimitri tient aux 36 signes, le format reste identique (décision D13). Jamais `Math.random`, ni compteur, ni date, ni donnée personnelle ; aucun code universel.
- **Challenge** : `{ id aléatoire, userId, finalité (login_admin | login_collab | login_client | invitation | recuperation | changement_email), créé, expire (+5 min), tentatives, envois, statut (actif | utilisé | expiré | remplacé | bloqué), contexte (empreinte de la session de pré-authentification), utiliséLe }`.
- **Stockage** : uniquement `HMAC-SHA256(AUTH_CODE_SECRET, challengeId | userId | finalité | code)`. Le secret est dédié et distinct des secrets des sessions et des codes clients. Comparaison en temps constant (`timingSafeEqual`). Un code donné pour un autre compte ou une autre finalité ne correspond donc jamais.
- **Limites** (configurables, valeurs proposées) :
  - validité 5 min, 5 tentatives, renvoi au plus tôt après 60 s ;
  - 3 renvois par challenge ; tout renvoi invalide le code précédent ;
  - 10 challenges par heure et par compte, 30 par heure et par IP.
- **Usage unique, atomique** : la consommation (contrôle, puis statut « utilisé ») a lieu dans **une seule transaction** du magasin. Entre plusieurs processus Passenger, cela exige la décision D2 (SQLite recommandé). Test obligatoire : deux requêtes simultanées avec le même code, une seule réussit.
- **Jamais** dans les journaux, les URL, les réponses d'API, les traces, l'analytique ni Git. L'e-mail est le seul endroit où le code apparaît en clair. Les journaux d'audit ne conservent que l'identifiant du challenge et l'événement.
- **Énumération des comptes** : la même réponse est donnée, dans le même délai, que le compte existe ou non (« Si un compte correspond, un code a été envoyé »).

## 5. Véritable second facteur pour Admin et collaborateurs

1. **TOTP** (application d'authentification, RFC 6238) :
   - implémenté avec `node:crypto` (HMAC-SHA1, 30 s, 6 chiffres, tolérance de ±1 période), **sans nouvelle dépendance** ;
   - secret chiffré au repos (AES-256-GCM, clé serveur dédiée) ;
   - enrôlement par QR code affiché une seule fois ;
   - protection contre le rejeu : la dernière période utilisée est mémorisée.
2. **Codes de récupération** : 10 codes à usage unique au format `XXXX-XXXX-XXXX-XXXX`, affichés une seule fois, stockés uniquement sous forme d'empreinte.
3. **Passkeys / WebAuthn** : dans un second temps (lot S4). Cela demande une bibliothèque éprouvée (`@simplewebauthn/server`) et un essai sur le domaine réel.
4. **Code par e-mail** (demandé par Dimitri) : **vérification supplémentaire** qui s'ajoute au TOTP, ou reste en repli tant que le TOTP n'est pas enrôlé. **Il n'est jamais présenté comme un facteur fort.**

**Parcours Admin et collaborateur** : mot de passe → session de *pré-authentification* (5 min, aucun droit) → TOTP (ou code de récupération) → [code e-mail si activé] → **nouvelle** session complète (identifiant régénéré) → redirection vers l'espace du rôle.

## 6. Récupération du compte Admin (jamais par contournement)

| Situation | Procédure |
|---|---|
| Mot de passe oublié | Lien existant vers `ADMIN_EMAIL` ; le TOTP reste exigé après la réinitialisation |
| Téléphone (TOTP) perdu | Un des 10 codes de récupération, puis ré-enrôlement immédiat |
| Codes perdus et SMTP en panne | **Procédure serveur** : commande `node scripts/securite-admin.mjs --reinitialiser-2fa`, exécutable uniquement par SSH (clé de Dimitri) sur o2switch. Elle désactive le TOTP d'Abdel, révoque toutes ses sessions et le journalise. À la connexion suivante, le ré-enrôlement est obligatoire. Aucun bouton web ni lien ne permet de désactiver le second facteur. |
| Phase de transition | Le TOTP admin est **facultatif** tant qu'il n'est pas enrôlé et testé. Il devient obligatoire seulement après validation, pour qu'Abdel ne soit jamais bloqué. |

## 7. Quatre catégories d'utilisateurs, une seule identité

```
users (identité unique, e-mail normalisé UNIQUE)
 ├─ role = owner          → Abdel
 ├─ role = collaborator   → portefeuille de clients
 └─ role = client
        ├─ collaboratorId = null   → CLIENT DIRECT
        └─ collaboratorId = <id>   → CLIENT DE COLLABORATEUR (rattachement modifiable seulement par Abdel, journalisé)
```

- **Coffrets** : un client possédant plusieurs coffrets reste **un seul compte**. Ses droits de millésime (`clientAccess`) lui sont rattachés.
- **Codes historiques** : les codes `MLC-…` et la validité de 6 mois restent valables sans compte. Lors de la première connexion avec compte, le code peut être rattaché au compte, ce qui ne change pas l'échéance.

## 8. Matrice des autorisations (contrôle serveur, par ressource et par opération)

| Ressource / action | Owner | Collaborateur | Client de collaborateur | Client direct |
|---|---|---|---|---|
| Comptes, rôles, sécurité, sessions de tous | ✔ | ✘ | ✘ | ✘ |
| Ses propres sessions, mot de passe, 2FA | ✔ | ✔ | ✔ | ✔ |
| Clients | tous | **les siens** | lui-même | lui-même |
| Invitation d'un client | ✔ | ✔ (ses clients) | ✘ | ✘ |
| Réattribution d'un client | ✔ | ✘ | ✘ | ✘ |
| Catalogue commercial autorisé | ✔ | ✔ | ✔ | ✔ |
| Stock interne détaillé | ✔ | disponibilité autorisée | « disponible / sur demande » | idem |
| GPS exact des ruchers | ✔ | sur autorisation | ✘ | ✘ |
| Demande, pré-réservation | ✔ | pour ses clients | pour lui-même | pour lui-même |
| Commande | ✔ | pour ses clients (si autorisé) | pour lui-même | pour lui-même (D15) |
| Confirmer une réservation, attribuer des coffrets | ✔ | droit accordable (D9) | ✘ | ✘ |
| Préparation, envoi, distribution : modifier | ✔ | ✘ (lecture des siens) | ✘ (lecture des siens) | ✘ (lecture des siens) |
| Codes et mots de passe d'autrui | **jamais** | **jamais** | **jamais** | **jamais** |

**Mise en œuvre** : un seul garde serveur, `requireActor(request, { roles, permission })`, renvoie l'acteur vérifié depuis la session. Chaque requête de données est filtrée par une fonction de portée (`scopeClients(actor)`, `scopeOrders(actor)`) : le filtrage se fait côté serveur, jamais d'après un paramètre envoyé par le navigateur.

## 9. Architecture de CLIENTS COLLABORATION

```
/[locale]/espace-client/connexion            (connexion client unique : directs + clients de collaborateurs)
/[locale]/espace-client/activation           (invitation → mot de passe → code e-mail)
/[locale]/espace-client                      01 Mon espace
              …/miels                        02 Découvrir les miels
              …/collections                  03 Collections et millésimes
              …/demandes                     04-06 Mes demandes, pré-réservations, réservations (onglets par état)
              …/commandes                    07 Mes commandes
              …/envois                       08 Suivi de mes envois
              …/mes-miels                    09 Mes miels et mes coffrets (→ espace privé du millésime existant)
              …/analyses                     10 Mes analyses
              …/correspondance               11 Correspondance privée
              …/compte                       12 Mon compte (sessions, mot de passe, langue)
```

- Il est intégré au site public : en-tête, pied de page et sélecteur de drapeaux existants, 6 langues. Il ne ressemble pas à une interface d'administration.
- **Clients directs et clients de collaborateurs** : même espace ; seul le rattachement change ce qui est affiché (nom du collaborateur, « Votre conseiller »).
- **Ancienne page** `/client/informations-gestion` : elle reste l'espace privé du millésime, accessible par code comme aujourd'hui, ou depuis « Mes miels » une fois connecté.
- Le nom de route `espace-client` est une proposition (décision D11).

## 10. Création et invitation d'un client

1. Le collaborateur saisit nom, prénom, pays (ISO), ville, e-mail, téléphone E.164 et langue. Le serveur vérifie les **doublons** par e-mail normalisé : si le compte existe déjà, il ne crée rien et signale le cas à Abdel sans exposer le compte.
2. **Invitation** : jeton aléatoire de 256 bits, stocké sous forme d'empreinte, valable 7 jours, révocable, à usage unique, lié au client et au collaborateur. L'e-mail est traduit dans la langue du client et ne contient **aucun mot de passe**.
3. Le client ouvre le lien. La page **n'active rien à l'affichage** (protection contre les scanners de liens) : il faut cliquer sur « Activer mon compte ». Un code de sécurité est alors envoyé à **son** e-mail, puis il choisit **son** mot de passe (scrypt). Le compte devient actif, l'invitation est consommée et l'événement est journalisé.
4. Le collaborateur voit l'état « invité », « actif » ou « expiré », jamais le mot de passe ni le code.

## 11. Commande directe par le client

1. **Choix** : 02 Découvrir ou 03 Collections → panier de plusieurs lignes (variété ou collection, millésime si disponible, pots ou coffrets).
2. **Type** : intérêt, pré-réservation (récolte future autorisée), demande de réservation ou commande, selon les règles d'Abdel (D15).
3. **Validation** : client et collaborateur sont rattachés automatiquement côté serveur. Le client ne ressaisit pas son identité ; seule l'adresse de livraison est demandée si nécessaire.
4. **Résultat** : une seule fiche `requests` (V6.1 §V6.1-7), avec `origin = client` et `createdBy = userId`. Message affiché : « Demande enregistrée — la disponibilité sera confirmée par la Maison ». Aucune promesse de disponibilité, aucun paiement (pas de Stripe).
5. **Suivi** : dans 04-08, avec les mêmes statuts traduits.

## 12. Parcours du collaborateur

Connexion (mot de passe, TOTP, code e-mail) → tableau de bord → **Mes clients** :
- liste, invitations, comptes actifs ;
- filtres, indicateurs par client.

Il ouvre la fiche d'un client : demandes, réservations, commandes, préparation, envois, distributions. Il peut créer une demande ou une commande **pour** ce client (`origin = collaborator`), puis suivre les états. Il n'a jamais accès aux secrets du client.

## 13. Remontée automatique vers Abdel

Il n'y a **pas de copie** : client, collaborateur et Abdel lisent **la même** demande ou commande, chacun à travers son filtre de portée. Dans Suivi de production, la rubrique **« Commandes des clients des collaborateurs »** est une vue filtrée de `requests`. Elle reprend les 16 colonnes et 11 filtres demandés, plus une **vue consolidée par produit** (somme par variété, composition et millésime, tous collaborateurs confondus). Chaque écran recalcule à la lecture et affiche l'heure du calcul.

## 14. Intégration avec GESTION

- **Encadré** : un encadré « Besoins commerciaux » apparaît sur une récolte et sur une variété. Il montre en lecture les coffrets demandés, réservés et à couvrir, avec un lien vers Suivi de production.
- **Séparation** : aucune commande ne se gère dans GESTION. Les données scientifiques restent dans GESTION, la gestion opérationnelle dans Suivi de production.

## 15 à 18. Intégration avec Suivi de production, stocks, prévisions, préparations et envois

Ces quatre intégrations reprennent sans changement la V6.1 (§V6.1-3 à 13) :

| Domaine | Ce que la V6.3 ajoute |
|---|---|
| **Suivi de production** | Nouvelle source de demandes (`origin = client`) et nouvelle rubrique « Commandes des clients des collaborateurs » |
| **Stocks** | Une réservation confirmée change l'état des coffrets dans une transaction ; une commande issue d'une réservation ne décompte rien de plus |
| **Prévisions** | Elles incluent les demandes des clients au même titre que celles des collaborateurs, toujours par variété et composition. Exemple vérifié : A 40 + B 35 + C 25 = 100 demandés ; avec 60 disponibles et compatibles, il reste 40 à couvrir |
| **Préparation et envois** | Le client et son collaborateur voient l'état de leurs commandes ; le mode d'expédition reste configurable |

## 19. Modèle de données complémentaire (complète V6.1 §V6.1-7)

| Entité | Champs clés |
|---|---|
| `users` | id, role, email (unique, normalisé), emailVerifiedAt, phone E.164, phoneVerifiedAt, nom, prénom, pays et ville de résidence, langue, statut (`invite`, `actif`, `desactive`, `bloque_temporaire`), passwordHash (scrypt), createdAt |
| `clientRelations` | clientUserId, collaboratorUserId ou null, depuis, historique des réattributions |
| `permissions` | userId, clé (`orders.create_for_client`, `reservations.confirm`, `gps.exact`…), accordée par, date |
| `invitations` | id, tokenHash, clientUserId, collaboratorUserId, expire, statut, consommée le |
| `sessions` | id (empreinte du jeton), userId, niveau (`pre_auth` / `full`), créée, dernière activité, expiration absolue, IP (tronquée), agent, révoquée |
| `authChallenges` | voir §4 |
| `authFactors` | userId, type (`totp`, `recovery`, `webauthn`), secret chiffré ou empreintes, enrôlé le, dernière utilisation |
| `securityEvents` | id, date, userId ou null, type (`login_ok`, `login_echec`, `code_envoye`, `code_refuse`, `blocage`, `session_revoquee`…), IP tronquée, **jamais de code** |
| `requests` (V6.1) | plus : `origin` (`client` / `collaborator` / `owner`), `createdBy`, `orderNumber` quand elle devient commande |
| `clientAccess` (existant) | plus : `userId` facultatif (rattachement au compte) ; échéance de 6 mois inchangée |

## 20. Routes et API proposées

- **Pages** :
  - `/admin/login` (existant, plus étape 2FA), `/admin/securite` (nouveau) ;
  - `/collaboration/login`, `/collaboration/*` ;
  - `/[locale]/espace-client/{connexion,activation,…}` ;
  - `/admin/suivi-production/commandes-collaborateurs`.
- **Authentification (moteur commun)** :
  - `POST /api/auth/login` `{espace, identifiant, motDePasse}` → session `pre_auth` plus challenge ;
  - `POST /api/auth/verify` `{challengeId, code | totp}` ;
  - `POST /api/auth/resend`, `POST /api/auth/logout`, `POST /api/auth/logout-all` ;
  - `POST /api/auth/totp/{enroll,confirm}`, `POST /api/auth/password/{forgot,reset}`, `POST /api/auth/invitation/{accept}`.
- **Métier** :
  - `GET/POST /api/commerce/{clients,invitations,requests,orders}` ;
  - `GET /api/commerce/catalogue` (vue commerciale filtrée) ;
  - `GET /api/admin/security/{sessions,events}`, `POST /api/admin/security/{revoke,disable}`.
- **Garde CSRF** : toutes les routes POST vérifient l'en-tête `Origin` (même origine). Les cookies restent HttpOnly, Secure, SameSite=Lax ; le préfixe `__Host-` est utilisé en production.

## 21. Maquettes (principes)

```
CONNEXION (site public, 6 langues, drapeau actif en haut à droite)
┌──────────────── Maya l'abdel® · Since 2007 ────────────────┐
│                VÉRIFICATION DE VOTRE IDENTITÉ               │
│  Un code de sécurité a été envoyé à j•••@g•••.com           │
│  [ ____ - ____ - ____ - ____ ]   valable encore 4:32        │
│  [ Valider ]          Renvoyer le code (dans 0:45)          │
└─────────────────────────────────────────────────────────────┘
CLIENTS COLLABORATION — MON ESPACE
│ Bonjour X.      Votre conseiller : Collaborateur A          │
│ [Découvrir les miels] [Mes demandes 2] [Mes commandes 1]     │
│ Dernière commande C-0012 — En préparation ●●●○○              │
ADMIN > SÉCURITÉ ET AUTHENTIFICATION (français)
│ Comptes actifs 12 · Sessions 5 · Échecs (24 h) 3 · Bloqués 0 │
│ Sessions : utilisateur · rôle · depuis · dernière activité · [Révoquer] │
│ Événements : date · type · compte · IP tronquée  (aucun code affiché)   │
```

## 22. Migrations

- **Additives uniquement** : `users`, `clientRelations`, `permissions`, `invitations`, `sessions`, `authChallenges`, `authFactors`, `securityEvents`, plus le champ `userId` facultatif sur `clientAccess`.
- **Compte Abdel** : création de l'utilisateur `owner` à partir du mot de passe actuel. À la première connexion réussie, le mot de passe est re-haché en scrypt de manière transparente. L'ancienne session exclusive reste active jusqu'à la bascule validée.
- **SQLite (D2)** : fortement recommandé, car la consommation atomique des codes et les réservations concurrentes en dépendent.
- **Production** : aucune migration sans autorisation. Il n'y a aujourd'hui ni données de collaborateurs ni données de clients à convertir.

## 23. Plan de développement incrémental (s'insère avant le lot A de la V6.1)

| Lot | Contenu | Production |
|---|---|---|
| **S1** | Moteur commun : générateur `XXXX-XXXX-XXXX-XXXX`, challenges, HMAC, limites, événements, e-mail « Votre code de sécurité » (6 langues). Tests 1 à 17 | non |
| **S2** | Utilisateurs, sessions multiples (pré-authentification et complète), gardes serveur et portées, Origin/CSRF, scrypt | non |
| **S3** | Admin : TOTP, codes de récupération, script SSH de secours, page Sécurité et authentification. Le TOTP reste facultatif jusqu'à validation | après validation |
| **S4** | Collaborateurs : comptes, invitation par Abdel, TOTP obligatoire (WebAuthn ensuite) | après validation |
| **S5** | Clients : invitation, activation, connexion, CLIENTS COLLABORATION (01, 02, 03, 12) | après validation |
| **S6** | Demandes et commandes du client et du collaborateur → lots B à F de la V6.1 (remontée, prévisions, stocks, préparation, envois) | après validation |
| **S7** | Tests de parcours 1 à 10, 6 langues, responsive, non-régression | — |

## 24. Tests

- **Sécurité** : les 25 tests de la section 29 deviennent des tests `node --test` dans un dossier temporaire, avec envoi d'e-mails simulé (aucun envoi réel).
- **Parcours** : les scénarios 1 à 10 de la section 30 s'exécutent en navigateur sur l'exemple isolé `archives-local/exemple-gestion`.
- **Contrôles automatiques** :
  - recherche du motif `[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}` dans les journaux et réponses produits pendant les tests : il doit être absent ;
  - test de concurrence sur la consommation d'un code, y compris entre deux processus.

## 25. Risques et blocages

| Risque | Mesure |
|---|---|
| Abdel bloqué (SMTP, téléphone perdu) | TOTP facultatif jusqu'à validation, codes de récupération, script SSH de secours |
| Réception SMTP non confirmée | Test réel avant toute vérification e-mail obligatoire |
| SMS indisponible | Reste désactivé ; jamais exigé |
| Consommation atomique entre processus | Décision D2 (SQLite) |
| Mot de passe admin en HMAC rapide | Passage à scrypt à la bascule |
| Confusion des codes (référence gravée, code de sécurité, code client `MLC`, droit de 6 mois) | Formats distincts, finalités distinctes, libellés distincts dans les écrans et les e-mails |
| Données personnelles (RGPD) | Minimisation, IP tronquées, durées de conservation à décider (D16) |
| Volume du chantier | Lots S1 à S7 indépendants, livrés et testés un par un |

## 26. Jauges réelles

| Chantier | Avancement | État vérifié |
|---|---|---|
| S1 Codes de sécurité | ███░░░░░░░ | générateur, HMAC et limites existent pour le code client (format `XXX-123-E1`) ; format V6.3 à faire |
| S2 Utilisateurs et sessions | █░░░░░░░░░ | session admin signée existante ; multi-utilisateurs à faire |
| S3 2FA Admin | ░░░░░░░░░░ | aucun second facteur |
| S4 Collaborateurs | ░░░░░░░░░░ | à faire |
| S5 Clients Collaboration | █░░░░░░░░░ | espace millésime existant ; comptes à faire |
| S6 Commandes et remontée | ░░░░░░░░░░ | conception V6.1 et V6.3 livrée |
| SMTP / SMS | ████░░░░░░ | SMTP accepté, réception à confirmer ; SMS absent |

V6 + V6.1 + V6.2 + V6.3 ≈ **15 %**. Seuls l'existant et la V6.2 sont développés.

## Décisions attendues (complètent D1 à D10)

- **D11** : routes `/[locale]/espace-client/*` (client) et `/collaboration/*` (collaborateur).
- **D12** : TOTP pour Admin et collaborateurs (recommandé), puis WebAuthn ; code e-mail en vérification supplémentaire.
- **D13** : alphabet des codes : 32 signes sans `0 O 1 I` (recommandé) ou 36 signes.
- **D14** : paramètres des codes (5 min, 5 tentatives, 60 s, 3 renvois).
- **D15** : le client peut-il passer une « commande » directement, ou seulement une demande de réservation que la Maison confirme ?
- **D16** : durée de conservation des journaux de sécurité et des données clients.
- **D17** : envoi d'un e-mail de test réel vers une adresse fournie par Dimitri, pour confirmer la réception SMTP.

---

## English summary

- **Audit:**
  - The admin uses a password and an exclusive signed session, with no second factor, a fast HMAC password hash and no per-IP throttling.
  - Client millésime access uses hashed `MLC` codes, a 12-hour session and a 6-month right.
  - Client email + SMS verification is coded but disabled in production, because SMS is not configured.
  - SMTP accepts mail; real delivery is still to be confirmed.
- **Proposal:**
  - One identity table with four categories (owner, collaborator, direct client, collaborator's client) and server-side guards and scoping on every resource.
  - Security codes `XXXX-XXXX-XXXX-XXXX` drawn with `crypto.randomInt` (80 bits), bound to a challenge (user and purpose), stored only as an HMAC with a dedicated secret, valid 5 minutes, at most 5 attempts, single use with atomic consumption (SQLite recommended), and never written to logs or URLs.
  - TOTP (no new dependency) plus recovery codes as the real second factor for owner and collaborators; WebAuthn later. The email code is an extra check, not strong MFA.
  - Admin recovery through SSH-only server script; no web bypass.
  - A client space integrated into the public site in 6 languages, with invitations, orders and tracking. A single order record is visible to client, collaborator and owner through scoping, with no copies.
- **Plan:** lots S1–S7, before the V6.1 lots A–F.
- **Pending:** decisions D11–D17. No production deployment or migration.
