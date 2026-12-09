# Registre des demandes — module /gestion et espace client

> 08/12/2026 : le réajustement global (référentiel V2 : récolte → variétés → carte GPSGM → fiches → codes → espace client) est suivi dans [REGISTRE_REAJUSTEMENT_GESTION_V2.md](REGISTRE_REAJUSTEMENT_GESTION_V2.md). / The V2 readjustment is tracked in that file.
> 08/12/2026 (suite) : navigation Gestion à 5 onglets, suppressions contrôlées, observations météo, champs blancs — voir [REGISTRE_REAJUSTEMENT_GESTION_V4.md](REGISTRE_REAJUSTEMENT_GESTION_V4.md). / V4 is tracked in that file.

**Version française** · [English version below](#english-version)

Mise à jour : 06/12/2026 — branche `gestion-recoltes-codes-2026-12-04`.
Référentiel : « Prompt réajustement gestion » (version consolidée « ne pas refaire ce qui est fait »).
Règle appliquée : seul le différentiel réel a été développé ; ce qui fonctionnait est conservé et vérifié.

Statuts : TERMINÉ ET VÉRIFIÉ · TERMINÉ — TEST À EFFECTUER · PARTIELLEMENT TERMINÉ · À CORRIGER · À IMPLÉMENTER · EN ATTENTE DE VALIDATION · NON APPLICABLE.
« Vérifié » = tests automatisés et/ou navigateur réellement exécutés le 06/12/2026 (voir « Tests »).

## 1. Matrice différentielle

| Id | Demande | État avant | Action menée | État final |
|---|---|---|---|---|
| MAY-01 | Changement de langue sans ressaisie du code | Partiel : code gardé dans l'onglet (sessionStorage) ; au-delà de 9 min, le code repartait au serveur et pouvait déclencher « trop de tentatives » | Session serveur signée (cookie HttpOnly, Path=/, SameSite=Lax, Secure en production), commune à toutes les langues ; reprise en lecture seule | TERMINÉ ET VÉRIFIÉ (6 combinaisons FR/EN/AR en navigateur) |
| MAY-02 | Import automatique des PDF Eurofins | Import, stockage privé, versions : existants. Aucune lecture du contenu | Lecteur déterministe local du texte du rapport (références, dates, résultats avec signes, incertitudes, unités, page) + écran de vérification et de validation. Lecture directe du fichier : voir blocage B1 | PARTIELLEMENT TERMINÉ |
| MAY-03 | Récoltes et séries de bocaux | Existant (assistant récolte, séries, aperçu, doublons) | Conservé ; format officiel appliqué | TERMINÉ ET VÉRIFIÉ |
| MAY-04 | Validité de 6 mois, configurable | 6 mois dès la 1re consultation : existant, durée fixe | Durée réglable dans Paramètres (1 à 60 mois), mémorisée à la 1re connexion (jamais rétroactive), mois calendaires avec fin de mois | TERMINÉ ET VÉRIFIÉ |
| MAY-05 | Consultation et téléchargement des PDF | Liens signés 9 min : existants | Visionneuse intégrée, lien « nouvel onglet » de secours (mobiles), référence, laboratoire, date. Téléchargement : soumis au réglage existant (décision 8 : consultation seule par défaut) | TERMINÉ — TEST À EFFECTUER sur téléphone réel |
| MAY-06 | Aperçu WhatsApp luxueux | Image actuelle blanche et épaisse ; image espace client réduite d'un tiers le 06/12 | Deux propositions 1200 × 630 créées (`docs/propositions-og/`), NON intégrées | EN ATTENTE DE VALIDATION |
| MAY-07 | Référentiel géographique des ruchers | Lieux de récolte (GPS, adresse, altitude, relief et climat calculés) | Fiche rucher ajoutée au lieu existant (aucune nouvelle entité) : nom affiché, statut, pays, île, secteur, commune, ville, lieu-dit, localisation approximative, descriptions | TERMINÉ ET VÉRIFIÉ |
| MAY-08 | Environnement écologique | Absent | Relief et environnement à choix multiples + « autre », flore, espèces mellifères, origine botanique, terroir, particularités | TERMINÉ ET VÉRIFIÉ |
| MAY-09 | Accessibilité des ruchers | Absent | Modes d'accès (héliportage affiché seulement s'il est coché), temps de marche, distance, dénivelé, difficulté, terrain, pentes/ravines/remparts, description ; accès motorisé interne jamais affiché | TERMINÉ ET VÉRIFIÉ |
| MAY-10 | Sécurisation des codes | Limite par IP, accès ouvert seulement par l'administrateur, réponse identique pour tout refus | Plafond global de tentatives (300/h) contre l'énumération répartie ; session sans le code | TERMINÉ ET VÉRIFIÉ (voir §4) |
| MAY-11 | Fonctionnalités disparues | — | Comparaison avec l'historique : aucune donnée de fiche supprimée ; « Traductions pour le client » retirée volontairement (traduction automatique) ; Paramètres vidés des lieux à la demande | TERMINÉ — à confirmer par Abdel sur exemples précis |
| MAY-12 | Incidents e-mails | Envoi SMTP accepté (250 OK) | Diagnostic : la production envoie par Gmail avec une adresse Gmail ; la liste des destinataires des notifications contient cette même adresse (un message envoyé à soi-même ne déclenche en général pas de notification sur le téléphone). DNS du domaine : SPF, DKIM, DMARC présents mais non utilisés | EN ATTENTE DE VALIDATION (B2) |
| MAY-13 | Simplification de /gestion | Onglets réorganisés le 06/12 | Réutilisation : le rucher choisi dans la récolte apporte nom, localisation, altitude, environnement, accès | TERMINÉ ET VÉRIFIÉ |
| MAY-14 | Passeport numérique | Miel, récolte, météo, relief, climat, analyses | Ajout sections II (chiffres de la récolte), III (origine), IV (environnement), V (accès), VI (rapports et résultats validés), VII (validité) ; champs vides masqués | TERMINÉ ET VÉRIFIÉ |
| MAY-15 | Accès espace client inaccessible | RÉSOLU (confirmation Dimitri) | Non-régression seulement : parcours code → espace vérifié | TERMINÉ ET VÉRIFIÉ |
| MAY-16 | Millésimes | Année, n° de récolte, date, ordre : existants | Ajout période et description publique | TERMINÉ ET VÉRIFIÉ |
| MAY-17 | Variétés | Existant (fiche, traduction auto, couleurs, images) | Conservé | TERMINÉ ET VÉRIFIÉ |
| MAY-18 | Lots, bocaux, coffrets | Bocaux (lignes), coffrets (champ) | Affichage distinct : bocaux de la récolte, de la variété, coffrets, poids unitaire | PARTIELLEMENT TERMINÉ (numéro de lot / essence du coffret : décision D4) |
| MAY-19 | Génération automatique des séries | Existant | Format officiel | TERMINÉ ET VÉRIFIÉ |
| MAY-20 | Préservation des numéros gravés | Codes stockés en chaîne, jamais renumérotés | Les codes déjà générés gardent leur format ; seul le gabarit des prochaines séries change | TERMINÉ ET VÉRIFIÉ |
| MAY-21 | Calcul automatique des quantités | Bocaux et masse : existants (tableau de bord) | Kilos conditionnés calculés (bocaux × poids) montrés au client | TERMINÉ ET VÉRIFIÉ |
| MAY-22 | Ruches visitées / productrices | Absent | Deux champs distincts ; miel brut ≠ conditionné | TERMINÉ ET VÉRIFIÉ |
| MAY-23 | Restauration de champs | — | Aucun champ perdu identifié (voir MAY-11) | NON APPLICABLE à ce jour |
| MAY-24 | FR, EN, AR (+ ZH, JA, KO) | Six langues existantes | Nouveaux libellés dans les six langues ; code affiché de gauche à droite en arabe ; noms propres jamais traduits | TERMINÉ ET VÉRIFIÉ (FR/EN/AR en navigateur) |
| MAY-25 | Sécurisation des rapports | Stockage privé, liens signés courts | Résultats montrés seulement après validation ; liens créés uniquement pour un accès valide (refus après expiration) | TERMINÉ ET VÉRIFIÉ |
| MAY-26 | Tests et non-régression | 22 tests métier | 26 tests métier, 2 surveillance, parcours navigateur 20/20, build | TERMINÉ ET VÉRIFIÉ |
| MAY-27 | Format officiel `001-049/312` | Gabarit `TR001-089/345` (lettres de variété) | Nouveau gabarit par défaut sans lettres (voir §2) | TERMINÉ ET VÉRIFIÉ (sens des composantes : D1) |
| MAY-28 | Audit différentiel, pas de réimplémentation | — | Ce registre ; aucune fonctionnalité opérationnelle refaite | TERMINÉ |

