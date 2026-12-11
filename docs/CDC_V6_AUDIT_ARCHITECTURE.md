# MAYALABDEL — Cahier des charges global V6 : audit et architecture cible

Date : 11/12/2026. Branche : `gestion-recoltes-codes-2026-12-04`.
Statut : **proposition à valider** (section 59 du cahier des charges). Aucun code V6 n'a été écrit, aucune migration n'a été faite.
English summary at the end of the document.

---

## 1. État Git réel

| Élément | Constat |
|---|---|
| Branche | `gestion-recoltes-codes-2026-12-04`, synchronisée avec `origin` |
| Dernier commit | `1336bb3` (intitulé de l'onglet 2) |
| Écart avec `main` | 18 commits d'avance, aucune fusion |
| Modifications locales non commitées (préservées, jamais commitées) | `data/products.json` (+106 lignes : contient le produit fictif **MLT-0999**, à ne pas publier), `src/app/[locale]/client/informations-gestion/page.js` (libellé `privateAccess` en 5 langues, travail en cours non validé), `commit_msg.txt` (ancien message de la V5.3) |
| Nouveaux fichiers non suivis | `public/images/heritage-images/ruches-troncs-rucher.jpeg` (3,2 Mo), `public/images/videos/video-ruches-troncs-rucher.mp4` (91,5 Mo) — fournis par Dimitri le 11/12 à 19:51 |

## 2. État de la production (o2switch)

- **En ligne : V5.4.38**, BUILD_ID `U-TQx6UCrgjs_MBTXcLea` (11/12/2026, 18:39), code = commit `608b53a`.
- **Préparé et non installé : V5.4.39** (paquet vérifié dans `~/deployments/V5439`, sauvegarde faite) : lien « Espace client » dans le menu, paragraphe Héritage en 6 lignes, intitulé de l'onglet 2. L'installation attend l'autorisation (la dernière commande a été bloquée) — ce déploiement n'est pas interrompu, il est en attente.
- Données de gestion en production : **vides** (0 récolte, 0 fiche, 0 code client) depuis la remise à zéro.
- SMS : `SMS_PROVIDER` désactivé ; double vérification client e-mail + SMS non active en production.

**Différences local / GitHub / o2switch** : local = GitHub (`1336bb3`) ; o2switch = `608b53a` (3 commits de retard : `b5e56b9`, `5d2c367`, `1336bb3`).

## 3. Fonctionnalités existantes (réutilisables)

| Domaine | Existant | Fichiers |
|---|---|---|
| Admin | Connexion, mot de passe oublié, maintenance centralisée et exceptions, surveillance, messages de correspondance | `src/app/admin/*`, `src/lib/admin-session.mjs`, `src/proxy.js` |
| Session admin | **Session exclusive unique** (une connexion révoque la précédente), cookie `maya-admin` signé HMAC, 30 min d'inactivité | `admin-session.mjs`, `data/admin-session.json` |
| Gestion | Tableau de bord, 1. GPSGM (carte unique, captage automatique, recherche limitée à La Réunion), 2. récoltes, fiches et codes, 3. variétés, 4. Eurofins (import, extraction, validation) | `src/app/admin/gestion/*`, `src/lib/gestion/*` |
| Stockage | Fichiers JSON par jeu de données (`real`, `demo`), écriture atomique (fichier temporaire + renommage), **file d'attente en mémoire par processus**, sauvegarde quotidienne (30 jours) | `src/lib/gestion/store.mjs` |
| Références gravées | Format `001-049/312`, séries, instances, codes MLC historiques | `referenceFormat.mjs`, `clientCodes.mjs`, `service.mjs` |
| Espace client | Saisie du code, session client signée commune aux langues, validité 6 mois à la première utilisation, fiches, carte, PDF, éditeur de blocs et images (Admin → Espace client) | `src/app/[locale]/client/informations-gestion/*`, `ClientSpaceAdmin.jsx` |
| Double vérification | Parcours e-mail + SMS codé et testé, inactif en production | `otp.mjs`, `otpEmail.mjs`, `src/lib/sms/` |
| E-mails | Gabarit « luxe » (fond noir, or), envoi multi-destinataires, journal `sent-emails.log` | `src/lib/email/luxury.js`, `api/admin/gestion/mail` |
| Langues | 6 langues, contexte `LanguageContext`, **sélecteur à drapeaux ronds** (`LanguageSwitcher.jsx`, 181 lignes), RTL arabe | `src/components/layout/LanguageSwitcher.jsx`, `src/data/translations.js` |
| Eurofins public | Page `acces-analyses-eurofins` (code, document, assistance « ? » vers Correspondance privée) | `src/app/[locale]/acces-analyses-eurofins/*` |
| Fiches produits (CMS) | Produits, PDF, codes d'accès — écran `ProduitsGestion.tsx` **non monté** depuis la V4 | `src/cms`, `data/products.json` |

## 4. Exigences V6 : inventaire (détail dans `REGISTRE_V6.md`)

60 sections, regroupées en 15 lots (section 53). Répartition de l'état réel :
- **Existant à préserver** : GPSGM, références gravées, Eurofins, validité 6 mois, sélecteur de drapeaux, maintenance, éditeur de l'espace client, police, Since 2007.
- **Partiel** : récoltes (heures et durée, quantités par lot), variétés (statut biogéographique, validation), espace client (photo en tête, vidéo, sommaire « Vos miels »), e-mails (texte premium, version web), envoi individualisé.
- **À créer** : multi-utilisateurs et rôles, Suivi de production, stocks et mouvements, collections, coffrets composés, collaboration, clients prestigieux et en attente, réservations, commandes, distribution, rayonnement international, analyses organoleptiques, dégustation et conservation, correspondance web traduite.

## 5. Composants réutilisables

`LanguageSwitcher` (tel quel, sans copie), `LanguageContext`, `Field` / `pcms-*` (formulaires blancs à texte noir), `ModeBar` / `ModeFieldset` (Modifier, Enregistrer, Annuler), `Deletion` (suppression contrôlée, « je supprime tout »), `useSelection`, `MailModal` et `luxury.js`, `withStore`, `audit()`, `rateLimit.js`, `clientSession.mjs` (jeton signé), `fileCheck.mjs` (contrôle des imports), carte `GpsgmMap`.

## 6. Fonctionnalités manquantes (principales)

1. Comptes multiples (propriétaire, collaborateurs) et sessions simultanées.
2. Permissions par ressource côté serveur.
3. Espace Suivi de production et ses 12 rubriques.
4. Stock en trois unités (kg, pots, coffrets), compositions de coffrets, registre des mouvements.
5. Clients, réservations, commandes, distributions, pays ISO 3166-1.
6. Rayonnement international (tableau, graphiques, carte du monde agrégée).
7. Espace collaboration multilingue.
8. Analyses organoleptiques, dégustation, conservation.
9. Correspondance web traduite et sécurisée.
10. Photo des ruches-troncs en tête et vidéo dans la fiche client.

## 7. Architecture cible

```
SITE PUBLIC (6 langues)          /, /[locale]/…, /acces-analyses-eurofins, /correspondance-privee
ESPACES CLIENTS (6 langues)      /client/informations-gestion (+ sommaire « Vos miels »)
CORRESPONDANCES WEB (6 langues)  /correspondance/[id opaque]           ← nouveau
ADMIN (français)                 /admin  → Gestion | Suivi de production | Espace client | Historique | Paramètres | Collaborateurs
GESTION (français)               /admin/gestion (inchangé : science et description)
SUIVI DE PRODUCTION (français)   /admin/suivi-production/*              ← nouveau
COLLABORATION (6 langues)        /collaboration/login, /collaboration/*  ← nouveau
          │
          └── une seule couche métier : src/lib/gestion (service, store) + nouveaux modules
              src/lib/commerce (stocks, clients, réservations, commandes, distribution)
              src/lib/auth (utilisateurs, rôles, sessions)
```

Une seule base de données métier, un seul jeu de récoltes, de variétés et de séries. Les nouveaux espaces lisent les mêmes données ; aucune ressaisie.

## 8. Navigation Admin proposée

Tableau de bord Admin (inchangé) + une tuile **SUIVI DE PRODUCTION** au même niveau que **GESTION**, puis Espace client, Historique, Paramètres, **Collaborateurs** (nouveau), Surveillance, Maintenance. Tout en français, sans sélecteur de langue.

## 9. Tableau de bord Suivi de production

- **Ligne 1 — production** : kg récoltés, récoltes, variétés, ruches productives, pots conditionnés, coffrets produits.
- **Ligne 2 — coffrets** : disponibles, réservés, vendus, distribués, vendus restant à distribuer. La réconciliation est affichée : produits = disponibles + réservés + vendus non distribués + distribués (+ indisponibles, perdus).
- **Ligne 3 — commerce** : clients, clients en attente, collaborateurs actifs, pays représentés, commandes par pays (5 premiers).
- **Filtres** : année, millésime, récolte, variété, lot, collection, collaborateur, client, pays, ville, statut, période.
- **Navigation** : les 12 rubriques de la section 05. Tout est calculé depuis les données ; aucun chiffre n'est saisi en double.

## 10. Tableau de bord collaborateur

Ses chiffres seulement : clients, en attente, réservations, commandes, coffrets réservés, vendus, distribués et restant à distribuer, pays de ses clients, collections demandées, disponibilités autorisées. Il comprend aussi une carte de son portefeuille, agrégée par pays et ville. Il est affiché dans les 6 langues avec le même `LanguageSwitcher`.

## 11. Suivi international

- **Référentiel** : codes ISO 3166-1 alpha-2, noms traduits avec `Intl.DisplayNames` (natif dans le navigateur et dans Node, aucune liste à maintenir).
- **Pays du client** : pays de résidence sur la fiche, pays de livraison sur la commande ; jamais de nationalité déduite.
- **Tableau de synthèse** : par pays, comme en section 17.A.
- **Graphiques** : barres horizontales triées, plus une évolution mensuelle.
- **Carte du monde** : choroplèthe des pays (SVG embarqué, sans service tiers), avec un tableau accessible équivalent. Aucune adresse privée n'y figure : seulement des agrégats par pays et par ville.

## 12. Modèle de données proposé

Les entités existantes sont conservées : `harvests`, `varieties`, `lines`, `series`, `instances` (coffret avec référence gravée), `harvestSites`, `documents`, `fiches`, `clientCodes`, `audit`.

Les nouvelles entités sont, dans le même magasin ou dans un magasin « commerce » voisin :

| Entité | Champs clés |
|---|---|
| `users` | id, rôle (`owner` / `collaborator`), nom, prénom, e-mail, téléphone, pays, ville, langue, statut, permissions[], hachage du mot de passe, dates |
| `sessions` | id, userId, créée, dernière activité, révoquée |
| `lots` | id, harvestId, varietyId, kg, pots, documents[] |
| `boxCompositions` | id, libellé, pots par coffret, variétés |
| `collections` | id, libellé (6 langues), varietyIds, lotIds, compositionId, médias, publication |
| `clients` | id, ownerUserId (collaborateur), nom, prénom, pays et ville de résidence, e-mail, téléphone E.164, langue, statut de relation, notes confidentielles |
| `reservations` | id, clientId, userId, statut, lignes [{collectionId / varietyId, lotId, qty}], dates, historique |
| `orders` | id, numéro, clientId, userId, reservationId, statuts commercial, paiement et logistique, lignes, instanceIds attribués, livraison {pays, ville, adresse} |
| `distributions` | id, orderId, instanceIds, pays et ville, date, statut, remarques |
| `stockMovements` | id, date, userId, type, quantité, unité, motif, réf. métier, état avant et après |
| `correspondences` | id opaque, clientId, instanceIds, langue, modèle, envoyée le, statut de transmission |
| `organolepticReports`, `tastingNotes` | par variété et lot, brouillon, validation, publication, versions |

## 13. Gestion transactionnelle des stocks

- **État actuel** : `withStore` sérialise les écritures **dans un seul processus Node**, et l'écriture est atomique. Sur o2switch, Passenger peut lancer **plusieurs processus** : la file en mémoire ne protège plus contre deux écritures simultanées venant de deux processus. C'est le risque principal pour les réservations concurrentes.
- **Proposition retenue** : passer le magasin métier à **SQLite** (`better-sqlite3`, un seul fichier, compatible o2switch, transactions ACID et verrous entre processus). Chaque réservation, commande ou distribution devient une transaction unique. Elle contrôle le stock disponible (contrainte « jamais négatif »), insère les mouvements, puis valide ou annule le tout.
- **Plan B sans nouvelle dépendance** : verrou de fichier inter-processus (`open` en mode exclusif sur un `.lock`, avec délai d'expiration) autour de `withStore`, plus un numéro de version du magasin vérifié avant l'écriture. Il est plus simple, mais moins robuste.
- **Règle de calcul unique** : le stock n'est pas un compteur modifiable. Il est **dérivé** des coffrets (instances) et de leur état : disponible, réservé, vendu, distribué, indisponible, perdu, retourné. Le double décompte devient impossible : un coffret n'a qu'un état à la fois.
- **Migration** : script réversible JSON → SQLite, testé sur une copie, avec export JSON conservé. Elle ne sera **pas exécutée en production sans validation**.

## 14. Matrice des rôles et autorisations

| Action | Propriétaire | Collaborateur (défaut) | Client |
|---|---|---|---|
| Récoltes, variétés, analyses : consulter | ✔ | ✔ (sans GPS exact) | ses fiches seulement |
| Récoltes, variétés : modifier | ✔ | ✘ (droit accordable) | ✘ |
| Stock : consulter | ✔ | disponibilités | ✘ |
| Stock : corriger | ✔ | ✘ | ✘ |
| Clients : créer, modifier | ✔ tous | ✔ son portefeuille | ✘ |
| Clients d'un autre collaborateur | ✔ | ✘ (accordable) | ✘ |
| Réservation : créer | ✔ | ✔ | ✘ |
| Réservation : confirmer | ✔ | accordable | ✘ |
| Commande : créer, confirmer | ✔ | créer ✔, confirmer accordable | ✘ |
| Attribuer un coffret, envoyer la référence | ✔ | accordable | ✘ |
| Distribution | ✔ | ✔ ses commandes | ✘ |
| GPS exact | ✔ | accordable | ✘ (sauf publication validée) |
| Maintenance, sécurité, administrateurs, « tout supprimer », références gravées | ✔ | ✘ jamais | ✘ |

Chaque route d'API vérifie le rôle, la permission **et** l'appartenance de la ressource ; masquer un bouton ne suffit jamais.

## 15. Routes et API proposées

- **Pages** :
  - `/admin/suivi-production` (tableau de bord), puis `/admin/suivi-production/{stocks,collections,collaborateurs,clients,en-attente,reservations,commandes,distribution,international,historique}` ;
  - `/admin/collaborateurs` ;
  - `/collaboration/login`, `/collaboration`, `/collaboration/{clients,en-attente,reservations,commandes,distributions,miels,collections,analyses,historique,compte}` ;
  - `/correspondance/[id]`.
- **API** : `POST /api/auth/{login,logout}` (propriétaire et collaborateurs), `GET/POST /api/commerce/{clients,reservations,orders,distributions,stock,collections}`, `GET /api/commerce/stats`, `POST /api/admin/users`, `GET /api/correspondance/[id]`.
- **Maintenance** : `/collaboration` bloqué par défaut pendant la maintenance. Cela reste un paramètre à décider par le propriétaire, ajouté aux exceptions existantes.

## 16. Ancienne architecture WordPress des correspondances traduites

Elle a été retrouvée dans la sauvegarde de la base (`maya-abdel/dossier-migration-o2switch_old/extracted_db/database.sql`, table `wp_snippets`) et extraite pour analyse dans `archives-local/wp-mails-historiques/` (non versionné) :

| Extrait (shortcode) | Page WordPress |
|---|---|
| `maya_mail_org_traduit` | `/mails-codes-org/` |
| `maya_mail_eurofins` | `/mail-eurofins/` |
| `maya_mail_acces_eurofins` | `/mail-acces-eurofins/` |
| `maya_mail_prospect_eurofins` | `/mail-prospect-eurofins/` |
| `maya_mail_cours` | `/mail-expertise/` |

**Fonctionnement historique** :
1. L'e-mail contenait des drapeaux (images PNG `maya-labdel-lang-xx.png`) liés à `/mails-codes-org/?lang=XX&code=ORG-XXX`.
2. La page WordPress relisait le code dans l'URL et affichait l'e-mail traduit.

**À reprendre** : le principe (page web intégrée, traduite par le site, drapeau par langue).

**À ne pas reprendre** : le code dans l'URL, interdit par la section 43.

**Proposition sécurisée** :
- le lien porte un **identifiant opaque aléatoire** (128 bits) de la correspondance, sans référence ni e-mail ;
- la page affiche le modèle traduit avec la référence **masquée** (`0••-•••/312`) tant que le client n'est pas authentifié ;
- le bouton « Découvrir mon millésime » mène au parcours d'accès existant ;
- en-têtes `noindex`, `Cache-Control: no-store`, `Referrer-Policy: no-referrer` ;
- aucune activation des 6 mois par un simple affichage (protégé contre les scanners de liens).

## 17. Sélecteur de langues existant

`src/components/layout/LanguageSwitcher.jsx` :
- un drapeau rond actif ;
- un déploiement à l'ouverture ;
- une fermeture automatique après 10 s ;
- l'état vient de `LanguageContext`.

Il sera **réutilisé tel quel** dans la collaboration, les espaces clients et `/correspondance/[id]`, sans copie. Le comportement PC horizontal / mobile vertical sera vérifié par des tests navigateur. Dans les e-mails, aucun JavaScript n'est possible : repli prévu avec un drapeau actif cliquable, plus une ligne de liens par langue vers la page web, la seule forme compatible avec Outlook et Gmail.

## 18. Plan de migration

1. Ajout des nouvelles collections au magasin. Les entités existantes ne changent pas : la migration est additive et réversible.
2. Après validation, si SQLite est choisi : import des JSON dans SQLite sur une copie, comparaison des comptes, export inverse, puis bascule.
3. Comptes : le mot de passe admin actuel devient l'utilisateur `owner`, avec le même hachage, sans verrouillage. Les collaborateurs sont créés par invitation.
4. Aucune donnée réelle n'est migrée en production sans validation écrite.

## 19. Plan par lots (ordre des dépendances)

| Lot | Contenu | Dépend de |
|---|---|---|
| 0 | Audit, registre, architecture (**ce document**) | — |
| 1 | Utilisateurs, rôles, sessions simultanées, permissions serveur | 0 + décision stockage |
| 2 | Suivi de production : entrée Admin, tableau de bord en lecture (données de Gestion) | 0 |
| 3 | Stock dérivé des coffrets, compositions, mouvements, collections | 1, 2 |
| 4 | Collaboration : interface, tableau de bord, consultation métier (6 langues) | 1 |
| 5 | Clients, en attente, pays ISO, réattribution | 1, 4 |
| 6 | Réservations transactionnelles | 3, 5 |
| 7 | Commandes, attribution des coffrets, distributions | 6 |
| 8 | Rayonnement international | 5–7 |
| 9 | Traçabilité : heures de récolte, lots, rareté, organoleptique, dégustation | 0 |
| 10 | Espace client : photo des ruches-troncs en tête, vidéo, « Vos miels », carte unique | 9 |
| 11 | Internationalisation (intégrée dès les lots 4, 5 et 10) | — |
| 12 | Correspondances : texte premium, page Eurofins, `/correspondance/[id]`, envoi individualisé | 10 |
| 13 | Audit global (responsive, sécurité, accessibilité) | tous |
| 14 | Documentation et déploiement | tous |

**Démarrage immédiat sans migration** (indépendant et sans risque) : lot 2 en lecture seule, lot 9 (champs de récolte et d'organoleptique), lot 10 (photo et vidéo), lot 12 partie « page Eurofins » (textes de la section 35).

## 20. Plan de tests

Les sections 54.A à 54.R sont reprises intégralement dans `REGISTRE_V6.md`, colonne « Tests ». Points obligatoires :
- tests unitaires du service, dont la concurrence : deux réservations simultanées du dernier coffret, une seule réussit, y compris entre deux processus ;
- tests navigateur sur un **build de production** isolé (exemple `archives-local/exemple-gestion`) ;
- 11 largeurs d'écran, 6 langues, RTL ;
- rendu des e-mails (Outlook, Gmail, Apple Mail) par envoi vers des boîtes de test fournies par Dimitri.

## 21. Risques et blocages

| Risque | Mesure |
|---|---|
| Concurrence entre processus Passenger (JSON) | Décision SQLite ou verrou de fichier (§13) |
| Session admin exclusive : un collaborateur déconnecterait Abdel si on la réutilisait | Sessions par utilisateur (lot 1), admin inchangé jusqu'à la bascule |
| SMS inactif → double vérification impossible en production | Reste désactivée ; aucune fausse activation |
| Références gravées prévisibles | Ne jamais suffire seules ; accès lié au destinataire (e-mail + SMS lorsque prêts) |
| Vidéo 4K 91,5 Mo, 23 s, 50 i/s | Original conservé hors Git ; version web 1080×1920 H.264 (~8–12 Mo) à produire sans retouche artistique ; aucune métadonnée GPS trouvée |
| Photo fournie en **JPEG** (le cahier des charges cite `.webp`) | Utiliser le JPEG fourni (2160×3822, sans GPS dans l'EXIF) et générer une copie web optimisée ; à confirmer par Dimitri |
| Médias volumineux et Git | Ne pas les committer ; transfert serveur séparé (comme les autres vidéos ignorées) |
| Docroot o2switch qui masque `public/` | Vérifier `~/mayalabdel-public` pour chaque nouveau média |
| Données manquantes (section 58) | Champs prévus, aucune valeur inventée |
| Dénomination « thym rouge » / « Tan Rouge » | En attente de confirmation d'Abdel |

## 22. Jauges d'avancement réelles (V6)

| Lot | Avancement | État vérifié |
|---|---|---|
| 0 Audit et architecture | █████████░ | document livré, validation attendue |
| 1 Auth multi-utilisateurs | ░░░░░░░░░░ | à faire (admin unique existant) |
| 2 Suivi de production | ░░░░░░░░░░ | à faire |
| 3 Stocks et collections | ░░░░░░░░░░ | à faire (séries et instances existantes) |
| 4 Collaboration | ░░░░░░░░░░ | à faire |
| 5 Clients internationaux | ░░░░░░░░░░ | à faire |
| 6 Réservations | ░░░░░░░░░░ | à faire |
| 7 Commandes et distribution | ░░░░░░░░░░ | à faire |
| 8 Rayonnement international | ░░░░░░░░░░ | à faire |
| 9 Traçabilité et analyses | ████░░░░░░ | Eurofins, GPSGM, références existants ; organoleptique, dégustation, heures à faire |
| 10 Espaces clients | █████░░░░░ | espace, éditeur, carte, 6 mois existants ; photo, vidéo, sommaire à faire |
| 11 Internationalisation | ██████░░░░ | site et client en 6 langues ; collaboration à faire |
| 12 Correspondances | ███░░░░░░░ | gabarit luxe et envoi existants ; version web et texte premium à faire |
| 13 Audit global | ██░░░░░░░░ | tests existants (117) ; audit V6 à faire |
| 14 Documentation et déploiement | ██████░░░░ | procédure éprouvée (V5.4.35 à .38) |

**Global V6 ≈ 18 %**. Il repose sur l'existant réutilisable ; aucune fonctionnalité V6 nouvelle n'est encore développée.

## 23. Décisions attendues (avant le lot 1)

1. Valider l'architecture (§7) et les routes (§15).
2. **Stockage** : SQLite (recommandé) ou verrou de fichier sur les JSON.
3. Accès des collaborateurs pendant la maintenance : bloqué (proposé) ou autorisé.
4. Photo : utiliser le JPEG fourni à la place du `.webp` annoncé.
5. Autoriser la production d'une copie web de la vidéo (l'original reste intact).
6. Ordre de démarrage : proposé, lots 2 (lecture) + 9 + 10 + page Eurofins, puis lot 1.
7. Installation de la V5.4.39 déjà préparée (menu, Héritage, onglet 2).

---

# PARTIE V6.1 — Collaborateurs, prévisions de production, stocks, envois

Le complément V6.1 du 11/12/2026 **s'ajoute** à la V6 ; il ne la remplace pas. Lorsque les deux documents diffèrent, la V6.1 l'emporte. Les sections suivantes répondent à sa section 25.

## V6.1-1. Prise en compte

Le complément V6.1 est intégré à ce document et au registre (`REGISTRE_V6.md`, références `V61-xx`). Il déplace le centre de gravité du projet. La V6 était orientée vers le stock et les ventes ; la V6.1 ajoute la **demande future** : les collaborateurs recueillent les besoins, Abdel planifie sa production à partir de ces besoins, puis il attribue, prépare et envoie.

## V6.1-2. Différences avec la V6

| Sujet | V6 | V6.1 |
|---|---|---|
| États commerciaux | Réservation → commande → distribution | **Intérêt → pré-réservation → réservation confirmée → commande → préparation → envoi → distribution** (une seule demande qui change d'état) |
| Production future | Non traitée | **Prévisions de production** : demandes sur des récoltes qui n'existent pas encore, sans stock fictif |
| Calcul des besoins | — | Besoin non couvert = max(0, demande non couverte − stock libre), **par variété**, sans compensation entre variétés |
| Planification | — | Objectif, production prévisionnelle, production réelle, écart (modifiables par Abdel) |
| Conditionnement | Compositions de coffrets | Plus des **contenances de pots variables** et un calcul des pots et coffrets à préparer |
| Attribution | Implicite à la commande | **Écran dédié** : attribution totale ou partielle, décision humaine, aucune règle de priorité inventée |
| Préparation et envoi | Distribution seule | Rubriques **Préparation des coffrets** et **Envois et distribution** (envoyé ≠ reçu), numéro de suivi |
| International | Ventes et distributions | Plus les demandes, pré-réservations, coffrets préparés et envoyés ; **pays de résidence et pays de destination séparés** ; indicateur de carte au choix |
| Suivi de production | 12 rubriques | **15 rubriques** (§V6.1-3) |
| Plan | Lots 0 à 14 | Lots A à H ajoutés et ordonnés (§V6.1-18) ; les lots GPSGM, traçabilité, espaces clients et correspondances sont conservés |

## V6.1-3. Architecture actualisée de SUIVI DE PRODUCTION (`/admin/suivi-production`, en français)

```
01 Tableau de bord général          /admin/suivi-production
02 Collaborateurs                    …/collaborateurs
03 Clients des collaborateurs        …/clients
04 Clients prestigieux en attente    …/en-attente
05 Demandes et pré-réservations      …/demandes
06 Prévisions de production          …/previsions
07 Suivi de la production réelle     …/production          (lecture des récoltes de GESTION)
08 Gestion des stocks                …/stocks
09 Collections et disponibilités     …/collections
10 Réservations confirmées           …/reservations
11 Commandes                         …/commandes
12 Préparation des coffrets          …/preparation
13 Envois et distribution            …/envois
14 Rayonnement international         …/international
15 Statistiques et historique        …/historique
```

- **Navigation** : barre latérale repliable sur PC, menu déroulant sur mobile.
- **Style** : composants et styles de GESTION (`gm-root`, `pcms-*`), même police.

## V6.1-4. Parcours d'un collaborateur (6 langues)

1. Il se connecte sur `/collaboration/login` (session individuelle, langue préférée appliquée).
2. **Mon tableau de bord** : ses clients, ses demandes, leurs états, les disponibilités autorisées.
3. **Mes clients** : il crée ou modifie un client (pays de résidence ISO, ville, e-mail, téléphone international, langue).
4. **Nouvelle demande** : client, plusieurs lignes (variété ou collection, millésime ou récolte « si connu », pots, coffrets, composition souhaitée), dates souhaitées, pays de destination, observations. Type : intérêt ou pré-réservation.
5. Il modifie ou annule une demande selon ses droits.
6. Il suit l'état de chaque demande : réservée (par Abdel), commandée, en préparation, prête, envoyée, distribuée. Il voit le numéro de suivi s'il existe.
7. Il consulte aussi les informations sur les miels, récoltes, terroirs, analyses autorisées et collections.

## V6.1-5. Parcours d'Abdel (français)

1. **Tableau de bord** : les 18 questions de la section 17, chacune sous forme d'indicateur cliquable vers sa liste.
2. **Demandes** : toutes les demandes, filtrées par collaborateur, pays, variété, collection ou période.
3. **Prévisions** : besoins par variété, collection, pays et collaborateur, comparés au stock libre.
4. **Planification** : il saisit ou ajuste les objectifs et la production prévisionnelle.
5. **Production réelle** : lue automatiquement dans GESTION (récoltes, kg, bocaux, coffrets) et comparée aux objectifs.
6. **Conditionnement** : à partir des kg réels et des compositions définies, il calcule les pots et coffrets à préparer.
7. **Attribution** : il choisit les demandes à servir. L'attribution peut être partielle ; le système affiche les quantités disponibles, attribuées et restantes.
8. **Commandes**, puis **préparation des coffrets** (références gravées réelles), puis **envois et distribution**.
9. **Rayonnement international** et **statistiques**.

## V6.1-6. Cycle complet d'une demande

```
INTÉRÊT ──► PRÉ-RÉSERVATION ──► RÉSERVATION CONFIRMÉE ──► COMMANDE CONFIRMÉE ──► PRÉPARATION ──► ENVOI ──► DISTRIBUTION
 (aucun      (prévisionnel,       (coffrets réels           (pas forcément           (coffrets     (envoyé ≠   (reçu, partiel
  stock)      aucun stock)          immobilisés, atomique)    payée)                   et réf.)      reçu)        possible)
      └──────────────── ANNULÉE (à toute étape avant l'envoi, avec libération du stock) ─────────────────┘
```

- **Une seule entité suit toute la vie de la demande** : la `demande` et ses lignes. Son état évolue, et l'historique de chaque transition est conservé. Il ne peut donc pas y avoir de double comptage.
- **Raccourci pour le stock existant** : une commande peut être créée directement sur des coffrets disponibles, sans passer par l'intérêt ni la pré-réservation (section 18).

## V6.1-7. Modèle de données actualisé (complète le §12)

| Entité | Rôle | Champs clés |
|---|---|---|
| `requests` (demandes) | Une demande client, de l'intérêt jusqu'à la distribution | id, clientId, userId (collaborateur), **kind** (`interet` \| `prereservation` \| `ferme`), **status** (`ouverte`, `reservee`, `commandee`, `en_preparation`, `prete`, `envoyee`, `distribuee`, `annulee`), pays de destination, dates souhaitées (disponibilité, réception), observations, historique[] |
| `requestLines` | Une ligne de besoin | requestId, varietyKey **ou** collectionId, millésime (facultatif), harvestId (facultatif, **jamais obligatoire**), pots demandés, coffrets demandés, compositionId souhaitée |
| `allocations` | Attribution de coffrets réels à une ligne | id, requestLineId, instanceIds[] (coffrets réels), quantité, userId, date |
| `productionTargets` | Planification | année, période, millésime, variété, rucher, collection, **objectif**, **prévisionnel**, notes |
| `potFormats` | Contenances | id, contenance (g), libellé |
| `boxCompositions` | Composition de coffret | id, libellé, lignes [{potFormatId, nombre}] |
| `packagingRuns` | Conditionnement | harvestId, varietyKey, kg utilisés, pots par format, coffrets constitués |
| `shipments` | Envois | id, orderId ou requestId, instanceIds[], destinataire (client ou collaborateur), pays et ville de destination, adresse (si nécessaire), mode de remise, n° de suivi, date prévue et réelle, statut (`attente_preparation`, `pret`, `envoye`, `en_acheminement`, `partiellement_distribue`, `distribue`, `incident`) |

- **Commande** : la commande de la V6 devient l'état `commandee` de la demande, avec un numéro de commande attribué. Si Abdel préfère des commandes séparées des demandes, il suffit d'un lien `orders.requestId`. Le choix est à valider (décision D10).
- **Coffret (`instance`)** : il garde un **état unique** (`disponible`, `reserve`, `vendu`, `prepare`, `envoye`, `distribue`, `indisponible`, `perdu`, `retourne`). Le stock se calcule toujours à partir de cet état.

## V6.1-8. Calcul des besoins prévisionnels

Pour chaque **clé** (variété + millésime si précisé ; ou collection), en coffrets puis en pots :

```
demande_non_couverte(k) = Σ lignes actives de clé k (non annulées)
                           [coffrets demandés − coffrets déjà attribués à la ligne]
stock_libre(k)          = nombre de coffrets à l'état « disponible » correspondant à k
besoin_non_couvert(k)   = max(0, demande_non_couverte(k) − stock_libre(k))
```

Ce calcul est **par clé** : aucune compensation entre variétés. Il s'affiche **séparément par type** :
- demandes fermes ;
- pré-réservations ;
- manifestations d'intérêt (à titre informatif, hors besoin par défaut) ;
- un total « fermes + pré-réservations ».

Pas de double comptage : une ligne n'existe qu'une fois, quel que soit son état ; les coffrets réservés ou vendus sont exclus du stock libre ; la part déjà attribuée est retirée de la demande. Aucun coefficient de probabilité n'est appliqué.

Le cas de la section 9 a été vérifié : A 60−35=25, B 45−30=15, C 35−20=15, soit 140 demandés, 85 disponibles, **55 nécessaires**. Il deviendra un test automatisé (avec des données fictives isolées).

## V6.1-9. Intégrité des stocks

- **Transactions** : les opérations « attribuer », « confirmer la réservation », « annuler », « préparer », « envoyer » et « distribuer » sont chacune une **transaction unique**. Chacune vérifie l'état de chaque coffret avant de le changer : par exemple, un coffret passe de « disponible » à « réservé » seulement s'il est encore disponible. Sinon, rien n'est écrit et l'erreur est expliquée.
- **Garanties** : pas de stock négatif, puisque le stock est un décompte d'états. Un coffret n'a qu'un seul propriétaire, car `allocations.instanceIds` est unique. Une commande issue d'une réservation ne décompte rien de plus : c'est le même coffret, qui change d'état.
- **Concurrence entre processus** : décision D2 (SQLite recommandé, §13). Test : deux collaborateurs réservent le dernier coffret en même temps, une seule réservation réussit.
- **Disponibilités périmées** : chaque écran affiche l'heure de calcul. Les actions renvoient l'état serveur à jour, et le collaborateur voit « plus disponible » au lieu d'une réussite fictive.
- **Journal** : chaque transition enregistre qui, quand, l'état d'avant et l'état d'après (section 20).

## V6.1-10. Proposition graphique — PRÉVISIONS DE PRODUCTION

```
┌ PRÉVISIONS DE PRODUCTION ─────────────────────────────── [Année ▾][Millésime ▾][Collaborateur ▾][Pays ▾][Type ▾]
│  COLLABORATEURS ACTIFS  CLIENTS INTÉRESSÉS  DEMANDES  PRÉ-RÉSERVATIONS  POTS DEMANDÉS  COFFRETS DEMANDÉS
│        3                     24                31           18              210              140
│
│  BESOINS PAR VARIÉTÉ (coffrets)            demandés │ disponibles │ réservés │ À COUVRIR
│  Variété A  ████████████░░░░░                  60   │     35      │    —     │   25
│  Variété B  █████████░░░░                      45   │     30      │    —     │   15
│  Variété C  ███████░░░                         35   │     20      │    —     │   15
│                                       TOTAL 140   │     85      │          │   55   (aucune compensation entre variétés)
│
│  [Par collection] [Par millésime] [Par pays] [Par collaborateur]     Dates souhaitées : frise mensuelle
│  Fermes ■  Pré-réservations ■  Intérêts □ (informatif)          Calculé à 18:42 — données réelles uniquement
```

Barres empilées par type, en or (fermes), or clair (pré-réservations) et contour seul (intérêts), sur fond noir. Les colonnes chiffrées sont alignées, et un tableau accessible accompagne chaque graphique.

## V6.1-11. Proposition graphique — TABLEAU DE BORD SUIVI DE PRODUCTION

```
┌ SUIVI DE PRODUCTION — Maya l'abdel® · Since 2007 ───────────────────────────────────────────
│  DEMANDE          │  PRODUCTION            │  STOCK (coffrets)           │  LOGISTIQUE
│  31 demandes      │  4 récoltes · 312 kg   │  315 produits               │  12 à préparer
│  140 coffrets     │  1 240 pots            │  174 disponibles            │   9 prêts à envoyer
│  55 à couvrir  ►  │  315 coffrets          │   55 réservés  86 vendus    │  30 vendus non distribués
│                   │  écart objectif −8 %   │   56 distribués             │  56 distribués
│  ─────────────────────────────────────────────────────────────────────────────────────────
│  Pays représentés : 9   ► carte    Variétés les plus demandées ►    Clients en attente : 7 ►
│  Réconciliation : 315 = 174 + 55 + 30 + 56  ✔
```

Les 4 colonnes deviennent 1 colonne sur mobile. Chaque chiffre ouvre sa liste détaillée.

## V6.1-12. Proposition graphique — PRÉPARATION DES COFFRETS

```
┌ PRÉPARATION DES COFFRETS ─────────── Regrouper par : [Collaborateur ▾]  Statut : [À préparer ▾]
│  ▸ Collaborateur 1 — 3 commandes · 14 coffrets
│     Client · Pays · Commande · Collection · Variété · Millésime · Pots · Coffrets · Références          · Statut
│     X. Y.  · JP   · C-0007   · Bourbon    · Baies roses · 2027 · 6  · 2  · 037-089/315, 038-089/315 · ◐ Partiellement préparé
│        [Marquer préparé] [Prêt pour envoi] [Observation]       Prévu le 14/03 · réel —
│  ▸ Collaborateur 2 — …
```

Les références affichées sont uniquement les références gravées réelles, issues des coffrets attribués : aucune n'est générée. Les badges de statut suivent les couleurs du site.

## V6.1-13. Proposition graphique — ENVOIS ET DISTRIBUTION

```
┌ ENVOIS ET DISTRIBUTION ───── Regrouper par : [Pays ▾]   Statut : [Prêt pour envoi ▾]   Période : [▾]
│  ▸ Japon (JP) — 2 envois · 5 coffrets
│     Destinataire (client / collaborateur) · Ville · Commande · Coffrets · Mode · N° de suivi · Prévu · Réel · Statut
│     X. Y. (client)                         · Tokyo · C-0007   · 2/2      · —    · —           · 20/03 · —    · Prêt pour envoi
│        [Enregistrer l'envoi] [Distribution partielle] [Incident]
│  Résumé : envoyés 3 · en acheminement 1 · distribués 56 · restant à envoyer 30   (envoyé ≠ reçu)
```

## V6.1-14. Dépendances techniques

1. **Décision de stockage (D2)** : elle conditionne les réservations, attributions et envois concurrents.
2. **Comptes multiples (lot A)** : ils conditionnent tout l'espace collaboration et la traçabilité des actions (qui a fait quoi).
3. **Données de GESTION** : récoltes, séries et instances existent déjà. Les kg, pots et coffrets réels viennent de `harvestProduction()` (déjà calculés pour l'espace client).
4. **`Intl.DisplayNames`** pour les noms de pays (déjà disponible), et **LanguageSwitcher** pour la collaboration.

## V6.1-15. Existant à réutiliser

- `harvestProduction()` : ruches, kg bruts, bocaux, coffrets, déjà calculés.
- Séries et instances : chaque coffret existe déjà avec sa référence gravée réelle.
- `withStore`, `audit()`, `Deletion`, `ModeBar`, `Field`, `useSelection`, `GpsgmMap` (pour la carte du monde, seulement le style), `MailModal`.
- `rateLimit`, `clientSession` (modèle de jeton signé pour les sessions des collaborateurs), `LanguageSwitcher`.

## V6.1-16. Migrations nécessaires

- **Additives uniquement** : nouvelles collections `users`, `clients`, `requests`, `requestLines`, `allocations`, `productionTargets`, `potFormats`, `boxCompositions`, `packagingRuns`, `shipments`, plus un champ d'état sur les `instances` existantes, initialisé à « disponible » pour les coffrets non attribués.
- **Optionnelle** : passage à SQLite (D2), avec un script réversible testé sur une copie.
- **Production** : données de gestion vides aujourd'hui, donc **aucune donnée réelle à convertir**. La migration se limite à créer les structures. Rien en production sans autorisation.

## V6.1-17. Risques et blocages supplémentaires

| Risque | Mesure |
|---|---|
| Confusion entre demande, réservation et commande | Une seule entité à états, transitions définies, libellés distincts dans les 2 espaces |
| Règles de priorité d'attribution non définies | Écran d'aide à la décision, attribution manuelle ; aucune priorité automatique |
| Durée d'une pré-réservation ou d'une réservation | Non inventée : paramètre vide tant qu'Abdel ne l'a pas fixée |
| Contenances des pots et compositions réelles inconnues | Saisies par Abdel ; aucun calcul tant qu'elles ne sont pas définies |
| Données personnelles des clients (RGPD) | Minimisation, isolation par collaborateur, journal des accès, durée de conservation à décider |

## V6.1-18. Plan de développement actualisé

| Ordre | Lot | Contenu | Conditions |
|---|---|---|---|
| 1 | **Lot 2 (lecture)** | Entrée Admin « Suivi de production », tableau de bord **production réelle** (données de GESTION) | Aucune migration |
| 2 | **Lots 9, 10 et 12 (partie Eurofins)** | Champs de traçabilité, photo des ruches-troncs et vidéo, textes de la page Eurofins | Aucune migration |
| 3 | **A** | Comptes collaborateurs, sessions simultanées, permissions serveur | D1, D2 validées |
| 4 | **B** | Clients internationaux, demandes, intérêts, pré-réservations (collaboration en 6 langues) | A |
| 5 | **C** | Centralisation, tableau de bord propriétaire, **Prévisions de production**, planification | B |
| 6 | **D** | Production réelle, conditionnement, contenances, compositions, stocks, collections | C |
| 7 | **E** | Attributions, réservations confirmées, commandes (transactions) | D + D2 |
| 8 | **F** | Préparation des coffrets, envois, distribution | E |
| 9 | **G** | Rayonnement international (résidence et destination), statistiques, historique | B à F |
| 10 | **H** | Tests 01–20 de la V6.1, sécurité, responsive, 6 langues, non-régression | tous |
| 11 | Lots 10 à 12 (suite) | « Vos miels », correspondances premium, `/correspondance/[id]` | — |

## V6.1-19. Tests fonctionnels complémentaires

Les tests 01 à 20 de la section 22 sont repris dans le registre (références `V61-T01` à `V61-T20`).

**Tests automatisés** (`node --test`) :
- T04 (140 / 85 / 55), T09 (20 demandés, 12 attribués, 8 restants), T10 (concurrence, y compris entre processus), T11 (pas de double comptage) ;
- T05 et T06 (recalcul après modification ou annulation), T15 à T17 (autorisations, isolation, vision propriétaire).

**Tests navigateur** sur un build de production isolé : T01, T12, T18, T19.

Les données de test sont toujours fictives et isolées (exemple local).

## V6.1-20. Jauges d'avancement (V6 + V6.1)

| Lot | Avancement | État vérifié |
|---|---|---|
| A Comptes et autorisations | ░░░░░░░░░░ | à faire (session admin unique existante) |
| B Clients et demandes | ░░░░░░░░░░ | à faire |
| C Prévisions de production | ░░░░░░░░░░ | à faire |
| D Production réelle, conditionnement, stocks | ██░░░░░░░░ | récoltes, bocaux, coffrets et références existent dans GESTION |
| E Attributions, réservations, commandes | ░░░░░░░░░░ | à faire |
| F Préparation, envois, distribution | ░░░░░░░░░░ | à faire |
| G Rayonnement international | ░░░░░░░░░░ | à faire |
| H Tests et audit | ██░░░░░░░░ | 117 tests historiques verts ; tests V6.1 à écrire |
| Traçabilité, espaces clients, correspondances (V6) | ████░░░░░░ | voir §22 |

**Global V6 + V6.1 ≈ 15 %**. La part de la V6.1 est à 0 % de développement ; seule l'architecture est livrée.

## Décisions attendues (mises à jour)

- **D1** : valider l'architecture (§7, §V6.1-3) et les routes.
- **D2** : stockage SQLite (recommandé) ou verrou de fichier.
- **D3** : accès des collaborateurs pendant la maintenance.
- **D4** : utiliser la photo JPEG fournie.
- **D5** : produire une copie web de la vidéo.
- **D6** : ordre de démarrage (§V6.1-18).
- **D7** : installer la V5.4.39 préparée.
- **D8** : les manifestations d'intérêt comptent-elles dans le besoin ? Proposé : non, affichées à part.
- **D9** : qui confirme une réservation ? Proposé : Abdel seul par défaut ; droit accordable à un collaborateur.
- **D10** : commande = état de la demande (proposé) ou entité séparée liée.

---

## English summary

- **Scope:** audit and target architecture for specification V6 (production tracking, collaborators, international clients, stock, orders, translated web correspondence). No V6 code and no migration yet; validation required.
- **State:** branch in sync with origin (`1336bb3`); production runs V5.4.38 (`608b53a`); V5.4.39 is packaged and awaiting authorization. Production gestion data is empty. Local preserved files: `products.json` (contains fictitious MLT-0999, never to publish), client page draft, `commit_msg.txt`. New untracked media: trunk-hive photo (JPEG, not WebP) and a 4K, 91.5 MB rucher video.
- **Key risks:** the JSON store serializes writes only within one Node process (Passenger may run several), so concurrent reservations need SQLite (recommended) or a cross-process file lock. The admin session is exclusive and must become per-user sessions before collaborators log in. SMS is disabled, so two-factor client access stays off.
- **WordPress history found:** `wp_snippets` held `maya_mail_org_traduit` etc.; emails linked flags to `/mails-codes-org/?lang=XX&code=…`. The principle is kept; the code-in-URL design is replaced by an opaque correspondence id with masked reference and no activation on view.
- **Plan:** 15 lots; safe immediate start with read-only production dashboard, traceability fields, client media, and the Eurofins page texts; multi-user auth and transactional stock follow after the storage decision.
- **Overall V6 progress:** about 18%, all of it from existing reusable features.
- **V6.1 addendum (integrated):** adds future demand: collaborators record interests and pre-reservations (possibly for harvests not yet produced, no fictitious stock); one `request` entity moves through interest → pre-reservation → confirmed reservation → order → preparation → shipment → distribution, so nothing is double-counted. Production forecasts compute, per variety (no cross-variety compensation), uncovered need = max(0, uncovered demand − free stock); the 140/85/55 example is checked and will be an automated test. New owner sections: forecasts, real production (read from GESTION), packaging (variable pot sizes, box compositions), allocation (manual, partial, no invented priority), box preparation, shipments (shipped ≠ received). Combined V6 + V6.1 progress: about 15%; decisions D1–D10 pending.
