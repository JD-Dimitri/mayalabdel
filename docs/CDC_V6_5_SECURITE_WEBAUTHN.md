# V6.5 — Sécurité globale : WebAuthn / passkeys, TOTP, défense en profondeur

Date : 11/12/2026. Branche : `gestion-recoltes-codes-2026-12-04`.

Ce document complète :
- `CDC_V6_AUDIT_ARCHITECTURE.md` (V6, V6.1) ;
- `V6_2_PROCEDURE_NETTOYAGE.md` ;
- `CDC_V6_3_AUTHENTIFICATION_CLIENTS_COLLABORATION.md`.

**Note** : le document V6.4 cité n'a pas été reçu. Ce qui suit s'appuie sur V6 à V6.3 et sur ce complément.

**Décisions de sécurité validées par Dimitri** (V6.5 §00, prises en compte) :
- D12 : passkeys et TOTP pour Admin et collaborateurs, le code e-mail restant une vérification supplémentaire ;
- D13 : alphabet de 32 signes ;
- D14 : 5 min, 5 tentatives, 60 s, 3 renvois ;
- récupération de l'Admin par codes de secours et procédure SSH.

**Restent à valider** : les décisions structurantes D1–D11 et D15–D17, en particulier **D2 (stockage)**.

English summary at the end.

---

## 1. Audit de l'existant (vérifié le 11/12/2026 : code local, site en ligne, serveur en lecture seule)

| Domaine | Constat |
|---|---|
| Authentification Admin | Identifiant + mot de passe ; session signée HMAC, **exclusive**, 30 min d'inactivité ; cookie HttpOnly, Secure en production, SameSite=Lax |
| Mot de passe Admin | En production, `admin-credentials.json` est **absent** : le mot de passe est comparé à la variable `ADMIN_PASSWORD` du `.env.local` serveur. Si un mot de passe a été changé, il est stocké en HMAC-SHA256 (rapide, pas Argon2id ni scrypt) |
| Second facteur | **Aucun**, pour aucun rôle |
| Accès client historique | Codes `MLC` (HMAC), session client de 12 h, droit de 6 mois, limitation par IP (`rateLimit`) |
| Vérification client e-mail / SMS | Codée, **désactivée** en production ; activation refusée sans SMS |
| Persistance | Fichiers JSON, écriture atomique, file d'attente **par processus** |
| Node sur o2switch | **v22.24.0**, x86_64, glibc 2.28 ; le module intégré **`node:sqlite` fonctionne** (SQLite 3.54.1), sans dépendance native |
| HTTPS | Certificat valide, mais **HTTP n'est pas redirigé** : `http://mayalabdel.com/` et `http://mayalabdel.com/admin/login` répondent 200 |
| En-têtes de sécurité | **Aucun** : ni HSTS, ni CSP, ni X-Frame-Options, ni X-Content-Type-Options, ni Referrer-Policy, ni Permissions-Policy |
| Domaine `www` | `https://www.mayalabdel.com/` répond 200 sans redirection vers le domaine principal ; c'est un point à régler pour le RP ID WebAuthn |
| Documents privés | `/private/…` et `/data/…` → **404** en direct ; les PDF passent par des routes contrôlées |
| Téléversements | Contrôle du type réel des fichiers (`fileCheck.mjs`), images limitées aux formats sûrs (SVG refusé) |
| Limitation des requêtes | Présente sur l'accès client. **Absente** sur la connexion Admin (seulement un délai de 800 ms), sur la demande de réinitialisation du mot de passe et sur le formulaire de contact |
| Injection de HTML brut | 2 usages, tous deux avec du contenu **statique** (feuille de style, données structurées) : pas de risque XSS identifié |
| Dépendances (`npm audit --omit=dev`) | **7 vulnérabilités : 1 critique, 5 élevées, 1 modérée**. `next@16.2.7` cumule 25 avis (SSRF de l'optimiseur d'images, empoisonnement de cache, divulgations), corrigés par **16.5.1** (même version majeure). `postcss` et `sharp` sont corrigés avec Next. `nodemailer@8.0.11` : 15 avis, correction en **10.6.6** (changement de version majeure) |
| Secrets | `.env.local` hors Git, exclu des transferts ; aucun secret trouvé dans le dépôt (contrôle `git grep` habituel avant chaque push) |

## 2. Fonctionnalités de sécurité déjà opérationnelles