## 2. Format officiel des codes gravés `001-049/312`

- Gabarit : `{NUM_RECOLTE:3}-{FIN_SERIE:3}/{TOTAL_RECOLTE:3}`.
  - `001` : numéro de la pièce dans la récolte (numérotation continue : 1re variété 001…049, 2e variété 050…137…) ;
  - `049` : dernier numéro de la plage de la variété (fin de série) ;
  - `312` : nombre total de pièces de la récolte.
- La première pièce de chaque série porte exactement le code de la série (`001-049/312`, `050-137/312`), et **chaque coffret garde un code propre** : la validité de 6 mois démarre coffret par coffret ; la première connexion d'un client ne fait jamais expirer l'accès des autres (§7.5 du cahier des charges).
- Zéros initiaux, tiret et barre oblique conservés (chaîne de caractères) ; au-delà de 999 pièces, les groupes s'élargissent (`0007-1200/3000`) au lieu d'être tronqués.
- Le code circule dans le corps des requêtes, jamais dans l'adresse ; il n'est gardé ni dans le navigateur ni dans le cookie de session.
- Les codes déjà générés ne sont jamais modifiés. Le gabarit enregistré `TR001-089/345`, s'il n'était pas validé, est remplacé par le format officiel pour les prochaines séries.

## 3. Décisions à valider

