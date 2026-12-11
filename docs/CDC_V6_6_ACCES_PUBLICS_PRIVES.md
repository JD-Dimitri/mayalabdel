# V6.6 — Réorganisation des accès publics et privés

Date : 11/12/2026. Branche : `gestion-recoltes-codes-2026-12-04`. Complète `CDC_V6_AUDIT_ARCHITECTURE.md`, `CDC_V6_3_AUTHENTIFICATION_CLIENTS_COLLABORATION.md` et `CDC_V6_5_SECURITE_WEBAUTHN.md`.

**Statut** : audit fait et menu corrigé en local (lot A). Le reste est une proposition à valider : aucune page nouvelle, aucune migration, rien en ligne.

[English summary at the end](#english-summary)

---

## 1. Architecture actuelle des accès (vérifiée dans le code le 11/12/2026)

### 1.1 Pages publiques et privées

| Route | Rôle réel aujourd'hui | Authentification |
|---|---|---|
| `/[locale]/acces-analyses-eurofins` | Saisie d'un code. Trois types de code sont acceptés, dans cet ordre : (1) code client de la Gestion `MLC-…`, (2) code produit gravé (ex. `TR001-089/345`) dont l'accès a été donné, (3) ancien code fiche du CMS suivi d'un code document | Session signée `maya-client` (HttpOnly, 12 h, plafonnée à la fin du droit de 6 mois) |
| `/[locale]/client/informations-gestion` | **Fiche du coffret et du millésime** : miel, variété, récolte, terroir, carte, analyses, PDF, conservation. C'est la **destination du parcours Eurofins**, pas un espace commercial | Même session `maya-client` |
| `/[locale]/correspondance-privee` | Correspondance privée, fonction historique d'ACCÈS PRIVÉ | Code de correspondance |
| `/reception-mails-correspondance-privee` | Version web des correspondances envoyées par e-mail | Lien de la correspondance |
| `/admin/login`, `/admin/*`, `/admin/gestion` | Administration propriétaire (français) | Mot de passe, cookie `maya-admin`, 30 min, session exclusive |
| Collaborateurs, espace client commercial | **N'existent pas** | — |

### 1.2 Mécanismes communs

- **Sessions** : `maya-admin` (Admin) et `maya-client` (droit sur un coffret). La session client est commune aux 6 langues : changer de langue ne relance ni le parcours ni les envois.
- **Double vérification client** (V5.1, e-mail + SMS) : codée et testée, mais **désactivée en production** et impossible à activer tant que le SMS n'existe pas.
- **Traductions** : les textes fixes viennent de `src/data/translations.js` ; les fiches suivent la traduction humaine (V5.4.45). Le sélecteur de langue est le composant rond-drapeau `FlagLanguagePicker` / `LanguageSwitcher`.
- **Maintenance** : `src/proxy.js` laisse passer `/admin`, `/api/`, `/maintenance` et les chemins publiés pendant la maintenance. Les futures pages devront y être ajoutées selon la décision D3.

### 1.3 Liens existants vers les accès

- Eurofins : lien depuis la page *Excellence & pureté*, dans les e-mails de remise de code, dans le plan du site. Il n'est ni dans le menu ni dans le pied de page.
- « Espace client » : sous-menu d'ACCÈS PRIVÉ, ajouté le 11/12 (commit b5e56b9), **retiré par la correction V6.6**.

## 2. L'intégration erronée dans ACCÈS PRIVÉ

- Le commit **b5e56b9** a transformé ACCÈS PRIVÉ en menu à deux entrées : *Correspondance privée* et *Espace client*.
- Cette entrée « Espace client » menait à `/client/informations-gestion`, c'est-à-dire à **la fiche du coffret** (parcours Eurofins), et non à un espace commercial. Le libellé promettait donc une fonction qui n'existe pas.
- Le 08/12, le parcours Eurofins avait aussi été décrit comme « espace client complet ». Dans le code, il s'agit bien d'un **droit d'accès à un coffret** (élément H du §6), pas d'un compte client.

**Correction faite (lot A, en local, testée)**
- ACCÈS PRIVÉ redevient un lien direct vers la correspondance privée, comme avant le 11/12.
- La fiche du coffret reste accessible par le parcours Eurofins, sans changement.
- L'alignement à droite du sous-menu, inoffensif, est conservé. Les libellés traduits « Espace client » restent disponibles pour le futur accès.
- Le test du menu a été réécrit en conséquence.

## 3. Routes réutilisables et routes à créer

| Besoin V6.6 | Existant réutilisable | À créer |
|---|---|---|
| A. Accès analyses Eurofins | `/[locale]/acces-analyses-eurofins`, `/api/eurofins/*`, `/client/informations-gestion`, session `maya-client` | Étape de vérification du droit (§4) |
| B. Accès collaborateurs | Mise en page des formulaires, `FlagLanguagePicker`, limitation des tentatives | `/[locale]/acces-collaborateur` |
| Espace collaboration | — | `/[locale]/collaboration/*` (6 langues demandées, donc sous `[locale]`) |
| C. Accès espace client | Parcours de code e-mail V5.1 (`otpEmail.mjs`), session commune aux langues | `/[locale]/acces-espace-client` |
| Espace client commercial | Catalogue et données de la Gestion (vues filtrées) | `/[locale]/espace-client/*` |
| Moteur commun | `clientSession.mjs`, `rateLimit`, garde même origine | `/api/auth/*` (identités, challenges, TOTP, WebAuthn) — SEC-01 |
| Administration | `/admin/login`, `/admin/gestion` | `/admin/suivi-production/*`, `/admin/securite` |

Aucune des quatre routes nouvelles n'existe déjà : il n'y a pas de doublon. Ces routes remplacent la proposition D11 (`/collaboration/login`, `/espace-client/connexion`).

## 4. Parcours Eurofins (détenteur d'un coffret)

```
/acces-analyses-eurofins
  « RÉFÉRENCE DE VOTRE COFFRET » → 001-049/312 → [Consulter les analyses]
        │
        ├─ référence inconnue ou droit inexistant → même message neutre (pas d'indication)
        │
        └─ référence connue + droit actif → VÉRIFICATION DU DROIT (voir D22)
                 │
                 └─ réussie → session « droit coffret » (6 mois depuis l'activation effective)
                          → /client/informations-gestion : fiche du miel et du coffret
```

**Contenu de la fiche**, inchangé et déjà en place : image des ruches-troncs en priorité, présentation, variété, origine botanique, millésime, référence, rareté, terroir, carte, récolte, analyse organoleptique, analyse Eurofins, PDF autorisés, vidéo, dégustation, conservation. Les champs confidentiels restent masqués (accès internes du rucher, coordonnées précises).

**Point de sécurité important.**
- Aujourd'hui en production, la double vérification est désactivée. Une référence gravée **seule** ouvre donc la fiche et les analyses, si l'accès a été donné.
- Or une référence gravée est prévisible : `001-049/312` → `001-050/312`…
- V6.6 demande de ne pas la traiter comme un secret. Il faut un second élément (décision **D22**).

## 5. Parcours Collaborateur et parcours Client

### Collaborateur

```
/acces-collaborateur → identifiant ou e-mail + mot de passe → [Se connecter]
   ├─ passkey enregistrée : [Se connecter avec une passkey] → vérification locale de l'appareil → session
   └─ mot de passe correct → challenge TOTP (application d'authentification) → session « collaborateur »
        → /collaboration (tableau de bord)
```

- Un code e-mail ou SMS **ne remplace jamais** le TOTP ou la passkey, conformément à V6.5.
- Messages d'erreur identiques, que l'identifiant existe ou non.
- Récupération : lien e-mail à usage unique. Le second facteur se récupère par des codes de secours, ou par Abdel après vérification.
- Les permissions sont vérifiées à chaque requête sur le serveur, selon le portefeuille du collaborateur.

### Client

```
/acces-espace-client → « Votre code client personnel » → [Accéder à mon espace]
   ├─ passkey enregistrée : [Se connecter avec une passkey] → session « client »
   └─ code client reconnu → code temporaire XXXX-XXXX-XXXX-XXXX envoyé à l'e-mail vérifié
        (ou au téléphone vérifié quand le SMS existera) → saisie → session « client » → /espace-client
```

- Le code temporaire est généré par `crypto`, à usage unique, valable 5 min, avec 5 tentatives, un renvoi après 60 s et 3 renvois au plus (D14 validée). Alphabet de 32 signes sans `0 O 1 I` (D13 validée). L'exemple fictif `XG12-1542-Y12E-1E6B` contient un « 1 » ; les vrais codes n'en contiendront pas.
- **Ce parcours n'est pas une MFA forte.** Le code client est un identifiant, pas un secret, et le code e-mail prouve seulement l'accès à la boîte. L'écran parlera de « vérification de votre identité », jamais de « double authentification ».
- **Passkey proposée** après la première connexion : ensuite, connexion en un geste, sans mot de passe ni code.
- Un client direct et un client de collaborateur utilisent **le même portail**. Les données affichées dépendent du compte.

## 6. Distinction des identifiants

| | Élément | Exemple ou format proposé | Secret ? | Durée | Révocation |
|---|---|---|---|---|---|
| A | Identifiant interne du compte | UUID | non, jamais affiché | permanent | désactivation du compte |
| B | Code client personnel | `MC-XXXX-XXXX` (D24) | non : identifiant | permanent | régénération par Abdel |
| C | Identifiant du collaborateur | e-mail ou identifiant choisi | non | permanent | désactivation |
| D | Référence gravée du coffret | `001-049/312` | **non : prévisible** | permanent, jamais modifiée | — |
| E | Référence de lot | lot de récolte | non | permanent | — |
| F | Référence de commande | `CMD-2026-000123` | non | permanent | annulation |
| G | Code temporaire | `XXXX-XXXX-XXXX-XXXX` | **oui** | 5 min, usage unique | consommation ou expiration |
| H | Droit d'accès au coffret | lien coffret ↔ client, ou code `MLC-…` | oui (code) | 6 mois après activation | Abdel |
| I | Session authentifiée | cookie HttpOnly signé | oui | Admin 30 min, collaborateur 8 h, client 12 h | déconnexion, « déconnecter partout », Abdel |

Un client qui possède plusieurs coffrets garde **un seul code client (B)**, auquel ses droits (H) sont rattachés. La référence gravée (D) n'est jamais réutilisée comme identifiant de compte.

## 7. Politique d'authentification par rôle (reprend V6.5, sans complexité ajoutée)

| Rôle | Connexion | Facteur fort | Opérations sensibles |
|---|---|---|---|
| Abdel (propriétaire) | `/admin/login` : passkey, ou mot de passe + TOTP | obligatoire une fois deux facteurs testés (jamais bloqué) | réauthentification de moins de 5 min |
| Collaborateur | `/acces-collaborateur` : passkey, ou mot de passe + TOTP | **obligatoire avant toute donnée client** | idem |
| Client | `/acces-espace-client` : passkey, ou code client + code e-mail | non exigé (présenté honnêtement) | changement d'e-mail ou de téléphone : nouvelle vérification |
| Détenteur de coffret | `/acces-analyses-eurofins` : référence + vérification du droit (D22) | non | — |

## 8. Maquettes des trois pages

Charte commune :
- fond noir, titre doré fin en capitales espacées, logo authentique et « Since 2007 » ;
- encadré centré de 420 px au plus, champs blancs à texte noir, bouton doré au contour fin ;
- rond-drapeau en haut à droite ;
- arabe affiché de droite à gauche ;
- aucun débordement horizontal.

```
┌───────────────── ACCÈS ANALYSES EUROFINS ─────────────────┐
│                [logo]  Since 2007                  (🏳)   │
│            RÉFÉRENCE DE VOTRE COFFRET                     │
│  Renseignez la référence de votre coffret pour consulter  │
│  les analyses de votre millésime.                         │
│        ┌───────────────────────────────┐                  │
│        │ 001-049/312                   │                  │
│        └───────────────────────────────┘                  │
│             [ Consulter les analyses ]                    │
│   Où trouver la référence ?  ·  Assistance                │
└───────────────────────────────────────────────────────────┘

┌───────────────── ESPACE COLLABORATEURS ───────────────────┐
│                [logo]  Since 2007                  (🏳)   │
│   Bienvenue dans votre espace professionnel Maya l'abdel® │
│   Identifiant ou adresse e-mail  [__________________]     │
│   Mot de passe                   [______________] 👁       │
│                  [ Se connecter ]                         │
│           ──────────── ou ────────────                    │
│           [ Se connecter avec une passkey ]               │
│   Mot de passe oublié ?  ·  Récupération du compte        │
└───────────────────────────────────────────────────────────┘

┌───────────────── VOTRE ESPACE CLIENT ─────────────────────┐
│                [logo]  Since 2007                  (🏳)   │
│  Un espace personnel consacré à vos collections,          │
│  vos réservations et vos millésimes.                      │
│   Votre code client personnel   [ MC-____-____ ]          │
│               [ Accéder à mon espace ]                    │
│           [ Se connecter avec une passkey ]               │
│   Code client oublié ?  ·  Assistance                     │
└───────────────────────────────────────────────────────────┘
   étape 2 : « Un code vous a été envoyé à j•••@•••.com »
             [ ____-____-____-____ ]  [ Valider ]  Renvoyer (60 s)
```

## 9. Placement dans la navigation (proposition D25, rien n'est modifié avant validation)

| Support | Proposition |
|---|---|
| **Ordinateur** | Aucune rubrique ajoutée au menu. Une petite icône de profil dorée et fine, à gauche du rond-drapeau, ouvre un mini-panneau à deux lignes : *Espace client* et *Espace collaborateurs*. Le header n'est pas surchargé |
| **Tablette** | Même icône. Le panneau s'ouvre sous l'icône, dans l'écran |
| **Téléphone** | Même icône dans la barre du haut, à côté du rond-drapeau |
| **Menu mobile** | En bas du menu, sous un filet doré : *Analyses Eurofins* · *Espace client* · *Espace collaborateurs*, en petites capitales |
| **Pied de page** | Une ligne discrète : *Analyses Eurofins · Espace client · Espace collaborateurs*, sur le modèle des liens « Mentions légales · CGV » |
| **ACCÈS PRIVÉ** | Reste un lien direct vers la correspondance privée |
| **Eurofins** | Garde ses liens actuels (page *Excellence & pureté*, e-mails) et gagne le pied de page |

Une variante plus sobre n'utilise que le pied de page et le menu mobile, sans icône dans le header : l'accès client est alors moins visible.

## 10. Correspondances (e-mails)

| E-mail | Destination |
|---|---|
| Coffret et analyses | `/acces-analyses-eurofins` (inchangé) |
| Invitation d'un collaborateur | `/acces-collaborateur` + jeton d'invitation à usage unique (jamais un mot de passe) |
| Invitation d'un client | `/acces-espace-client` |
| Commande ou réservation | `/espace-client/commandes/<référence>` après connexion |

Les drapeaux des correspondances continuent de mener à la version web traduite. Aucun code temporaire n'apparaît dans une URL ou une page publique.

## 11. Dépendances avec SEC-01

V6.6 s'insère **au début de SEC-01**, puisque les trois accès partagent le même moteur.

1. **SEC-01a** : stockage (SQLite ou fichiers verrouillés, D2), tables `users`, `roles`, `relations`, `sessions`, `challenges`, `security_events`. Une seule base de comptes.
2. **SEC-01b** : moteur `/api/auth/*` (challenges, codes temporaires, limitation, révocation), réutilisant `otpEmail.mjs` et `clientSession.mjs`.
3. **Lot C** : les trois pages, en 6 langues, avec le rond-drapeau.
4. **SEC-03** : TOTP collaborateurs et Abdel, puis WebAuthn et passkeys (`@simplewebauthn`, D12 validée).
5. **Lots E et F** : tableaux de bord, réservations et commandes (une seule commande partagée, auteur réel tracé), lien avec le Suivi de production.

## 12. Risques

| Risque | Mesure |
|---|---|
| Référence gravée prévisible qui ouvre des analyses | D22 ; en attendant, ne publier aucun nouveau droit « référence seule » |
| Envois e-mail non confirmés (D17) | Aucun parcours obligatoire par e-mail avant le test réel de réception |
| SMS inexistant | Le canal téléphone reste désactivé, jamais simulé |
| Confusion entre code client (B), code coffret `MLC-` (H) et référence gravée (D) | Préfixes distincts, libellés distincts, tests |
| Ouverture prématurée à des utilisateurs réels | Pages non liées dans le menu et refusées en production tant que la sécurité n'est pas validée |
| Maintenance | Choisir pour chaque nouvelle page si elle reste ouverte (D3) ; règle de parité appliquée |
| Charge réelle de o2switch (Passenger, plusieurs processus) | Stockage partagé verrouillé ou SQLite (D2) |

## 13. Tests

Les tests 01 à 30 de V6.6 seront exécutés lot par lot, sur des données fictives isolées.
- **Tests unitaires** : codes, expiration, rejeu, tentatives, isolation des portefeuilles, une seule commande.
- **Tests d'API** : refus de tout rôle envoyé par le navigateur.
- **Tests navigateur** : 6 langues, arabe de droite à gauche, mobile et ordinateur, session conservée entre les langues, maintenance.
- **Tests manuels sur appareil réel avec Dimitri** : WebAuthn et passkeys.

Le lot A est déjà testé : le test du menu a été réécrit, et la suite complète ainsi que le build passent.

## 14. Décisions nouvelles

- **D22 — Vérification du droit Eurofins**, en plus de la référence gravée :
  - (a) **recommandé** : code temporaire envoyé à l'e-mail enregistré pour ce coffret ;
  - (b) code secret `MLC-…` remis avec le coffret, à saisir après la référence.

  En attendant : les codes secrets `MLC-…` continuent de fonctionner. Une référence gravée seule ouvre encore la fiche quand Abdel a donné l'accès ; je recommande de ne plus donner de nouvel accès de ce type avant D22.
- **D23 — Connexion client** :
  - **recommandé** : code client + code e-mail, puis passkey proposée (sans mot de passe) ;
  - ou mot de passe + code e-mail (V6.5).
- **D24 — Format du code client personnel** : `MC-XXXX-XXXX` (32 signes), recommandé, ou autre.
- **D25 — Placement dans la navigation** (§9) : icône de profil + menu mobile + pied de page, recommandé, ou pied de page et menu mobile seuls.
- **D3 et D2** restent ouvertes : collaboration pendant la maintenance ; SQLite ou fichiers verrouillés.

---

## English summary

- **Audit.**
  - `/acces-analyses-eurofins` accepts three kinds of code (Gestion client code, engraved product reference whose access was granted, legacy sheet code). It opens a `maya-client` session and redirects to `/client/informations-gestion`, which is the **box and vintage sheet**, not a commercial client area.
  - Collaborator and commercial client accounts do not exist yet.
- **The wrong integration.**
  - Commit b5e56b9 added a "Client area" entry under PRIVATE ACCESS that led to that box sheet.
  - It has been removed locally and tested: PRIVATE ACCESS is again a direct link to private correspondence.
- **New routes**, none of which exist yet: `/[locale]/acces-collaborateur`, `/[locale]/collaboration/*`, `/[locale]/acces-espace-client`, `/[locale]/espace-client/*`. One shared identity and security engine (SEC-01), no separate account stores.
- **Authentication by role.**
  - Owner and collaborators: passkey, or password + TOTP.
  - Clients: personal client code + 16-character e-mail code, then an offered passkey. This is honestly presented as identity verification, not strong MFA.
  - Box holders: engraved reference plus an access check (D22). The engraved reference is predictable and must not act as a secret.
- **Identifiers A–I** are kept separate in format, lifetime and revocation.
- **New decisions:**
  - D22: Eurofins access check;
  - D23: client sign-in;
  - D24: client code format;
  - D25: navigation placement.

  D2 and D3 remain open.