- Session Admin signée, échec fermé, expiration par inactivité, révocation par nouvelle connexion.
- Mode maintenance cohérent ; routes Admin protégées dans `proxy.js` et dans chaque route.
- Codes client hachés, comparaisons en temps constant, limitation par IP, validité de 6 mois.
- Suppressions protégées : périmètre, dépendances, phrase, mot de passe, **sauvegarde vérifiée** et fichiers mis de côté (V6.2).
- Fichiers privés hors de `public/`, contrôle des téléversements.

## 3. Vulnérabilités identifiées, par priorité

| # | Gravité | Vulnérabilité | Correction proposée | Lot |
|---|---|---|---|---|
| V1 | **Critique** | Next 16.2.7 : SSRF de l'optimiseur d'images, empoisonnement de cache… | Mise à jour vers **16.5.1**, build complet, 121 tests, test navigateur | **SEC-00** |
| V2 | **Élevée** | HTTP non redirigé : le mot de passe Admin peut circuler en clair si l'adresse est tapée en `http://` | Redirection 308 vers HTTPS dans `proxy.js` (selon `x-forwarded-proto`, à vérifier sur o2switch ; `.htaccess` reste intouché), puis HSTS progressif | SEC-00 |
| V3 | **Élevée** | Admin sans second facteur | Passkey et/ou TOTP (SEC-03), priorité Admin | SEC-03 |
| V4 | Élevée | Pas de limitation : connexion Admin, réinitialisation (bombardement d'e-mails), contact | `rateLimit` existant, par IP et par compte | SEC-00 |
| V5 | Élevée | nodemailer 8 (analyse d'adresses contournable) | Passage à 10.6.6 après tests d'envoi (version majeure) | SEC-02 |
| V6 | Moyenne | Pas d'en-têtes de sécurité (clickjacking, sniffing, fuite du Referer) | `nosniff`, `Referrer-Policy`, `frame-ancestors 'self'`, `Permissions-Policy` ; **CSP d'abord en mode observation (Report-Only)** pour ne pas casser Google Maps, Windy, les tuiles, Nominatim, Open-Meteo, les vidéos et les PDF | SEC-00 → SEC-04 |
| V7 | Moyenne | Mot de passe Admin en clair dans `.env.local` ou haché rapidement | Argon2id à la bascule (§14), suppression de `ADMIN_PASSWORD` ensuite | SEC-01 |
| V8 | Moyenne | Écritures concurrentes possibles entre processus Passenger | `node:sqlite` (D2) | SEC-01 |
| V9 | Faible | `www` servi en double | Redirection `www` → domaine principal (RP ID unique) | SEC-00 |
| V10 | Faible | CSRF couvert uniquement par SameSite=Lax | Contrôle de l'en-tête `Origin` sur toutes les requêtes POST | SEC-01 |

## 4. Architecture d'authentification cible

```
src/lib/auth/                     (moteur commun, serveur uniquement)
  identity.mjs     users, rôles, rattachements, permissions, portées (scopes)
  sessions.mjs     sessions opaques (256 bits), niveaux pre_auth / full / strong(t), rotation, révocation
  passwords.mjs    Argon2id (+ vérification des anciens hachages, re-hachage transparent)
  challenges.mjs   codes XXXX-XXXX-XXXX-XXXX (e-mail, SMS), HMAC, limites, consommation atomique
  webauthn.mjs     @simplewebauthn/server : options, vérifications, credentials
  totp.mjs         otpauth : enrôlement, vérification, anti-rejeu, secret chiffré AES-256-GCM
  recovery.mjs     codes de secours (usage unique, hachés)
  policy.mjs       politique par rôle et par opération (méthodes permises, step-up)
  risk.mjs         règles documentées (§20)
  events.mjs       journal de sécurité (sans aucun secret)
  guard.mjs        requireActor(request, {roles, permission, strongWithin})
src/app/api/auth/*  routes communes ; interfaces : /admin/login, /collaboration/login, /[locale]/espace-client/connexion
```

Pour une personne, le principe est : **une identité, plusieurs facteurs, une politique selon son rôle**. Les quatre espaces appellent le même moteur.

## 5. Bibliothèques proposées

| Besoin | Bibliothèque | Pourquoi | Compatibilité o2switch |
|---|---|---|---|
| WebAuthn / passkeys / FIDO2 | `@simplewebauthn/server` + `@simplewebauthn/browser` (v13) | Maintenue et répandue ; gère l'origine, le RP ID, les signatures, les indicateurs de sauvegarde et le compteur | JavaScript pur, Node ≥ 20 ✔ |
| TOTP (RFC 6238) | `otpauth` | Maintenue, sans dépendance | ✔ |
| QR code d'enrôlement | `qrcode` (SVG généré côté serveur) | Le secret ne transite par aucun service externe | ✔ |
| Argon2id | `@node-rs/argon2` (binaires précompilés) | Rapide, paramètres recommandés par l'OWASP | **à vérifier par une installation d'essai** (glibc 2.28) ; repli : `hash-wasm` (WASM, pur) |
| Base transactionnelle (D2) | **`node:sqlite`** (intégré à Node) | Transactions ACID, verrous entre processus, **aucune dépendance native** | **Vérifié sur le serveur** ✔ (avertissement « expérimental » à accepter, ou `better-sqlite3` en alternative) |
| Mots de passe compromis | API « Pwned Passwords » par plage (k-anonymat : seuls 5 caractères d'empreinte envoyés, gratuite, sans clé) ou liste locale | NIST 800-63B | Appel sortant ; décision D19 |
| SMS | À choisir (D18) : fournisseur européen (par exemple OVHcloud SMS ou Brevo) ou international | **Payant : aucune souscription sans autorisation** | API HTTPS ✔ |

## 6. Compatibilité Next.js et o2switch

- Toutes les routes d'authentification tournent dans le runtime Node.js (déjà le cas, `proxy.js` compris).
- Aucune bibliothèque proposée n'a besoin d'un service tiers, sauf le SMS et éventuellement Pwned Passwords.
- WebAuthn exige HTTPS (V2) et un **RP ID stable** : `mayalabdel.com`, avec l'origine `https://mayalabdel.com` seulement. En local, `localhost` est un RP distinct ; les credentials ne sont jamais partagés entre environnements.
- **Points à vérifier sur o2switch avant d'adopter une solution** :
  - que `x-forwarded-proto` est bien transmis (pour la redirection HTTPS) ;
  - que l'installation d'Argon2 réussit.

## 7. Architecture WebAuthn

**Enregistrement** : `generateRegistrationOptions` (rpID, nom de l'utilisateur, `excludeCredentials` = ses passkeys, `residentKey: preferred`, `userVerification: required` pour Admin et collaborateurs).
- Le challenge est stocké côté serveur (usage unique, 5 min) et lié à la session.
- `verifyRegistrationResponse` contrôle l'origine attendue, le RP ID, la signature et la vérification de l'utilisateur.
- Sont enregistrés : credentialId, clé publique, compteur, transports, indicateurs de sauvegarde et de synchronisation, AAGUID et nom donné par l'utilisateur.

**Authentification** : `generateAuthenticationOptions` (sans identifiant, pour une connexion « découvrable ») puis `verifyAuthenticationResponse`.
- Le compteur est mis à jour.
- **Une passkey synchronisée dont le compteur est nul ou non croissant n'est pas rejetée**, conformément aux recommandations de la bibliothèque ; ce cas est seulement journalisé.
- Le challenge est consommé de façon atomique.

**Interdictions** :
- aucune primitive cryptographique réimplémentée ;
- aucune origine élargie ;
- aucune attestation exigée (`attestationType: none`), donc aucune donnée d'appareil superflue.

## 8. Gestion des passkeys (Mon compte > Sécurité)

- **Ce que l'utilisateur peut faire** : ajouter une passkey, la nommer, voir la date de création et la dernière utilisation, révoquer. Il peut en avoir plusieurs.
- **Ajouter ou révoquer** demande une **authentification forte récente** (moins de 5 min). Une session volée seule ne suffit pas.
- **Dernier facteur fort** : sa suppression est **refusée** si la politique du rôle en exige un et qu'aucun remplaçant n'existe.
- **Modèle d'appareil** : jamais affirmé. On affiche seulement le nom donné par l'utilisateur, plus « synchronisée » ou « liée à cet appareil » si l'indicateur le dit.

## 9. Authentification biométrique locale : ce que fait réellement le site

- L'empreinte digitale, le visage, le code PIN, Windows Hello, Touch ID, Face ID ou une clé FIDO2 sont vérifiés **par l'appareil**. Le navigateur ne transmet qu'une **signature**, que le serveur contrôle avec la clé publique.
- **MAYALABDEL ne reçoit, ne stocke ni ne traite aucune donnée biométrique**, ni aucune clé privée. Le site ne choisit pas la méthode : c'est l'appareil qui la propose.
- **Textes de l'interface** (6 langues) : « Utilisez la méthode de déverrouillage de votre appareil (empreinte, visage, code ou clé de sécurité) ». Le site ne promet jamais qu'une empreinte sera demandée.

## 10. Politique de sécurité par rôle

| Rôle | Connexion | Facteurs acceptés | Opérations sensibles |
|---|---|---|---|
| **Owner (Abdel)** | Passkey avec vérification de l'utilisateur **ou** mot de passe + TOTP ; code e-mail en vérification supplémentaire si activé | Passkey, clé FIDO2, TOTP, codes de secours | Authentification forte de moins de 5 min |
| **Collaborateur** | Idem ; facteur fort **obligatoire avant tout accès aux données des clients** | Passkey, TOTP, codes de secours | Authentification forte de moins de 5 min |
| **Client** (direct ou de collaborateur) | Passkey proposée, **ou** mot de passe + code e-mail (ou SMS quand il sera validé) | Passkey, code e-mail, code SMS | Changement d'e-mail ou de téléphone, export de ses données : nouvelle vérification |

- **Pas de contournement** : un code e-mail ou SMS ne remplace jamais un facteur fort exigé pour le rôle.
- **Pas d'empilement** : une passkey avec vérification de l'utilisateur suffit seule. Pas de mot de passe en plus, et pas quatre vérifications à la suite.
- **Transition de l'Admin** : facteur fort **proposé** dès le lot SEC-03, puis **obligatoire** une fois deux facteurs enregistrés et testés par Abdel. Il n'est jamais bloqué.

## 11. Architecture TOTP

- **Paramètres** : `otpauth`, SHA-1, 6 chiffres, 30 s, tolérance ±1 période ; secret de 160 bits chiffré AES-256-GCM, avec une clé `AUTH_ENC_KEY` dédiée.
- **Enrôlement** : QR code SVG affiché une fois, plus la clé texte pour une saisie manuelle. Il est confirmé par un premier code valide.
- **Protections** :
  - **anti-rejeu** : la dernière période acceptée est mémorisée, un code déjà utilisé est refusé ;
  - 5 tentatives, puis temporisation progressive ;
  - révocation et ré-enrôlement après une authentification forte.
- **Applications compatibles** : Google Authenticator, Microsoft Authenticator, Aegis, et toute application conforme.

## 12. Récupération des comptes

| Perte | Solution |
|---|---|
| Téléphone, passkey ou clé physique | Autre facteur enregistré (au moins **deux** sont recommandés à l'Admin et demandés à l'enrôlement), ou un **code de secours** |
| Application TOTP | Passkey ou code de secours, puis ré-enrôlement |
| Messagerie, changement de numéro | Client : demande via Correspondance privée, puis vérification par la Maison et nouvelle invitation. Collaborateur : réactivation par Abdel |
| Panne SMTP ou SMS | Passkey ou TOTP, qui ne dépendent d'aucun service d'envoi |
| **Admin : tout perdu** | Commande SSH sur o2switch (`scripts/securite-admin.mjs`, avec la clé SSH de Dimitri) : révoque les sessions et facteurs d'Abdel, crée une invitation d'enrôlement à usage unique de 15 minutes, affichée **dans le terminal seulement**, et journalise. **Aucun parcours web ne permet de désactiver les facteurs forts.** |

- **Codes de secours** : 10 codes `XXXX-XXXX-XXXX-XXXX`, générés avec `crypto.randomInt`, hachés, à usage unique, affichés une seule fois, régénérables après une authentification forte.
- **Ce qui est exclu** : aucune question secrète, et aucune récupération par simple e-mail pour les rôles à facteur fort.

## 13. Réauthentification (« step-up »)

- La session contient `strongAuthAt`.
- Le garde `requireActor(…, { strongWithin: 300 })` refuse avec `401 step_up_required` ; l'interface ouvre alors la fenêtre passkey ou TOTP, puis rejoue l'action.
- **Opérations concernées** :
  - Tout supprimer, suppressions massives (récoltes, stocks, clients) ;
  - permissions, création d'un administrateur ;
  - coordonnées de sécurité, ajout ou retrait d'un facteur ;
  - export de données personnelles ;
  - modifications massives des stocks, droits d'accès clients, révocation massive de références ;
  - désactivation des protections, paramètres critiques.
- **« Tout supprimer »** garde toutes les étapes actuelles :
  1. périmètre, dépendances ;
  2. **sauvegarde vérifiée** ;
  3. phrase « je supprime tout » ;
  4. mot de passe ;
  5. **en plus**, réauthentification forte une fois le facteur fort de l'Admin en service ;
  6. journal.

## 14. Matrice des autorisations

Celle du V6.3 §8 reste valable. Elle est appliquée selon les principes **refus par défaut**, **moindre privilège** et **contrôle de propriété** :
- Chaque route déclare son rôle et sa permission. Toute route qui n'en déclare pas est refusée.
- Chaque lecture passe par une fonction de portée (`scopeX(actor)`).
- Chaque écriture n'accepte que des champs listés : pas d'affectation massive.
- Les identifiants dans l'URL sont revérifiés contre l'acteur (anti-IDOR / BOLA).
- Les réponses sont filtrées par rôle (pas d'exposition excessive).
- Des tests d'API directe, sans passer par l'interface, sont écrits pour chaque route.

## 15. Protection des données (RGPD)

- **Données WebAuthn stockées** : identifiant du credential, clé publique, compteur, transports, indicateurs, AAGUID et nom choisi. **Aucune donnée biométrique**, ce qui sera écrit dans le registre des traitements.
- **Minimisation** : IP tronquée dans les journaux, aucune géolocalisation, aucune empreinte d'appareil. Un identifiant d'appareil aléatoire est stocké dans un cookie, uniquement pour la règle « nouvel appareil ».
- **Conservation** (proposition, D16) :
  - événements de sécurité : 12 mois ;
  - challenges : supprimés après 24 h ;
  - sessions expirées : 30 jours.
- **Prestataires** : SMTP (hébergement o2switch, France) et SMS (à choisir, D18). Ils reçoivent seulement le destinataire et le message, et un contrat de sous-traitance est à vérifier.
- **Droits des personnes** : export et suppression du compte client par Abdel, journalisés.

## 16. SMTP et SMS

- **SMTP** :
  - **Modèle** : e-mail « Votre code de sécurité » (V6.3 §25) en 6 langues, sans lien de contournement ; la durée de validité réelle y est affichée.
  - **Mise à jour** : passage à nodemailer 10.6.6.
  - **Avant toute obligation** : test de réception réelle (D17).
  - **Suivi** : l'état est visible dans Sécurité (dernier envoi réussi ou en échec).
- **SMS international** :
  - **Branchement** : derrière l'interface `src/lib/sms` existante (fournisseur via `SMS_PROVIDER`).
  - **Protections contre le « SMS pumping »** :
    - liste des pays autorisés (D20) ;
    - limites par numéro, par compte, par IP et par jour ;
    - plafond budgétaire quotidien, avec envoi uniquement vers un numéro déjà vérifié du compte.
  - **Suivi** : consommation affichée dans Sécurité.
  - **Activation** : **reste désactivé** jusqu'au contrat et au test réel.

## 17. Maquettes

```
CONNEXION (selon les facteurs du compte)                 MON COMPTE > SÉCURITÉ
┌──────── Maya l'abdel® · Since 2007 ────────┐           ┌ Passkeys ─────────────────────────────┐
│        CONNEXION À VOTRE ESPACE             │           │ « iPhone de A. »  créée 02/01 · utilisée hier [Révoquer] │
│  [ 🔑 Se connecter avec ma passkey ]        │           │ « Clé USB »       créée 02/01 · jamais      [Révoquer] │
│  ── ou ──                                   │           │ [ + Ajouter une passkey ]               │
│  E-mail [__________]  Mot de passe [_____]  │           ├ Application d'authentification : active [Remplacer] │
│  [ Continuer ]                              │           ├ Codes de secours : 8 restants [Régénérer]           │
│  Besoin d'assistance ?                      │           ├ Sessions : 2 actives [Déconnecter partout]          │
└─────────────────────────────────────────────┘           └───────────────────────────────────────┘
ÉTAPE 2 : [Code de l'application] [Code reçu par e-mail] [Clé de sécurité]   (seules les méthodes permises s'affichent)

ADMIN > SÉCURITÉ ET AUTHENTIFICATION (français)
│ Comptes actifs · désactivés · protégés par un facteur fort · passkeys │ Sessions actives [Révoquer] │
│ Échecs (24 h) · challenges expirés · événements suspects · révocations · permissions modifiées │
│ SMTP : dernier envoi OK 11/12 18:40 │ SMS : désactivé │ Derniers tests de sécurité : 121/121 (date) │
```

Les secrets ne s'affichent jamais : ni mot de passe, ni code, ni secret TOTP, ni clé.

## 18. Modèle de données

Il complète le V6.3 §19 :

| Entité | Champs clés |
|---|---|
| `webauthnCredentials` | id, userId, credentialId (unique), publicKey, counter, transports, deviceType (`singleDevice` / `multiDevice`), backedUp, aaguid, nom, createdAt, lastUsedAt, revokedAt |
| `webauthnChallenges` | id, userId ou null, finalité (`register` / `authenticate` / `step_up`), challenge, sessionId, expiresAt, usedAt |
| `totpFactors` | userId, secret chiffré (iv, tag), confirmé le, dernière période utilisée, révoqué le |
| `recoveryCodes` | userId, empreinte, usedAt |
| `sessions` | plus : `strongAuthAt`, `authMethods[]`, `deviceId` |
| `riskEvents` | type, userId, règle, décision, date (sans donnée de localisation) |
| `securitySettings` | paramètres validés (durées, limites, méthodes par rôle, pays SMS autorisés, plafond SMS) |

## 19. Migrations

- **Stockage (D2)** : passage des données d'authentification et de commerce à **`node:sqlite`** (fichier `data/maya.db`, droits 600, sauvegardé avec `data/`). Les données de Gestion actuelles peuvent rester en JSON dans un premier temps, puis migrer avec un script réversible.
- **Compte Abdel** : création de l'utilisateur `owner`. Le mot de passe actuel est vérifié à la première connexion puis re-haché en Argon2id, et `ADMIN_PASSWORD` est retiré du `.env.local` après validation.
- **Mise à jour de Next vers 16.5.1** : technique et réversible (retour au commit précédent).
- **Production** : aucune migration sans autorisation explicite.

## 20. Plan de développement

| Lot | Contenu | Dépend de |
|---|---|---|
| **SEC-00 (urgent, petit)** | Next 16.5.1 ; redirection HTTPS et `www` ; en-têtes de base (`nosniff`, Referrer-Policy, frame-ancestors, Permissions-Policy) ; CSP en mode observation ; limitation sur connexion Admin, réinitialisation et contact | — |
| **SEC-01** | `node:sqlite`, identités, rôles, permissions, sessions multiples avec rotation et révocation, garde et portées, contrôle Origin, Argon2id, owner = Abdel | D1, D2 |
| **MÉTIER** | Suivi de production, stocks, collaborateurs, clients, commandes, prévisions, préparation, envois (lots A à G de la V6.1 + S5 et S6) | SEC-01 pour toute écriture commerciale |
| **SEC-02** | Codes `XXXX-…`, e-mail de sécurité en 6 langues, nodemailer 10, SMS (si D18 validée) | SEC-01 |
| **SEC-03** | WebAuthn (passkeys, FIDO2), TOTP, codes de secours, Mon compte > Sécurité, **Admin en premier** | SEC-01 |
| **SEC-04** | Réauthentification, récupération (script SSH), journal et tableau Sécurité, règles de risque, CSP appliquée, HSTS | SEC-02, SEC-03 |
| **SEC-05** | Audit final ASVS niveau 2 (preuves), tests de sécurité et fonctionnels, non-régression, appareils réels | tous |

## 21. Tâches parallélisables

- **Indépendants, sans migration** : SEC-00 et les travaux MÉTIER en lecture (tableau de bord Suivi de production, traçabilité, photo et vidéo, page Eurofins). Ils peuvent avancer en même temps que SEC-01.
- **Après SEC-01** : SEC-02 et SEC-03 sont indépendants l'un de l'autre.
- **Sans attendre** : l'e-mail de sécurité (gabarit, 6 traductions) et les traductions des interfaces de connexion.
- **Ce qui bloque** :
  - D2 bloque SEC-01, qui bloque toute écriture commerciale et tout compte collaborateur ou client ;
  - D18 bloque le SMS ;
  - D17 bloque toute vérification e-mail obligatoire.

## 22. Estimation de charge (jours de développement effectifs, tests compris)

| Lot | Estimation | Commentaire |
|---|---|---|
| SEC-00 | 1 à 2 j | Plus une vérification après la mise à jour de Next |
| SEC-01 | 5 à 7 j | Socle de tout le reste |
| MÉTIER (V6, V6.1, V6.3 S5–S6) | 20 à 30 j | Le plus gros chantier |
| SEC-02 | 2 à 3 j | + 1 à 2 j pour le SMS après le contrat |
| SEC-03 | 4 à 6 j | + tests sur appareils réels avec Dimitri |
| SEC-04 | 3 à 4 j | |
| SEC-05 | 3 à 5 j | |
| **Total** | **≈ 38 à 57 j** | Ce sont des estimations, pas des engagements, à réviser à la fin de chaque lot |

## 23. Impact sur la finalisation du Back Office

- La sécurité ajoute environ **15 à 25 jours** au chantier MÉTIER.
- **Pour éviter de retarder le Back Office** :
  - SEC-00 en premier, parce qu'il est court et corrige des failles réelles déjà en ligne ;
  - puis SEC-01, indispensable avant tout compte externe, mené **en parallèle** des écrans MÉTIER en lecture ;
  - SEC-03 pour l'Admin avant l'ouverture aux collaborateurs.
- **Les contrôles d'autorisation ne sont pas reportés** : ils arrivent avec SEC-01, avant les écrans métier en écriture.

## 24. Plan de tests

- **Unitaires** (`node --test`, dossiers temporaires) : codes, expiration, usage unique, rejeu, force brute, renvois, changement de canal, contournement du MFA, TOTP (dérive, rejeu), codes de secours, sessions (fixation, rotation, révocation), réauthentification, isolation et API directes (IDOR / BOLA / BFLA, affectation massive), concurrence (stocks, codes), intégrité des stocks, absence de code dans les journaux.
- **WebAuthn** : tests unitaires avec réponses signées générées, plus Chrome DevTools Protocol `WebAuthn.addVirtualAuthenticator` dans les tests navigateur sur l'exemple isolé, avec vérification de l'origine, du RP ID, de la signature et de la révocation. **Les tests sur appareils réels (empreinte, visage) seront faits par Dimitri et indiqués comme tels.** Un authentificateur virtuel ne sera jamais présenté comme un test d'empreinte.
- **Défense en profondeur** : XSS, CSRF (Origin), SSRF (recherche Nominatim et météo limitées à des domaines fixes, optimiseur d'images après la mise à jour), traversée de répertoires (PDF, images), téléversements, en-têtes et CSP (rapport sans blocage d'abord).
- **Non-régression** : les 121 tests existants, le build complet, 6 langues, responsive.
- **Aucun test intrusif en production** sans autorisation.

## 25. Critères d'ouverture réelle

**Collaborateurs et clients** : pas avant que **tous** ces critères soient remplis et vérifiés :
1. SEC-00 en ligne : Next corrigé, HTTPS forcé, en-têtes, limitation des requêtes.
2. SEC-01 : sessions multiples, gardes et portées, tests d'isolation au vert.
3. Facteur fort de l'Admin enregistré (2 facteurs) et testé par Abdel ou Dimitri.
4. Facteur fort obligatoire et testé pour les collaborateurs.
5. Réception SMTP réelle confirmée (D17) ; SMS seulement s'il est validé.
6. Réauthentification active sur les opérations sensibles.
7. Procédure de récupération de l'Admin testée sur l'exemple isolé.
8. Tests SEC-05 au vert, audit ASVS niveau 2 documenté (écarts listés, sans prétendre à une certification).
9. Sauvegarde et restauration de `data/maya.db` testées.
10. Validation écrite de Dimitri.

## 26. Risques et blocages

| Risque | Mesure |
|---|---|
| Mise à jour de Next qui casse une page | Build complet, 121 tests, test navigateur de l'exemple, retour arrière possible |
| CSP qui casse Google Maps, Windy, les vidéos ou les PDF | Mode observation d'abord, liste blanche précise, activation page par page |
| HSTS mal réglé (sous-domaines) | Durée courte au début, sans `includeSubDomains` tant que les sous-domaines ne sont pas vérifiés |
| `x-forwarded-proto` absent sur o2switch | Vérification avant la redirection ; sinon demander une règle à o2switch, `.htaccess` restant intouché |
| Argon2 natif non installable | Repli `hash-wasm`, ou scrypt (natif Node) en dernier recours |
| `node:sqlite` « expérimental » en Node 22 | Couche d'accès isolée, remplaçable par `better-sqlite3` |
| Abdel bloqué | 2 facteurs, codes de secours, script SSH |
| Coût SMS, pompage | Pays autorisés, plafonds, désactivé par défaut |
| Délais | SEC-00 et le travail MÉTIER en lecture d'abord ; lots courts livrés un par un |

## 27. Jauges d'avancement (exigences vérifiées ; D = développé, T = testé, V = validé par Dimitri, Dép = déployé, P = vérifié en production)

| Domaine | État | Jauge |
|---|---|---|
| GESTION (GPSGM, récoltes, variétés, Eurofins, suppressions) | D T V Dép P (V6.2 : D T seulement) | ████████░░ |
| SUIVI DE PRODUCTION | rien | ░░░░░░░░░░ |
| Gestion des stocks | données de base dans Gestion | █░░░░░░░░░ |
| Gestion collaboration / Clients collaboration | conçus | ░░░░░░░░░░ |
| Commandes / Prévisions / Préparation / Envois | conçus | ░░░░░░░░░░ |
| Internationalisation | site et espace client D T V Dép P | ██████░░░░ |
| Authentification (multi-rôles) | Admin unique D T Dép P | ██░░░░░░░░ |
| Codes temporaires | code client existant D T (non activé en production) | ███░░░░░░░ |
| SMTP | D Dép ; réception non confirmée | █████░░░░░ |
| SMS | interface D T ; aucun fournisseur | █░░░░░░░░░ |
| WebAuthn / TOTP | rien | ░░░░░░░░░░ |
| Sécurité des API | gardes Admin et client D T P ; pas de multi-rôles ; limitation partielle | ███░░░░░░░ |
| Sécurité des sessions | session signée D T P ; ni rotation multi-sessions, ni révocation fine | ███░░░░░░░ |
| Défense en profondeur | fichiers privés et téléversements OK ; **en-têtes, HTTPS forcé et dépendances à corriger** | ██░░░░░░░░ |
| Tests fonctionnels | 121 tests unitaires + tests navigateur Gestion | █████░░░░░ |
| Tests de sécurité | partiels (codes client, suppressions) | ██░░░░░░░░ |
| Responsive | site et Gestion testés | ██████░░░░ |
| Non-régression | 121/121 | ████████░░ |
| Prête pour l'ouverture aux collaborateurs et clients | critères §25 : 0 sur 10 remplis | ░░░░░░░░░░ |

## Décisions attendues

- **D2 (priorité)** : `node:sqlite` pour l'authentification et le commerce.
- **SEC-00** : l'autoriser maintenant (développement et tests ; le déploiement restera soumis à autorisation).
- **D16** : durées de conservation.
- **D17** : adresse de test SMTP.
- **D18** : fournisseur SMS (payant, à autoriser).
- **D19** : vérification des mots de passe compromis (API Pwned Passwords ou liste locale).
- **D20** : pays autorisés pour le SMS.
- **D21** : le domaine `www` redirige vers `mayalabdel.com` (RP ID unique).
- D1, D3 à D11, D15 : rappelés dans `REGISTRE_V6.md`.

---

## English summary

- **Audit findings (verified 11 Dec 2026):**
  - No second factor for any role.
  - The admin password is checked against an env variable or a fast HMAC hash.
  - **HTTP is not redirected to HTTPS**: the admin login page answers 200 over plain HTTP.
  - **No security headers** (no HSTS, CSP, frame or nosniff).
  - No rate limiting on admin login, password reset or contact.
  - `npm audit`: 1 critical and 5 high. **Next 16.2.7 has 25 advisories, fixed in 16.5.1** (same major); nodemailer needs 10.6.6.
  - o2switch runs Node 22.24 with a working built-in `node:sqlite`, so transactional storage needs no native module.
- **Target:** one shared auth engine (identities, sessions with step-up, Argon2id, challenges, WebAuthn via `@simplewebauthn/server`, TOTP via `otpauth`, recovery codes, risk rules, security events, guards and scopes).
- **Biometrics:** performed only by the device. The server verifies a signature and never collects biometric data or private keys.
- **Role policy:** owner and collaborators need a passkey or password + TOTP; clients get a passkey, or password + email/SMS code.
- **Admin recovery:** a second factor, recovery codes, and an SSH-only script.
- **Plan:**
  - SEC-00, an urgent small hardening of live issues;
  - SEC-01, the identity, session and storage foundation, run in parallel with read-only business screens;
  - business lots, then SEC-02 to SEC-05.
- **Effort:** about 38–57 development days in total.
- **Opening to real collaborators and clients:** only after 10 explicit criteria are met.
- **Next steps:** awaiting D2 and authorisation to start SEC-00.
