# Registre général V6 + V6.1

Mis à jour le 11/12/2026. Sources : cahier des charges global V6 (60 sections) et complément V6.1 (26 sections).
Architecture détaillée : `CDC_V6_AUDIT_ARCHITECTURE.md`. English note at the end.

**États** : ✅ existant vérifié · 🟡 partiel · ⬜ à faire · ⏸ décision attendue · 🔒 interdit tant que la condition n'est pas remplie.

## A. Règles permanentes

| Réf. | Exigence | État |
|---|---|---|
| R-01 | Admin, Gestion et Suivi de production en français seulement, sans sélecteur de langue | ✅ Admin et Gestion ; ⬜ Suivi de production |
| R-02 | Collaboration et espaces clients en 6 langues, avec le sélecteur à drapeaux ronds existant (horizontal sur PC, vertical sur mobile) | 🟡 clients ✅, collaboration ⬜ |
| R-03 | Aucune donnée réelle inventée ; seulement des exemples fictifs isolés | ✅ appliqué |
| R-04 | MLT-0999 jamais publié en production | ✅ (`products.json` local non commité) |
| R-05 | Double vérification e-mail + SMS non activée en production avant que les services réels fonctionnent | 🔒 SMS désactivé |
| R-06 | Aucune migration structurante ni mise en production sans autorisation | ✅ |
| R-07 | Pas de fusion dans `main`, de force-push ni de réécriture d'historique ; pas de `git add .` | ✅ |
| R-08 | Aucune attribution à un outil d'assistance dans Git | ✅ |
| R-09 | Vidéos lourdes hors Git (stockage décidé à part) | ✅ |
| R-10 | Pas de `rsync --delete` ; exclusions ancrées (`/data/` ≠ `src/data/`) | ✅ |

## B. Cahier des charges V6

| Réf. | Exigence | Lot | État |
|---|---|---|---|
| V6-01 | Audit initial et architecture | 0 | ✅ livré, validation ⏸ |
| V6-02 | Entrée « Suivi de production » dans le tableau de bord Admin | 2 | ⬜ |
| V6-03 | Comptes multiples, rôles, sessions simultanées, permissions serveur | 1 / A | ⬜ ⏸ D1–D2 |
| V6-04 | Stock en kg, pots et coffrets ; registre des mouvements ; jamais négatif ; concurrence | 3 / D | ⬜ ⏸ D2 |
| V6-05 | Compositions de coffrets, collections | 3 / D | ⬜ |
| V6-06 | Clients (ISO 3166-1), prestigieux, en attente, réattribution | 5 / B | ⬜ |
| V6-07 | Réservations, commandes, distribution | 6–7 / E–F | ⬜ |
| V6-08 | Rayonnement international : tableau, graphiques, carte du monde agrégée | 8 / G | ⬜ |
| V6-09 | GPSGM, captage, recherche limitée à La Réunion | 9 | ✅ (V5.4.36–.38) |
| V6-10 | Heures et durée de récolte, lots, rareté | 9 | ⬜ |
| V6-11 | Analyses organoleptiques, dégustation, conservation | 9 | ⬜ |
| V6-12 | Références gravées `001-049/312`, nombre = dernier − premier + 1 | 9 | ✅ |
| V6-13 | Espace client : photo des ruches-troncs en tête | 10 | ⬜ ⏸ D4 (JPEG fourni) |
| V6-14 | Espace client : vidéo authentique dans le corps | 10 | ⬜ ⏸ D5 (copie web) |
| V6-15 | Espace client : sommaire « Vos miels », carte unique | 10 | 🟡 carte ✅, sommaire ⬜ |
| V6-16 | Validité de 6 mois à partir de la première activation réussie | 10 | ✅ |
| V6-17 | Page Eurofins : titre « RÉFÉRENCE DE VOTRE COFFRET », texte, bouton « Consulter les analyses », aide → Correspondance privée « Problème d'accès code client » | 12 | ⬜ |
| V6-18 | E-mail de luxe en 6 langues | 12 | 🟡 gabarit ✅, textes ⬜ |
| V6-19 | Version web de l'e-mail (principe WordPress repris, identifiant opaque, pas de référence dans l'URL, pas d'activation par les scanners de liens) | 12 | ⬜ (analyse WordPress ✅) |
| V6-20 | Envoi individualisé | 12 | 🟡 |
| V6-21 | Audit global : responsive, sécurité, accessibilité | 13 / H | ⬜ |
| V6-22 | Documentation FR + EN, déploiement | 14 | 🟡 continu |

## C. Complément V6.1

