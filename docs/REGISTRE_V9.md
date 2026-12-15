# Registre V9 — MAYALABDEL INTERNATIONAL

Référentiel consolidé V9 (105 sections), reçu le 14/12/2026. Il reprend V2 à V8.3 ; en cas de contradiction, la directive la plus récente s'applique.
Branche : `gestion-recoltes-codes-2026-12-04`. Registres antérieurs : `REGISTRE_V6.md` (V6 à V6.6), `CDC_V6_*.md`.

[English summary at the end](#english-summary)

## 1. Audit initial (14/12/2026)

### 1.1 État Git
- Branche `gestion-recoltes-codes-2026-12-04`, identique à `origin` au départ (0 en avance, 0 en retard).
- Modifications locales de Dimitri **préservées et jamais commitées** :
  - `data/products.json` ;
  - les libellés `privateAccess` de `client/informations-gestion/page.js` ;
  - `commit_msg.txt` ;
  - les médias `public/images/heritage-images/` et `public/images/videos/`.
- Les commits ne prennent que les fragments du lot en cours (indexation partielle).

### 1.2 Architecture vérifiée
- Next.js 16.5.1 (compilateur WebAssembly sur o2switch), React 19, nodemailer 10.6.6. Aucune autre dépendance.
- Stockage : fichiers JSON dans `data/`, écriture atomique, file d'attente dans le processus, sauvegardes `.bak` et quotidiennes (`src/lib/gestion/store.mjs`). **Limite** : rien ne coordonne plusieurs processus Passenger, ce qui est insuffisant pour des réservations et des paiements concurrents (§044, §090).
- Production : Node **22.24.0**. Le module intégré `node:sqlite` fonctionne (SQLite 3.54.1, contrôle en lecture seule le 14/12). On obtient ainsi une base transactionnelle sans dépendance native, ce qui évite le problème de glibc 2.28 déjà rencontré avec SWC.
- Authentification :
  - Admin : mot de passe et cookie `maya-admin` de 30 min, **session unique** pour tout le site.
  - Client : session `maya-client` de 12 h, plafonnée au droit de 6 mois.
  - Code e-mail : en place.
  - SMS : désactivé (aucun fournisseur).
  - Aucun rôle collaborateur ou partenaire.
- Accès SSH à la production vérifié le 14/12 : IP autorisée dans le pare-feu, connexion par clé.

### 1.3 Médias §022
- Présents hors Git (non suivis) :
  - `public/images/heritage-images/ruches-troncs-rucher.jpeg` (3,2 Mo) ;
  - `public/images/videos/video-ruches-troncs-rucher.mp4` (91 Mo).
- **Absent** au départ (produit depuis le JPEG authentique en V9-04) : `ruches-troncs-rucher.webp`, qui n'existe nulle part dans le projet. Il pourra être produit à partir du JPEG authentique (Pillow et ffmpeg sont disponibles), sans aucune substitution.
- Les deux médias sont utilisés dans la fiche client depuis V9-04 (versions web allégées).

## 2. Méthode des jauges

Chaque section V9 d'un domaine compte **1** si elle est réalisée et testée, **0,5** si elle est partielle (existante mais incomplète, ou non testée), **0** si elle manque. La jauge est le total divisé par le nombre de sections.

Une interface sans moteur ni test compte 0,5 au plus. Un service simulé ne compte jamais comme opérationnel (§101).

## 3. Jauges (14/12/2026, 22:25, après les déploiements V9-01 à V9-04)

Les colonnes distinguent sept états (directive du 14/12) :

- **A** code implémenté ;
- **B** tests automatisés ;
- **C** recette navigateur ;
- **D** sécurité ;
- **E** configuration externe ;
- **F** déployé ;
- **G** validé en production.

Méthode : par section du domaine, 1 = fait, 0,5 = partiel, 0 = absent. « s.o. » = sans objet.

Règles de lecture :
- Un moteur sans parcours utilisateur reste partiel en A.
- Une interface sans recette compte 0 en C.
- Un service simulé ne compte jamais.

```
DOMAINE               A code  B tests  C recette  D sécu  E config ext.      F déployé  G validé prod
GESTION SCIENTIFIQUE   56 %    50 %     40 %       50 %   s.o.               56 %       45 %
TRAÇABILITÉ            75 %    62 %     55 %       56 %   s.o.               75 %       40 %
COLLABORATEURS         25 %    25 %     25 %       25 %   s.o.               25 %        0 %
PARTENAIRES            25 %    25 %     25 %       25 %   s.o.               25 %        0 %
CLIENTS                33 %    33 %     33 %       25 %   s.o.               33 %        0 %
STOCKS                 92 %    92 %     92 %       83 %   lien Gestion ✅     92 %        0 %
RÉSERVATIONS           83 %    83 %     83 %       75 %   s.o.               83 %        0 %
COMMANDES              75 %    75 %     75 %       75 %   s.o.               75 %        0 %
PAIEMENTS              79 %    79 %     70 %       70 %   banque réelle ⏸     79 %        0 %
DEVISES                81 %    81 %     81 %       75 %   fournisseur ✅      81 %        0 %
EXPÉDITIONS            88 %    88 %     88 %       75 %   transporteurs ⏸    88 %        0 %
SÉCURITÉ               31 %    31 %     25 %       31 %   SMS ⏸              31 %       25 %
CORRESPONDANCES        60 %    55 %     55 %       55 %   réception réelle ⏸  60 %       40 %
TRADUCTIONS            63 %    50 %     45 %       s.o.   s.o.               63 %       55 %
RESPONSIVE             non mesuré globalement ; Suivi de production 320-1920 px ✅ ; Eurofins et espace client ✅
TESTS                  178 tests automatisés ; recettes 71/71, 23/23 et 33/33 ; recompte §093-§096 au LOT 21

GLOBAL (moyenne A des 14 domaines mesurés)  [######----]  62 %
GLOBAL validé en production (G)             [#---------]  15 %
```

**Évolutions de 22:25 (V9-03 et V9-04) :**

- **Stocks, A : 75 % → 92 %.** Le stock vient de la Gestion (§042 et §044 complets). Reste partiel : la consultation par les collaborateurs et partenaires.
- **Traçabilité, A : 56 % → 75 %.** Sur huit sections : §022 de 0 à 1, §023 de 0,5 à 1.
- **Global A : 59 % → 62 %** (moyenne des 14 domaines). **G inchangé à 15 %** : Dimitri n'a pas encore validé en ligne, et les transactions restent verrouillées.

**Justification des évolutions entre 14:00 et 21:05 :**

- **Collaborateurs et partenaires, colonne A : 50 % → 25 %.** La nouvelle règle compte partielle une section dont le parcours utilisateur manque. Ces espaces individuels n'existent pas encore ; seule la fiche côté Admin existe.
- **Correspondances, colonne A : 67 % → 60 %.** Les §028 et §031 ont été retirés à la demande de Dimitri : ils sortent du calcul.
- **Domaines commerciaux, colonne G : 0 %.** Le code est déployé mais verrouillé : aucune opération réelle n'est ouverte, et Dimitri n'a pas fait de recette authentifiée en ligne.
- **Global A : 61 % → 59 %**, pour les deux corrections ci-dessus.

## 4. Registre par section

États : ✅ fait et testé · 🟡 partiel · ⬜ à faire · ⏸ décision ou service externe · 🔒 interdit tant que la condition n'est pas remplie.

| § | Exigence | État | Preuve ou reste à faire |
|---|---|---|---|
| 001-002 | Audit, J3DS AI SYNC | ✅ | §1 ci-dessus ; un commit par lot |
| 003 | Architecture centrale, services communs | 🟡 | Gestion centralisée ; base commerciale commune à créer (LOT 02) |
| 004 | Identité graphique, champs consultation/édition | 🟡 | Charte respectée ; le mode « fond noir en consultation / fond blanc en modification » reste à généraliser |
| 005 | Responsive global | 🟡 | LOT 20 |
| 006 | 6 langues, drapeaux ronds, RTL | 🟡 | Site public et fiches ✅ ; nouveaux espaces à venir |
| 007 | Administration générale | 🟡 | Gestion ✅ ; parties commerciales ⬜ |
| 008-009 | Gestion, GPSGM | ✅ | V5.4.34–V5.4.38, tests `gpsgm.test.mjs` |
| 010 | Captage automatique | 🟡 | Existant ; distinction mesuré, estimé ou saisi à vérifier |
| 011 | Confidentialité des lieux | 🟡 | Précision de publication (V5.3) ; contrôle à compléter |
| 012-014 | Récoltes, terroir, variétés | 🟡 | Heures et durée de récolte ⬜ (V6-10) |
| 015 | Analyses Eurofins | 🟡 | Import, extraction, PDF protégés ✅ ; versionnement ⬜ |
| 016 | Analyses organoleptiques | ⬜ | V6-11 |
| 017 | Passeport de traçabilité | 🟡 | Les fiches alimentent l'espace coffret ; extension aux espaces commerciaux ⬜ |
| 018 | Code produit `001-049/312` = accès au coffret | ✅ | Format validé le 06/12 ; voir le risque R1 (§6) |
| 019 | Génération et administration des codes | 🟡 | États « attribué », « bloqué » et « expiré » à aligner |
| 020 | Six mois après la première activation | ✅ | V6-16 |
| 021 | Fiche du miel | 🟡 | Sommaire « Vos miels » ✅ (V9-04) ; sections dégustation, conservation, organoleptique ⬜ |
| 022 | Image et vidéo des ruches-troncs | ✅ | V9-04 : en-tête, vidéo à la demande, six langues |
| 023 | Cartographie client | ✅ | Carte unique, cinq accès, recentrage sur le miel choisi (V9-04), position approchée |
| 024 | Éditeur de l'espace client | 🟡 | `/admin/espace-client` existe ; à mesurer par rapport au §024 |
| 025 | Trois accès distincts | 🟡 | Eurofins ✅ ; `/acces-collaborateur` et `/acces-espace-client` ⬜ |
| 026 | Page Eurofins, terminologie | 🟡 | Harmoniser « référence du coffret », « code produit » et « code client » (libellé et texte d'intro) |
| **027** | **Suppression du « ? »** | ✅ | **Lot V9-L18a** |
| **028** | **Assistance discrète sous le bouton** | ⛔ | **Retirée le 14/12 à la demande de Dimitri** (commit 0968980) : la phrase et le lien n'apparaissent plus sous les boutons d'accès. Le formulaire de Correspondance privée garde ses motifs. |
| **029** | **Motifs, objet et message préremplis, jamais envoyés automatiquement** | ✅ | **Lot V9-L18a** |
| **030** | **Réception Admin : motif, origine, pays, langue, suivi, réponse** | ✅ | **Lot V9-L18a** (code) ; ⏸ essai réel de réception à autoriser |
| 031 | Assistance commune | ⛔ | Composant commun supprimé avec le §028 (décision de Dimitri, 14/12) |
| 032-034 | Suivi de production, tableau de bord, statuts | 🟡 | Lot V9-L02-16 : écran Admin et statuts exacts testés ; recette navigateur 71/71 ✅ ; en ligne, opérations verrouillées |
| 035-039 | Collaborateurs, partenaires, clients, VIP, en attente | 🟡 | Fiches et portefeuilles côté Admin ✅ ; espaces individuels ⬜ |
| 040-045 | Pré-réservations, prévisions, stock, journal | 🟡 / ✅ | Moteur transactionnel et invariants §044 testés ; stock relié à la Gestion (V9-03) |
| 046-047 | Statistiques par pays | 🟡 | Vue par pays ; parcours jusqu'au client à recetter |
| 048-051 | Expéditions, livraisons, retours | 🟡 / ✅ | Directe, groupée, partielle ; retours en quarantaine |
| 052-054 | Virement et espèces (ni Stripe ni PayPal) | 🟡 / ✅ | Côté Admin ✅ ; parcours client ⬜ |
| 055-061, 069 | Devises, API de change, conversion, précision | 🟡 / ✅ | ExchangeRate-API (accès ouvert, gratuit) + BCE, saisie manuelle tracée ; calcul en entiers |
| 062-066 | Coordonnées bancaires, taux figé, rapprochement | 🟡 ⏸ | Moteur ✅ ; coordonnées réelles fournies par Admin |
| 067-068 | Confirmation de paiement idempotente, statistiques | ✅ / 🟡 | Idempotence testée ; montants par devise, jamais additionnés |
| 070 | Paramètres commerciaux | ⬜ ⏸ | Conditions par pays : à fournir |
| 071-079 | Comptes, 2FA, SMS, passkeys, sessions, permissions | 🟡 | Socle partiel (OTP e-mail) ; 🔒 SMS |
| 080-081 | Sécurité applicative et financière | 🟡 | SEC-00 en ligne ; audit complet au LOT 21 |
| 082-086 | E-mails, drapeaux, SMTP, WhatsApp | 🟡 | ⏸ D17 : réception réelle à confirmer |
| 087-088 | Suppressions, nettoyage | ✅ / 🟡 | V6.2 ; à étendre aux données commerciales |
| 089 | Maintenance | ✅ | Règle de parité appliquée |
| 090-091 | Données, sauvegardes, production protégée | 🟡 | Base commerciale transactionnelle à créer |
| 092 | Tableau de bord sécurité | ⬜ | SEC-04 |

## 5. Lots livrés

| Lot | Objet | Tests | Commit | Push | En ligne |
|---|---|---|---|---|---|
| V9-L18a | §027-§031 : « ? » supprimé, assistance commune, motifs, origine, pays, réception Admin | 8 unitaires + recette navigateur (6 langues, 320 à 1920 px) ; suite complète 146/146 | `cf47620` | ✅ | ✅ V9-01 (assistance ensuite retirée) |
| V9-L02-16 | Base commerciale `node:sqlite` (migrations versionnées), stocks, réservations, pré-réservations, commandes, paiements (virement, espèces), devises et taux, coordonnées bancaires, rapprochement, expéditions, retours, statistiques par pays ; écran ADMIN > SUIVI DE PRODUCTION | 18 tests commerce (dont réservation concurrente entre processus) ; suite complète 164/164 ; build webpack réussi | voir journal | voir journal | ✅ V9-01, opérations verrouillées ; base créée vide |
| V9-verrou | Verrou serveur des opérations commerciales, onglets mobiles | 165/165 ; recette navigateur 71/71 | `2ddeeea` | ✅ | ✅ V9-01 (BUILD_ID `JqfEh8pRPPC2-UPhpomw8`) |
| V9-accès | Retrait de l'assistance sous les boutons (Eurofins, espace client, double vérification) | 8/8 | `0968980` | ✅ | ✅ V9-01 |
| V9-espace-client | Retrait des phrases de validité et « code personnel », dernière trace du « ? » | 9/9 + navigateur FR, EN, AR | `e2e04b7` | ✅ | ✅ V9-02 (BUILD_ID `T6DgPuFuIcbD9ZIoh1D8p`) |
| V9-03 | Liaison Gestion → stock, composition en bocaux, garde-fou côté Gestion, conditions d'ouverture | 176/176 ; recette navigateur 23/23 | `efdea4f` | ✅ | ✅ (BUILD_ID `qSQW3UX9BDJf-ZIEUVSQo`) |
| V9-04 | Ruches-troncs, « Vos miels », cookie de mot de passe supprimé, 11 erreurs eslint | 178/178 ; recette navigateur 33/33 | `df48b53` | ✅ | ✅ (BUILD_ID `VaNTrgRI2J5tP8PVIvDNz`) |
| V9-05 | Comptes individuels et espaces en six langues, fermés par défaut | 189/189 ; recette navigateur 34/34 | `9082e2d` | ✅ | ✅ (BUILD_ID `DBmHljbDdxmfLUIzANqxU`) |
| V9-06 | Variétés reliées à la Gestion, taux manuel | 191/191 ; 30/30 | `9059e30` | ✅ | ✅ (BUILD_ID `NxGNyzyupM5OUT96OVYz9`) |
| V9.1-01 | §016-§018 : réinitialisation Admin rétablie (`ADMIN_EMAIL` absent en production → repli sur la boîte d'envoi), jeton en empreinte et à usage unique, sessions révoquées | 196/196 ; envoi contrôlé accepté par Gmail, réception à confirmer | `b4837ff` | ✅ | ✅ (BUILD_ID `iifrA23B3vPDXll9a1fzV`) — journal `JOURNAL_DEPLOIEMENT_V9_1_01.md` |
| V9.1-02 | §023 : textes de l'espace client restés en français (contenus Gestion) → 15 traductions rédigées ; traduction qui suit le millésime | 200/200 ; 0 texte sans traduction en production | `21bf8af` | ✅ | ✅ (BUILD_ID `XjpKNJ3-I-CfNyfdZL-xy`) |
| V9.1-04a | §032-§033 : boutons « Capter le point GPS sur le lieu de récolte » et « Ajouter un point hors lieu de récolte » | 202/202 ; essai terrain à faire | `f837ced` | ✅ | ✅ (BUILD_ID `KVLbaSLkWnfZq4dYntpZn`) |
| V9.1-04b | §030-§041 : ruches GPSR, captage GPSGM sur place, historique, rattachement aux récoltes | 209/209 ; recette 23/23 ; essai terrain à faire | `e4e6094` | ✅ | ✅ (BUILD_ID `ucTcM9leodlstRbtSh6eu`) |

## 7. Exigences V9.2 (15/12/2026) — Collaboration privée et authentification obligatoire

| Réf. | Exigence | État au 16/12 (arrêt de session) |
|---|---|---|
| V9.2-A01 | « COLLABORATION PRIVÉE » dans ACCÈS PRIVÉ (6 langues) | ✅ en ligne (`a6a5def`, BUILD_ID `ggqDco7r2OfN0IdxQVe81`) |
| V9.2-A02 | Page de choix COLLABORATEUR / PARTENAIRE | ✅ en ligne (recette 24/24) |
| V9.2-A03 | Connexion reliée à l'espace correspondant (rôle vérifié côté serveur) | ✅ en ligne (pages séparées, rôle exact exigé) |
| V9.2-A04 | Mot de passe obligatoire pour tous | ✅ comptes V9-05 ; ✅ Admin |
| V9.2-A05 | Code `XXXX-XXXX-XXXX-XXXX` obligatoire pour tous | ✅ comptes V9-05 (en ligne) ; Admin : écrit et testé (`64526db`), **non déployé** |
| V9.2-A06 | Authentification complète dès la première connexion | ✅ comptes V9-05 (à recontrôler) |
| V9.2-A07 | À chaque nouvelle connexion | ✅ comptes V9-05 ; Admin : `64526db`, non déployé |
| V9.2-A08 | Format XXXX-XXXX-XXXX-XXXX | ✅ (V9-05) |
| V9.2-A09 | EMAIL ou SMS (SMS non configuré : e-mail) | e-mail ✅ ; SMS non configuré |
| V9.2-A10 | Usage unique, expiration 5 min, 5 essais, 60 s avant renvoi | écrit pour tous les comptes (`64526db`), non déployé |
| V9.2-A11 | Aucune exception par rôle | écrit (`64526db`), non déployé ; secours par SSH seulement, aucun moyen de désactiver le code depuis le site |
| V9.2-A12 | Aucun appareil mémorisé | ✅ (aucune option de ce type) |
| V9.2-A13 | Récupération sécurisée | Admin ✅ (V9.1-01) ; comptes à vérifier |
| V9.2-A14 | Internationalisation intégrale | portail ✅ en ligne ; courriel et saisie du code en 6 langues : `64526db`, non déployé ; vue Admin en français (règle Admin) |
| V9.2-A15 | Migration sécurisée des comptes existants (aucun verrouillage d'Abdel) | secours SSH écrit et testé ; activation Admin seulement en présence de Dimitri, avec essai de réception |
| V9.2-A16 | Tests et validation en production | 230/230 tests ; recette navigateur de V9.2-02 à faire ; validation en production à faire |

**Ajout du 16/12 (demande de Dimitri)** : collaborateurs et partenaires voient récoltes, stocks, miels disponibles et fiches produits (vue client) sans modification ; leurs clients voient uniquement fiches produits et analyses (`64526db`, non déployé).

**Passation** : `docs/PASSATION_V9_2_2026-12-16.md`.

**Accès historiques par référence de coffret (§016 V9.2)** : stratégie de transition à soumettre à Dimitri avant toute modification ; aucun changement des accès existants pour l'instant.

## 6. Risques et décisions ouvertes

- **R1 — Référence gravée prévisible (§018 et ancien D22).** V9 fait de la référence gravée l'accès au coffret, sans second code permanent. Or `001-049/312` permet de deviner `002-049/312`. Mesures existantes et maintenues : limitation des tentatives, droit activé un par un par Admin, six mois.
  - Proposition, sans inventer de second code : la première activation d'un coffret demande un code temporaire envoyé à l'e-mail du client enregistré par Admin (mécanisme `otpEmail.mjs` existant). **Décision du propriétaire attendue.**
- **D-SQLite.** Base transactionnelle `node:sqlite` réservée aux nouvelles données commerciales (stocks, réservations, paiements). Aucune migration des données de Gestion existantes ; aucune mise en production sans autorisation.
- **Services externes non bloquants (§101)** : coordonnées bancaires, fournisseur SMS, conditions par pays, transporteurs, choix définitif du fournisseur de change.

---

## English summary

- **Audit (14 Dec 2026).**
  - The branch is in sync with origin. The owner's local changes are preserved and never committed.
  - Storage is per-process-serialised JSON, which is not enough for concurrent reservations and payments.
  - Production runs Node 22.24, where the built-in `node:sqlite` works (SQLite 3.54.1). This gives a transactional store with no native dependency.
- **Media (§022).** The authentic JPEG and MP4 are present but untracked. The requested `.webp` does not exist, and nothing has been substituted.
- **Gauges** are computed per V9 section: 1 = done and tested, 0.5 = partial, 0 = missing.
  - Global: 20 %.
  - The commercial domains (stock, reservations, orders, payments, currencies, shipping, collaborators, partners, clients) are at 0 %.
- **Lot V9-L18a delivered** (§027–§031):
  - the "?" next to "Accéder" is removed and the button is centred;
  - a discreet "Private correspondence" assistance link is shared by every access page;
  - the prefilled form offers 6 reasons and an optional country, keeps the language, and never sends anything automatically;
  - Admin sees the reason, origin, country and language, with the existing follow-up states and reply.
- **Open risk R1.** The engraved reference is predictable. An e-mail one-time code at first activation is proposed; the owner must decide.
- **Lot V9-L02-16 (commercial engine, Admin side, not online).**
  - A versioned `node:sqlite` database (git-ignored) holds stock, reservations, orders, payments, currencies, bank settings, shipments and returns.
  - Every stock change is transactional and logged; the §044 invariants and a cross-process race on the last box are tested.
  - Payments are confirmed only by Admin, idempotently. Amounts are integers in minor units, and currencies are never summed together.
  - Exchange rates come from ExchangeRate-API (open access, free) and the ECB, with a traced manual fallback and no fictitious rate.
  - 18 new tests; 164/164 overall; the production build succeeds.
  - Gauges: global 61 %, measured on code and tests only. Collaborator, partner and client spaces do not exist yet.
- **Deployments V9-01 and V9-02 (14 Dec 2026, live).**
  - The commerce engine is live but locked server-side until stock is fed from Gestion harvests.
  - The empty commerce database was created; backup and restore were verified.
  - The assistance sentence, the "?" and the two client-area sentences were removed.
  - Gauges now use seven columns (A code to G validated in production): global code 59 %, validated in production 15 %.
  - Log: `docs/JOURNAL_DEPLOIEMENT_V9_01.md`.
- **V9-03 and V9-04 (14 Dec 2026, live).** Stock is now fed from Gestion harvest lines, with jar-based compositions and eight server-checked opening conditions. The client sheet shows the authentic log-hive media and a "Your honeys" summary. Global code 62 %, validated in production 15 %. Log: `docs/JOURNAL_DEPLOIEMENT_V9_03.md`.
- **V9-05 and V9-06 (14 Dec 2026, live, spaces closed).** Individual accounts and six-language spaces; variety matching and manual rate fixes. Log: `docs/JOURNAL_DEPLOIEMENT_V9_05.md`.