| N° | Question | Proposition retenue en attendant |
|---|---|---|
| D1 | Sens des composantes : « 001 = début de série » (code commun à toute la série) ou « 001 = n° de la pièce » ? | Code individuel par pièce (le premier coffret de chaque série porte le code de la série). Un code commun à 49 coffrets empêcherait une activation de 6 mois par client (il faudrait un second élément pour distinguer les détenteurs). |
| D2 | Même code dans deux récoltes (ex. `001-001/001`) | Le client choisit sa récolte (année, n°, variété) — mécanisme existant. Alternative : interdire les doublons entre récoltes à la génération. |
| D3 | Durée de validité | 6 mois ; réglable ; prolongation administrative possible en ajustant la date de première connexion (à outiller si souhaité). |
| D4 | Numéro de lot, collection, essence du coffret | Non créés tant que leur usage réel n'est pas précisé (éviter les doublons de données). |
| D5 | Image WhatsApp | Choisir A (abeille et fleur) ou B (signature). |
| D6 | Téléchargement des rapports | Réglage existant « consultation seule par défaut » ; à activer dans Paramètres si le téléchargement doit être offert. |
| D7 | Données réelles | Noms, localisations, altitudes, environnements, accès, héliportage, ruches, quantités, plages, variétés : fournis par Abdel (aucune donnée inventée). |

## 4. Sécurité (résumé)

- Le format gravé est prévisible : il ne protège que des informations de traçabilité destinées au client, jamais des données personnelles.
- Protections : accès ouvert uniquement par l'administrateur, réponse identique pour code inconnu, inactif ou non ouvert, limite par adresse IP (10 / 10 min), plafond global (300 / h), session signée HMAC sans le code, rapports dans un dossier privé servis par liens signés de 9 minutes créés seulement pour un accès valide, résultats publiés seulement après validation.
- Pas d'accès possible à un PDF en changeant un identifiant dans l'adresse (jeton signé).

## 5. Blocages

- **B1 — Lecture directe du fichier PDF** : nécessite l'ajout d'une petite bibliothèque d'extraction (`unpdf`, sans dépendance, extraction locale). Son installation demande l'accord du propriétaire. En attendant : copier-coller du texte du PDF, lu par le même analyseur.
- **B2 — E-mails** : passer l'envoi sur une boîte @mayalabdel.com d'o2switch (alignée SPF/DKIM) et retirer l'adresse expéditrice de la liste des destinataires de notification : modification du `.env.local` de production, à autoriser. Facultatif : ajouter un rapport DMARC (`rua`) — modification DNS, à autoriser.

## 6. Tests exécutés le 06/12/2026