| Réf. | Exigence | Lot | État |
|---|---|---|---|
| V61-01 | Collaborateurs en nombre illimité, base métier centralisée (pas de base par collaborateur) | A | ⬜ |
| V61-02 | Suivi de production : 15 rubriques, séparé de Gestion | C | ⬜ |
| V61-03 | Tableau centralisé des clients des collaborateurs (16 colonnes, 9 filtres, par collaborateur et par pays) | B–C | ⬜ |
| V61-04 | États intérêt → pré-réservation → réservation → commande → préparation → envoi → distribution, sans double comptage | B–F | ⬜ |
| V61-05 | Formulaire de demande sur plusieurs lignes ; récolte future autorisée ; pas de lot ni de référence obligatoire | B | ⬜ |
| V61-06 | Prévisions de production (indicateurs, tableaux, graphiques, filtres) | C | ⬜ |
| V61-07 | Besoin non couvert = max(0, demande − stock libre), par variété, sans compensation ni coefficient ; fermes, pré-réservations et intérêts affichés séparément | C | ⬜ |
| V61-08 | Planification : objectif, prévisionnel, réel, écart, modifiables ; aucune récolte créée automatiquement | C | ⬜ |
| V61-09 | Production réelle lue dans Gestion (pas de seconde saisie) | D | 🟡 données existantes |
| V61-10 | Conditionnement : contenances variables, compositions, calcul des pots et coffrets | D | ⬜ |
| V61-11 | Attribution totale ou partielle, sans double attribution ni règle de priorité inventée, avec historique | E | ⬜ ⏸ D9 |
| V61-12 | Préparation des coffrets : 6 statuts, préparation partielle, références réelles, regroupements | F | ⬜ |
| V61-13 | Envois et distribution : 7 statuts, partiel, envoyé ≠ reçu, mode non imposé, suivi par le collaborateur | F | ⬜ |
| V61-14 | International : demandes futures incluses ; pays de résidence et de destination séparés ; indicateur de carte au choix | G | ⬜ |
| V61-15 | Tableau de bord Abdel : 18 questions, indicateurs cliquables | C | ⬜ |
| V61-16 | Synchronisation automatique, sans disponibilité périmée | C–F | ⬜ |
| V61-17 | Journal : qui a enregistré, modifié, confirmé, attribué, préparé, envoyé, distribué | A–F | ⬜ |
| V61-18 | Isolation des portefeuilles, autorisations côté serveur | A | ⬜ |

## C bis. Complément V6.2 — nettoyage des données de test

