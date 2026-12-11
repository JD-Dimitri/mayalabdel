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

## E. Décisions attendues

D1 architecture et routes · D2 SQLite ou verrou de fichier · D3 collaboration pendant la maintenance · D4 photo JPEG · D5 copie web de la vidéo · D6 ordre de démarrage · D7 installation de la V5.4.39 · D8 place des intérêts dans les besoins · D9 qui confirme une réservation · D10 commande = état de la demande ou entité séparée.

---

**English note**: general register of V6 (22 items) and the V6.1 addendum (18 items and tests T01–T20), with verified status. Nothing from V6.1 is developed yet; ten owner decisions (D1–D10) are pending, including storage (SQLite recommended) and who confirms reservations.