- `npm run test:gestion` : 26/26 ; `npm run test:surveillance` : 2/2.
- Build de production (`next build --webpack`) : réussi.
- Navigateur (Chrome, 390 px) : 20/20 — format `050-312/312`, cookie HttpOnly/Path=/ /SameSite=Lax, code absent du navigateur, FR→EN, FR→AR, EN→FR, EN→AR, AR→FR, AR→EN sans ressaisie, aucune utilisation comptée, 15 reprises sans « trop de tentatives », sections rucher en arabe, code de gauche à droite, date de fin d'accès, aucun GPS affiché, aucun débordement, déconnexion, aucune erreur JavaScript.
- Lecteur de rapports : essayé localement sur les rapports réels (non publiés) ; test automatisé sur un texte synthétique.
- Restent à faire : rendu WhatsApp sur téléphone réel, visionneuse PDF sur iPhone/Android, réception des e-mails après B2.

## 7. Sauvegarde, retour arrière, déploiement

- Aucune mise en production effectuée pour ce lot (validation de Dimitri requise).
- Déploiement prévu : sauvegarde `~/backups/gestion_AVANT_PASSEPORT_*.tar.gz` des fichiers concernés → transfert des sources (jamais `.env.local`, `data/`, `private/`, `public/uploads/`, `server.js`) → build serveur → redémarrage → contrôles.
- Retour arrière : restauration de l'archive puis build et redémarrage. Les données ne changent pas de structure (champs ajoutés seulement) : aucune migration.

---

<a id="english-version"></a>
# Request register — /gestion module and client area (English version)

Updated 06/12/2026 — branch `gestion-recoltes-codes-2026-12-04`. Only the real gap between requirements and the existing code was developed; working features were kept and re-tested.

## 1. Differential matrix (summary)

| Id | Request | Result |
|---|---|---|
| MAY-01 | Language change keeps access | Fixed: signed server session (HttpOnly cookie, Path=/) shared by every language; read-only resume. Verified in a browser for all six FR/EN/AR combinations. |
| MAY-02 | Eurofins PDF import | Upload/storage existed. Added a local deterministic report-text reader (references, dates, results with signs, uncertainty, units, page) and a review/validation screen. Direct file reading pending (B1). |
| MAY-03/19 | Harvests, automatic series | Existing; official format applied. |
| MAY-04 | 6-month validity, configurable | Configurable (1–60 months), stored at first sign-in (never retroactive), calendar months with month-end handling. |
| MAY-05 | View/download reports | Embedded viewer, new-tab fallback for phones, reference, lab, date. Download follows the existing "view only by default" setting. |
| MAY-06 | Refined WhatsApp preview | Two 1200 × 630 proposals in `docs/propositions-og/`, not wired in — awaiting choice. |
| MAY-07/08/09 | Apiary reference data, environment, access | Added to the existing harvest site (no new entity). GPS, address and motorised access are never shown to clients; helicopter shown only when ticked. |
| MAY-10/25 | Code and report security | Global attempt ceiling added on top of per-IP limits; signed short-lived report links; results published only after validation. |
| MAY-12 | E-mail incidents | Diagnosed: production sends through Gmail from a Gmail address that is also a notification recipient (self-sent mail rarely notifies on phones). Fix needs approval (B2). |
| MAY-14 | Digital honey passport | Sections II–VII added; empty fields hidden. |
| MAY-15 | Client access incident | Resolved (owner confirmation); non-regression verified. |
| MAY-22 | Hives visited vs productive | Two separate fields. |
| MAY-27 | Official code format `001-049/312` | New default template `{NUM_RECOLTE:3}-{FIN_SERIE:3}/{TOTAL_RECOLTE:3}`; existing codes never changed. |

## 2. Decisions awaiting validation

D1 meaning of the three code groups (individual code per piece retained); D2 identical code in two harvests (client picks the harvest); D3 validity duration; D4 lot number / box wood; D5 WhatsApp image A or B; D6 report download; D7 real apiary and production data from Abdel.

## 3. Blockers

B1 adding the `unpdf` library for direct PDF reading (owner approval). B2 switching outgoing mail to an @mayalabdel.com mailbox (production configuration change, owner approval).

## 4. Tests run on 06/12/2026

Business tests 26/26, surveillance 2/2, production build OK, browser journey 20/20. Still to do: real-phone WhatsApp preview, mobile PDF viewer, e-mail reception after B2. No production deployment was made for this batch.