| Réf. | Exigence | État |
|---|---|---|
| V62-01 | Aucune suppression automatique en production ; nettoyage fait par Dimitri | ✅ respecté |
| V62-02 | Audit des boutons de suppression (périmètre, dépendances, phrase, mot de passe, journal) | ✅ `V6_2_PROCEDURE_NETTOYAGE.md` |
| V62-03 | Sauvegarde préalable vérifiée | ✅ corrigé (copie + SHA-256 avant chaque suppression) |
| V62-04 | PDF Eurofins et images authentiques jamais perdus | ✅ corrigé (mis de côté au lieu d'être effacés) |
| V62-05 | Dépendances : aucune donnée liée supprimée ; jamais de jugement d'après le nom | ✅ existant, testé |
| V62-06 | Tests de suppression uniquement en environnement isolé | ✅ 4 tests, 121/121 au total |
| V62-07 | États vides explicites, aucune donnée fictive réintroduite | 🟡 Gestion ✅ ; modules V6 à venir |
| V62-08 | Même mécanisme pour les futures données commerciales (stocks, clients, réservations…) | ⬜ avec les lots A à F |

## C ter. Complément V6.3 — authentification, codes de sécurité, Clients Collaboration

Détail : `CDC_V6_3_AUTHENTIFICATION_CLIENTS_COLLABORATION.md`.

| Réf. | Exigence | Lot | État |
|---|---|---|---|
| V63-01 | Identité unique, 4 catégories (owner, collaborateur, client direct, client de collaborateur), un compte par personne | S2 | ⬜ |
| V63-02 | Moteur d'authentification commun, interfaces séparées, rôles contrôlés côté serveur | S2 | ⬜ |
| V63-03 | Codes `XXXX-XXXX-XXXX-XXXX` (`crypto.randomInt`), liés à un challenge, HMAC avec secret dédié, 5 min, 5 tentatives, 60 s, renvois limités, usage unique atomique | S1 | 🟡 bases existantes (code client `XXX-123-E1`) |
| V63-04 | Code jamais en clair (journaux, URL, API, Git) ; pas d'énumération des comptes | S1 | 🟡 déjà respecté pour le code client |
| V63-05 | Vrai second facteur pour Admin et collaborateurs (TOTP, puis WebAuthn) ; le code e-mail reste une vérification supplémentaire | S3–S4 | ⬜ ⏸ D12 |
| V63-06 | Récupération Admin sans contournement (codes de récupération, script SSH) ; jamais de blocage définitif | S3 | ⬜ |
| V63-07 | Sessions individuelles simultanées, rotation, révocation, « déconnecter partout », CSRF (Origin) | S2 | ⬜ (session admin exclusive aujourd'hui) |
| V63-08 | Admin > Sécurité et authentification (sessions, événements, blocages, sans aucun code affiché) | S3 | ⬜ |
| V63-09 | Invitation de client : temporaire, révocable, à usage unique, sans mot de passe envoyé, pas d'activation à l'affichage | S5 | ⬜ |
| V63-10 | Espace Clients Collaboration (12 rubriques, 6 langues, intégré au site) | S5 | ⬜ ⏸ D11 |
| V63-11 | Demandes et commandes du client et du collaborateur (origine tracée), une seule commande métier, sans paiement imposé | S6 | ⬜ ⏸ D15 |
| V63-12 | Rubrique « Commandes des clients des collaborateurs » + vue consolidée par produit | S6 | ⬜ |
| V63-13 | Synthèse des besoins commerciaux dans Gestion (lecture + lien) | S6 | ⬜ |
| V63-14 | E-mail « Votre code de sécurité » (6 langues), sans lien de contournement ni version web contenant le code | S1 | ⬜ |
| V63-15 | SMTP : réception réelle confirmée avant toute vérification obligatoire ; SMS jamais simulé en production | — | ⏸ D17 ; 🔒 SMS |
| V63-16 | Droit de 6 mois au millésime et codes `MLC` historiques conservés | — | ✅ existant, à garder |
| V63-T | 25 tests de sécurité et 10 scénarios de parcours, en environnement isolé | S1–S7 | ⬜ |

## C quater. Complément V6.5 — sécurité globale (V6.4 non reçu)

Détail : `CDC_V6_5_SECURITE_WEBAUTHN.md`. Décisions validées par Dimitri : D12, D13 (32 signes), D14, récupération de l'Admin par codes de secours et SSH.

| Réf. | Exigence | Lot | État |
|---|---|---|---|
| V65-01 | Mise à jour de Next (16.2.7, 1 critique et 25 avis) vers 16.5.1, + nodemailer 10.6.6 | SEC-00 | ✅ D T Dép P (V5.4.40, 11/12 21:40) |
| V65-02 | HTTP → HTTPS forcé (sans redirection de `www`, V6.5.1 §04), HSTS progressif | SEC-00 / SEC-04 | ✅ D T Dép P (V5.4.41 : 308 vers HTTPS, www conservé) ; HSTS à allonger |
| V65-03 | En-têtes de sécurité ; CSP d'abord en mode observation (Maps, Windy, vidéos, PDF) | SEC-00 / SEC-04 | ✅ D T Dép P ; CSP appliquée en SEC-04 |
| V65-04 | Limitation des requêtes : connexion Admin, réinitialisation, contact | SEC-00 | ✅ D T Dép |
| V65-05 | Moteur d'authentification commun, sessions multiples, step-up, garde et portées, Origin | SEC-01 | ⬜ ⏸ D2 |
| V65-06 | Argon2id (re-hachage transparent du compte Admin) | SEC-01 | ⬜ (essai d'installation sur o2switch) |
| V65-07 | WebAuthn, passkeys, FIDO2 (`@simplewebauthn`), sans aucune donnée biométrique | SEC-03 | ⬜ |
| V65-08 | TOTP (`otpauth`), secret chiffré, anti-rejeu, codes de secours | SEC-03 | ⬜ |
| V65-09 | Mon compte > Sécurité (passkeys, TOTP, sessions) | SEC-03 | ⬜ |
| V65-10 | Réauthentification des opérations sensibles (dont « Tout supprimer ») | SEC-04 | ⬜ |
| V65-11 | Récupération sans contournement ; Admin jamais bloqué | SEC-03 / SEC-04 | ⬜ |
| V65-12 | Règles de risque documentées, sans géolocalisation ni empreinte d'appareil | SEC-04 | ⬜ |
| V65-13 | Tableau Sécurité et authentification (SMTP, SMS, passkeys, événements ; aucun secret) | SEC-04 | ⬜ |
| V65-14 | nodemailer 10.6.6 ; e-mail de sécurité en 6 langues | SEC-02 | ⬜ |
| V65-15 | SMS international avec protections contre le pompage (pays, plafonds), désactivé jusqu'au contrat | SEC-02 | 🔒 ⏸ D18, D20 |
| V65-16 | RGPD : registre des traitements (WebAuthn sans biométrie), conservation, prestataires | SEC-04 | ⬜ ⏸ D16 |
| V65-17 | Audit OWASP ASVS niveau 2 avec preuves (aucune certification revendiquée) | SEC-05 | ⬜ |
| V65-18 | Critères d'ouverture réelle (10 critères, §25 du document V6.5) | — | 0/10 |

## D. Tests V6.1 (section 22)

| Réf. | Test | Type | État |
|---|---|---|---|
| V61-T01 | Une demande remonte dans Suivi de production | navigateur | ⬜ |
| V61-T02 | Clients de plusieurs pays et collaborateurs consolidés | unitaire | ⬜ |
| V61-T03 | Pré-réservation sur une production future, sans stock fictif | unitaire | ⬜ |
| V61-T04 | 140 demandés / 85 disponibles → 55 | unitaire | ⬜ |
| V61-T05 / T06 | Recalcul après modification et après annulation | unitaire | ⬜ |
| V61-T07 | Une récolte de Gestion remonte | unitaire + navigateur | ⬜ |
| V61-T08 | Cohérence des unités (kg, pots, coffrets) | unitaire | ⬜ |
| V61-T09 | 20 demandés, 12 attribués → 8 en attente | unitaire | ⬜ |
| V61-T10 | Concurrence sur le dernier coffret (y compris entre processus) | unitaire | ⬜ |
| V61-T11 | Pas de double comptage d'un état à l'autre | unitaire | ⬜ |
| V61-T12 | Préparation visible dans les 2 espaces | navigateur | ⬜ |
| V61-T13 / T14 | Envoi international, distribution partielle | unitaire | ⬜ |
| V61-T15 / T16 / T17 | Autorisations, isolation, vision propriétaire | unitaire (API) | ⬜ |
| V61-T18 / T19 | 6 langues et français ; responsive | navigateur | ⬜ |
| V61-T20 | Non-régression (117 tests actuels) | unitaire | ✅ 117/117 au 11/12 |

## V6.6 — Accès publics et privés (11/12/2026)

Détail : `CDC_V6_6_ACCES_PUBLICS_PRIVES.md`.

| Réf. | Élément | Lot | État |
|---|---|---|---|
| V66-01 | Audit des routes, sessions, codes et liens | A | ✅ |
| V66-02 | Retrait de l'entrée « Espace client » erronée d'ACCÈS PRIVÉ (b5e56b9), test réécrit | A | ✅ local, pas en ligne |
| V66-03 | Socle commun identités, rôles, sessions, challenges (une seule base de comptes) | B (SEC-01) | ⬜ ⏸ D2 |
| V66-04 | Pages `/acces-collaborateur` et `/acces-espace-client` (6 langues, rond-drapeau) | C | ⬜ ⏸ D23, D24 |
| V66-05 | Vérification du droit Eurofins au-delà de la référence gravée | D | ⬜ ⏸ D22, D17 |
| V66-06 | Espaces `/collaboration` et `/espace-client` | E | ⬜ |
| V66-07 | Réservations et commandes partagées, Suivi de production | F | ⬜ ⏸ D9, D10, D15 |
| V66-08 | Placement dans la navigation | C | ⬜ ⏸ D25 |
| V66-09 | Tests 01 à 30 de V6.6 | G | ⬜ |

## E. Décisions attendues

D1 architecture et routes · D2 SQLite ou verrou de fichier · D3 collaboration pendant la maintenance · D4 photo JPEG · D5 copie web de la vidéo · D6 ordre de démarrage · D7 installation de la V5.4.39 · D8 place des intérêts dans les besoins · D9 qui confirme une réservation · D10 commande = état de la demande ou entité séparée · D11 routes client et collaboration · D12 TOTP puis WebAuthn · D13 alphabet des codes · D14 paramètres des codes · D15 commande directe par le client · D16 durées de conservation · D17 test réel de réception SMTP · D18 fournisseur SMS · D19 mots de passe compromis · D20 pays SMS · D21 www → mayalabdel.com · D22 vérification du droit Eurofins · D23 connexion client · D24 format du code client · D25 placement dans la navigation. Validées le 11/12 : D12, D13, D14.

---

**English note**: general register of V6 (22 items) and the V6.1 addendum (18 items and tests T01–T20), with verified status. Nothing from V6.1 is developed yet; ten owner decisions (D1–D10) are pending, including storage (SQLite recommended) and who confirms reservations.
