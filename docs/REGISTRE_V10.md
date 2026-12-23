# Registre V10 — MAYALABDEL INTERNATIONAL

Prompt « MAYALABDEL INTERNATIONAL V10 » (sections 000 à 053), reçu le 16/12/2026. Il consolide V9, V9.1 et V9.2. Toutes leurs exigences restent applicables, sauf remplacement explicite.
Branche : `gestion-recoltes-codes-2026-12-04`. Registres antérieurs : `REGISTRE_V9.md` (V9, V9.1, V9.2), `REGISTRE_V6.md`.
Passation précédente : `PASSATION_V9_2_2026-12-16.md`.

[English summary at the end](#english-summary)

## 1. LOT V10-00 — Bilan exhaustif de reprise (16/12/2026, 21 h)

Ce bilan a été fait **sans aucune modification du code et sans aucun déploiement**. Les seules écritures sont celles de la documentation : ce registre, la mise à jour SSH de `DEPLOIEMENT_O2SWITCH.md` et le journal des étapes.

### 1.A État Git

| Élément | Constat |
|---|---|
| Branche | `gestion-recoltes-codes-2026-12-04` (autorisée) |
| Commit local | `6f9d637` (docs V9.2), code le plus récent : `64526db` (V9.2-02) |
| Commit distant | `origin/gestion-recoltes-codes-2026-12-04` = `6f9d637` ; 0 en avance, 0 en retard (fetch du 16/12) |
| `main` | non touchée |
| Modifications locales non commitées (préservées, jamais commitées) | `data/products.json` (+106 lignes, 11/12) ; `data/traductions-contenu.json` ; `frontend/maya-front-next/AGENTS.md` (écrit par `next dev`) ; `commit_msg.txt` (ancien message V5.3 du 09/12) ; image et vidéo `ruches-troncs-rucher` |
| Données locales et production | `products.json` et `traductions-contenu.json` **diffèrent** de la production (empreintes SHA-256 différentes). **La production fait référence** ; ces fichiers ne sont jamais transférés. |

### 1.B État de la production (www.mayalabdel.com)

| Élément | Constat (lecture seule, 16/12 entre 20 h 55 et 21 h 10) |
|---|---|
| Connexion SSH | ✅ `ssh mayalabdel 'echo test_connexion'` répond, nouvelle IP du poste autorisée (16/12), clé, identité du serveur vérifiée |
| BUILD_ID en ligne | **`Jxcv-19uufe4VJh7eUxzh`** (build du **16/12 à 17 h 18**) |
| BUILD_ID attendu d'après la passation | `ggqDco7r2OfN0IdxQVe81` (V9.2-01) |
| Sources en ligne | = commit `a6a5def` (V9.2-01) **+ un correctif installé directement sur le serveur, hors Git** (voir 1.E) |
| V9.2-02 (`64526db`) | **non déployé** : `admin-2fa.mjs`, `/admin/securite`, `CodeInput.jsx`, script de secours absents en ligne |
| HTTPS | accueil 200 (0,42 s) ; `/collaboration-privee` 200 ; `/en/acces-collaborateur` 200 ; `/admin/login` 200 |
| Maintenance | désactivée (`enabled: false`) |
| Connexion Admin | **mot de passe seul** (le code obligatoire de V9.2-02 n'est pas en ligne) |
| SMTP | `SMTP_HOST` et `SMTP_USER` configurés ; réception d'un courriel de réinitialisation Admin confirmée le 15/12 (V9.1-01) |
| Base commerciale `commerce.sqlite` | schéma v4 ; mode WAL ; droits 600 ; **0 article de stock**, 0 mouvement, 0 commande, 0 paiement, 0 expédition ; 2 lots Gestion synchronisés ; 7 synchronisations, 0 anomalie ; 1 demande et 1 pré-réservation ; 0 coordonnée bancaire ; 69 taux de change |
| Verrou commercial | **fermé** (aucun réglage d'ouverture enregistré) |
| Espaces individuels | ouverts par Admin le 15/12 à 19 h 33 ; **1 compte** (collaborateur, actif), 1 session |
| Sauvegardes | `~/backups` (V9.1/V9.2-01) ; `~/sauvegardes-collab-20261216-171619` et `-171638` (créées par le correctif du 16/12) |
| Restes anciens sur le serveur | 7 fichiers `*.backup-*` (septembre) et `src/components/ClientCodeHelp.jsx`, hors Git ; sans effet, à ne pas supprimer sans accord |

### 1.C État fonctionnel

États : ✅ fait · 🟡 partiel · ⬜ non commencé · 🔒 verrouillé · ⏸ dépendance externe ou décision · 🧪 testé auto · 🌐 recette navigateur · 🚀 déployé · ✔ vérifié en production.

| Fonctionnalité | État réel | Détail |
|---|---|---|
| ADMIN | ✅ 🧪 🌐 🚀 | Tableau de bord, Gestion, Suivi de production, espace client, surveillance, historique. 2FA Admin : 🧪 seulement (non déployé) |
| GESTION (4 espaces scientifiques) | ✅ 🧪 🌐 🚀 ✔ | Données terrestres, récoltes, variétés, Eurofins. **Zone de supervision commerciale §016 : ⬜** |
| GPSGM | ✅ 🧪 🌐 🚀 | Captage sur place et hors site ; point jaune. Essai terrain sur téléphone : ⏸ Abdel |
| GPSR | ✅ 🧪 🌐 🚀 | Ruches `GPSR-001…`, historique, repères verts, rattachement aux récoltes. Essai terrain : ⏸ Abdel |
| Récoltes | 🟡 🚀 | Heures et durée de récolte ⬜ (V6-10) |
| Variétés | ✅ 🚀 | Reliées à la Gestion par identifiant (V9-06) |
| Eurofins | 🟡 🚀 | Import, extraction, PDF protégés ✅ ; versionnement ⬜ ; traduction des synthèses ⬜ |
| Analyses organoleptiques | ⬜ | Aucun code (V6-11) |
| Stocks | 🟡 🧪 🌐 🚀 🔒 | Moteur transactionnel, invariants, lien Gestion → lots ✅. **0 article composé en production.** Indicateurs cliquables §017 ⬜ |
| Synchronisation temps réel §010 | 🟡 | Cohérence transactionnelle côté serveur ✅ (SQLite, `BEGIN IMMEDIATE`, course entre processus testée). Rafraîchissement des interfaces ouvertes ⬜ (ni polling ni SSE) ; scénario « Fleur de Volcan » non écrit ; latence non mesurée |
| Suivi de production | ✅ 🧪 🌐 🚀 🔒 | Écran Admin complet, opérations verrouillées |
| Rapports §011-§015 | ⬜ | Seules les statistiques par pays existent. Aucun des 5 rapports (récoltes, commandes et réservations, collaborateurs, partenaires, clients) |
| LES MIELS DE LA MAISON §005-§007 | ⬜ | Aucun code |
| Réservation / commande depuis les espaces §008-§009 | 🟡 🔒 | `portal.mjs` : demande, pré-réservation, réservation, instructions de paiement, déclaration de virement ; réservation verrouillée. Parcours complet en 15 étapes ⬜ ; plusieurs variétés par réservation côté espace ⬜ |
| Collaboration privée (portail) | ✅ 🚀 ✔ + correctif hors Git | Voir 1.E |
| Collaborateurs / partenaires / clients (espaces) | 🟡 🚀 | Invitation, mot de passe scrypt, code par e-mail, sessions révocables, portefeuilles étanches. Vue fiches produits (V9.2-02) : non déployée |
| Authentification comptes | ✅ 🚀 | Mot de passe + code `XXXX-XXXX-XXXX-XXXX` (10 min en ligne ; 5 min dans V9.2-02 non déployé) |
| Authentification Admin | 🟡 | Code obligatoire écrit et testé (230/230), **non déployé** ; recette navigateur à faire |
| Passkeys / WebAuthn §022 | ⬜ | Seulement un cahier des charges (`CDC_V6_5_SECURITE_WEBAUTHN.md`) |
| SMTP | ✅ ✔ | Réception réelle confirmée (réinitialisation Admin). Courriel de code Admin : jamais envoyé en production |
| Réinitialisation des comptes individuels | 🟡 | À vérifier de bout en bout (§023) |
| SMS | ⏸ | Aucun fournisseur ; aucune dépense autorisée |
| Paiements (virement, espèces) | 🟡 🧪 🔒 | Moteur ✅ ; **coordonnées bancaires réelles : ⏸ (0 en base)** |
| Devises (14) | ✅ 🧪 🚀 | 69 taux en base, taux figés, montants jamais additionnés |
| Expéditions et distribution | 🟡 🧪 🔒 | Directe, groupée, partielle, retours ✅ ; transporteurs ⏸ |
| Fiches produits | 🟡 🚀 | Fiche publique et fiche privée (« Vos miels », ruches-troncs, carte unique). **Refonte premium §025-§027 ⬜** ; fiche commerciale ⬜ ; éditeur par blocs §029 🟡 |
| Internationalisation | 🟡 🚀 | Site public, espaces, portail : 6 langues. Gestion des traductions dynamiques §032 (état de complétude, obsolescence) 🟡 |
| Code produit = code client `001-049/312` | ✅ 🚀 | Risque R1 (référence prévisible) : décision attendue |

### 1.D État technique

| Élément | Constat |
|---|---|
| Architecture | Next.js 16.5.1 (webpack, SWC en WASM sur o2switch), React 19, Node 22.24 ; une seule dépendance d'exécution ajoutée (`nodemailer`) |
| Données | Gestion en JSON (écriture atomique, file dans le processus, sauvegardes) ; commerce et comptes en `node:sqlite` (WAL, transactions, migrations versionnées v4) |
| Tests | `node --test` : **230/230** (exécuté le 16/12 à 21 h) |
| Lint | `eslint src tests scripts` : **0 erreur, 41 avertissements** (anciens) |
| Build | réussi localement le 16/12 sur `64526db` (passation) ; en ligne : réussi à 17 h 18 (`build-collab.log` : TERMINE_OK) |
| Sécurité | SEC-00 en ligne (en-têtes, CSP, HTTPS) ; limitations de tentatives ; verrou commercial ; IP SSH ajoutée sans retirer aucune protection |
| Responsive | Mesuré par lots (Suivi de production, Eurofins, espace client, portail) ; **audit global 320-1920 px ⬜** |
| Performances | Accueil 0,42 s (une mesure) ; pas d'audit |

### 1.E Dernières modifications depuis V9.2 (point le plus important)

1. **Côté dépôt** : `64526db` (V9.2-02, non déployé) et `6f9d637` (passation). Rien d'autre.
2. **Côté serveur, hors Git — correctif « Collaboration privée » du 16/12 à 17 h 12-17 h 18.** Il a été installé par `~/deploy-collab.sh` à partir de `~/patch-collab-20261216.tar.gz`, après une copie des sources (`~/serveur-src-20261216.tar.gz`, 17 h 03). Il n'a été fait dans aucune session de l'agent et n'existe pas dans Git.
   - Nouveau fichier `src/components/client/SelecteurEspace.jsx` : **une liste déroulante « Collaborateur / Partenaire » + un bouton** remplacent les deux cartes côte à côte.
   - `AccesPrive.jsx` et `PortailCollaboration.jsx` utilisent ce sélecteur.
   - `EspaceIndividuel.jsx` : mise en page compacte (`ei-compact`) pour les collaborateurs et partenaires, et liste de changement d'espace sur la page de connexion.
   - `correspondance-v0.css` : toutes les tailles du bloc d'accès **divisées par deux** (`--ech: 0.5`). Exemple : le texte d'introduction passe à 9,5 px et le bouton à 9 px.
   - Sauvegardes créées par le script et script d'annulation prévu.
   - **Conséquence majeure : ce correctif entre en conflit avec V9.2-02.** Les deux modifient `EspaceIndividuel.jsx`, `AccesPrive.jsx`, `PortailCollaboration.jsx` et la feuille de style. Un déploiement de V9.2-02 tel quel **effacerait le correctif**, et une réinstallation du correctif effacerait la saisie du code en 4 cases. Il faut d'abord intégrer le correctif dans Git (fusion manuelle) avant tout nouveau déploiement.
   - **Point à vérifier :** une police de 9 à 12,5 px et une zone tactile d'environ 23 px sont en dessous des seuils de lisibilité et d'accessibilité sur mobile (§039).

#### 1.E.1 Fiche d'identification du correctif du 16/12 à 17 h 18 (demandée par Dimitri)

| Élément | Constat (preuves : historique du terminal du serveur, journal des connexions cPanel, empreintes) |
|---|---|
| Auteur | Commandes tapées **à la main** dans un terminal du compte d'hébergement (historique horodaté de 16 h 48 à 17 h 19), après une connexion cPanel à 17 h 15 depuis un autre réseau que le poste habituel. **Aucune session de l'agent.** Le 16/12 au soir, Dimitri les désigne comme « les dernières modifications réalisées » à conserver ; la personne exacte qui a tapé les commandes n'est pas enregistrée par le serveur (compte d'hébergement partagé). Le script porte des consignes du type « téléverse-le », signe qu'il a été préparé avec un autre outil. |
| Commit | **Aucun.** Le correctif n'existe que sur le serveur (et dans `~/patch-collab-20261216.tar.gz`). |
| Fichiers | `SelecteurEspace.jsx` (nouveau) ; `AccesPrive.jsx`, `PortailCollaboration.jsx`, `EspaceIndividuel.jsx`, `correspondance-v0.css` (modifiés) |
| Objectif | Réduire la taille des encadrés de connexion COLLABORATEUR et PARTENAIRE (sélecteur unique, échelle 0,5) et rendre la page de connexion plus compacte |
| Déploiement | En ligne depuis 17 h 18 (BUILD_ID `Jxcv-19uufe4VJh7eUxzh`, build réussi, redémarrage fait). Sauvegardes `~/sauvegardes-collab-20261216-171619` et `-171638`. Le script d'annulation annoncé n'a pas été créé (le build a été relancé à la main) |
| Tests | Aucun test exécuté au moment de l'installation. Rejoué par l'agent sur une copie exacte de la production : `portail-collaboration.test.mjs` 3/4. L'échec est **un test de structure** (il cherche le lien `href={`/acces-${r}`}` des anciennes cartes) ; le comportement attendu est conservé (`SelecteurEspace` mène à `/acces-${role}`, le rôle reste vérifié côté serveur) |
| Régressions | Fonctionnelles : aucune constatée. Sécurité : aucune (le choix n'accorde aucun droit). À traiter : lisibilité et taille tactile (9 à 12,5 px, environ 23 px), test de structure à adapter, conflit avec V9.2-02 dans 4 fichiers |
| Recommandation | **Conserver et compléter** (décision de Dimitri : conserver la réduction). Compléter : l'intégrer dans Git, la fusionner avec la saisie du code en 4 cases de V9.2-02, adapter le test au sélecteur, garder la réduction tout en assurant au minimum environ 16 px pour la liste (sinon iOS zoome la page) et une zone tactile d'environ 44 px, avec recette mobile. Aucun retour aux anciennes cartes |

#### 1.E.2 Authentification : mot de passe + code pour tous, à chaque connexion

| Compte | Code (`64526db`, local) | En ligne aujourd'hui |
|---|---|---|
| Collaborateur, partenaire, client (comptes individuels) | Mot de passe → code `XXXX-XXXX-XXXX-XXXX` → session créée **seulement** après le code (`finishLogin`). La réinitialisation du mot de passe ne crée aucune session. Aucun appareil mémorisé. | ✅ identique (10 min en ligne, 5 min dans `64526db`) |
| ADMIN | Mot de passe → code obligatoire, secours par SSH seulement | ❌ **mot de passe seul** : `64526db` non déployé |
| Accès coffret (code produit `001-049/312`) | Pas un compte : accès de traçabilité, R1 en attente | inchangé |

L'exigence « mot de passe ET code pour tous » ne sera tenue en production qu'après la mise en ligne de V10-01.

#### 1.E.3 Règle commerciale définitive (Dimitri, 16/12 au soir) — remplace la restriction du 16/12

Les clients des collaborateurs et des partenaires **ne sont pas limités** aux fiches produits. Ils consultent les miels disponibles, les récoltes à venir, les fiches produits et le rapport des récoltes ; ils pré-réservent, réservent, commandent et suivent leurs propres commandes. Collaborateurs et partenaires réservent et commandent aussi pour leurs clients rattachés. Tout passe par le stock centralisé ; Abdel retrouve les comptes rendus dans GESTION par collaborateur, partenaire, client, pays, variété et millésime.

**Conséquence sur le code :** `64526db` contient la restriction inverse (`limited: true` dans `portal.mjs`, test `vue-fiches.test.mjs`). Elle doit être **retirée** avant le déploiement de V9.2-02 ; la vue fiches produits pour tous les comptes est conservée.

### 1.F Blocages

| Type | Blocage |
|---|---|
| Technique | Correctif hors Git à réintégrer avant tout déploiement (1.E) |
| Technique | 0 article de stock en production : les conditionnements (bocaux, coffrets) et leur composition doivent être saisis ou validés par Abdel avant que « Miels disponibles » affiche des quantités réelles |
| Commercial | Prix, conditionnements, conditions par pays, coordonnées bancaires réelles : à fournir par Abdel. Aucun prix ni RIB ne sera inventé |
| Commercial | Récoltes à venir : les prévisions (variété, période, quantité) doivent être saisies par Abdel ; rien ne sera inventé |
| Externe | SMS : aucun fournisseur (aucune dépense) → e-mail seulement |
| Externe | Transporteurs : non choisis |
| Décision | ✅ **Tranchée par Dimitri (1.E.3)** : les clients de collaborateur et de partenaire réservent et commandent ; la restriction de `64526db` sera retirée |
| Décision | ✅ **Tranchée par Dimitri (1.E.1)** : conserver la réduction des encadrés et le code alphanumérique |
| Décision | Traduction automatique (§032 « si service autorisé ») : la règle du 11/12 interdit tout logiciel de traduction ; elle est maintenue sauf décision contraire |
| Décision | R1 : référence gravée prévisible ; stratégie de transition des accès historiques à soumettre (§033) |
| Terrain | Essai GPSGM / GPSR par Abdel sur téléphone, au rucher |
| Présence | Mise en ligne du code Admin obligatoire : en présence de Dimitri, avec essai de réception |

### 1.G Plan de finalisation (ordre adapté au bilan)

| Lot | Contenu | Pré-requis |
|---|---|---|
| **V10-00b** | Réintégrer le correctif serveur du 16/12 dans Git et le fusionner avec V9.2-02 (sélecteur réduit + code en 4 cases) ; adapter le test du portail ; lisibilité mobile (liste à 16 px environ, zone tactile à 44 px environ) ; retirer la restriction « fiches seulement » des clients de collaborateur ou de partenaire ; tests, commit | GO |
| **V10-01** | Recette navigateur de V9.2-02 + correctif ; mise en ligne avec Dimitri ; réception réelle du code Admin ; essai du secours SSH ; réinitialisation des comptes individuels de bout en bout | Présence de Dimitri |
| **V10-04** (avancé) | Les 5 rapports et la zone de supervision dans GESTION, en lecture seule sur les données existantes (aucun risque pour le stock) | — |
| **V10-02** | Stock : composition des articles à partir des lots, indicateurs cliquables, scénario « Fleur de Volcan » et plusieurs variétés, concurrence, rafraîchissement mesuré (polling contrôlé, SSE à évaluer sur Passenger) | Conditionnements validés par Abdel |
| **V10-03** | LES MIELS DE LA MAISON (disponibles / à venir), réservation, commande, pré-réservation dans les 3 espaces | V10-02 ; décision sur les clients de collaborateur |
| **V10-05** | Espaces collaborateur, partenaire et client : permissions, portefeuilles | — |
| **V10-06** | Refonte premium des fiches (publique, commerciale, privée), médias, éditeur par blocs | — |
| **V10-07** | Organoleptique, versionnement Eurofins, heures de récolte, essai terrain | Abdel |
| **V10-08** | Paiements, devises, expéditions | RIB, transporteurs |
| **V10-09** | Traductions dynamiques (état de complétude, obsolescence), courriels | — |
| **V10-10** | Responsive 320-1920, audit de sécurité, passkeys, recette globale | — |

L'ouverture du commerce réel (§050) reste soumise à une validation explicite séparée.

### 1.H Jauges au 16/12/2026 (exigences V10)

Méthode du registre V9 (§2), recalculée sur les exigences V10 : les nouvelles exigences (Miels de la maison, rapports, design premium, synchronisation des interfaces) **font baisser** certaines jauges, sans rien retirer du travail fait. Estimation de l'agent, à affiner lot par lot.
Colonnes : A code · B tests auto · C recette navigateur · D sécurité · E config externe · F déployé · G validé en production.

```
DOMAINE               A     B     C     D     E                F     G
ADMIN                 80    75    70    75    s.o.             70    40
GESTION               70    70    65    70    s.o.             70    50
GPSGM                 90    85    80    80    s.o.             90    60   (essai terrain ⏸)
GPSR                  85    80    75    75    s.o.             85    20   (essai terrain ⏸)
RÉCOLTES              75    65    60    70    s.o.             75    50
VARIÉTÉS              80    75    70    70    s.o.             80    50
EUROFINS              65    55    50    70    s.o.             65    50
STOCKS                75    80    70    75    conditionnem. ⏸  75     0   (0 article en ligne)
SYNCHRONISATION       50    60    40    70    s.o.             50     0
SUIVI DE PRODUCTION   80    80    75    75    s.o.             80     0   (verrouillé)
RAPPORTS              15    10     5    s.o.  s.o.             10     0
COLLABORATION PRIVÉE  90    90    85    85    s.o.             85    40   (correctif hors Git)
COLLABORATEURS        45    45    40    60    s.o.             35     5
PARTENAIRES           40    40    35    60    s.o.             30     0
CLIENTS               45    45    40    60    s.o.             35     0
FICHES PRODUITS       45    30    30    60    s.o.             40    30
DESIGN LUXE           50    s.o.  40    s.o.  s.o.             50    40
AUTHENTIFICATION      70    80    50    70    s.o.             45    30
SMTP                  85    70    60    70    ✅ réception      85    70
SMS                   10    10     0    s.o.  ⏸ aucun          0     0
SÉCURITÉ              60    60    40    60    s.o.             50    35
INTERNATIONALISATION  70    55    50    s.o.  s.o.             65    55
PAIEMENTS             75    80    60    70    banque ⏸         75     0
DISTRIBUTION          80    85    70    70    transport. ⏸     80     0
RESPONSIVE            45    s.o.  40    s.o.  s.o.             45    35
DÉPLOIEMENT           85    s.o.  s.o.  80    SSH ✅           85    80

GLOBAL A (moyenne des 26 domaines)   [######----]  64 %
GLOBAL G (validé en production)      [###-------]  28 %
```

Le registre V9 annonçait 62 % en A. Les deux chiffres ne sont pas comparables : V10 compte 26 domaines au lieu de 14 et ajoute des exigences nouvelles.

### 1.I Exigences V10 et état

| § V10 | Exigence | État | Lot |
|---|---|---|---|
| 001-002 | Bilan avant toute implémentation | ✅ ce document | V10-00 |
| 003 | SSH, nouvelle IP, aucune protection supprimée | ✅ vérifié, documenté | V10-00 |
| 004 | Architecture commune | 🟡 services communs (commerce, comptes) ; à garder | — |
| 005-007 | Miels de la maison, disponibles, à venir | ⬜ | V10-03 |
| 008-009 | Réservation, commande en 15 étapes | 🟡 🔒 | V10-03 |
| 010 | Synchronisation | 🟡 serveur ✅, interfaces ⬜ | V10-02 |
| 011-016 | Rapports et supervision dans GESTION | ⬜ | V10-04 |
| 017 | Stocks interactifs | ⬜ | V10-02 |
| 018 | Gestion → stock | 🟡 lots ✅, articles 0 | V10-02 |
| 019 | Collaboration privée | ✅ + correctif hors Git | V10-00b |
| 020-021 | Code obligatoire pour tous | 🟡 comptes ✅, Admin non déployé | V10-01 |
| 022 | Passkeys | ⬜ | V10-10 |
| 023 | SMTP et réinitialisation | 🟡 Admin ✅, comptes à vérifier | V10-01 |
| 024 | GPSGM / GPSR | ✅ ; essai terrain ⏸ | V10-07 |
| 025-030 | Fiches premium, éditeur, design | 🟡 / ⬜ | V10-06 |
| 031-032 | Internationalisation intégrale, gestion des traductions | 🟡 | V10-09 |
| 033 | Code produit = code client | ✅ ; R1 ⏸ | — |
| 034 | Eurofins et organoleptique | 🟡 / ⬜ | V10-07 |
| 035-036 | Paiements, devises, expéditions | 🟡 🔒 ⏸ | V10-08 |
| 037-038 | Permissions, sécurité | 🟡 ; rien supprimé | toutes |
| 039 | Responsive global | 🟡 | V10-10 |
| 040-042 | Tests | 🟡 230/230, lint 0 erreur | toutes |
| 043-045 | Sauvegardes, déploiement, vérification | ✅ procédure | toutes |
| 050 | Ouverture commerciale | 🔒 | validation séparée |

## 2. Lots V10 livrés

| Lot | Contenu | Tests | Commit | Push | En ligne |
|---|---|---|---|---|---|
| V10-00 | Bilan exhaustif, identification du correctif serveur, règle commerciale définitive | — | `c7fa3c8`, `b5b6085` | ✅ | s.o. |
| V10-00b | Correctif serveur du 16/12 intégré dans Git et fusionné avec V9.2-02 (sélecteur réduit + code en 4 cases) ; planchers de lisibilité mobile (16 px, 14 px, 44 px) ; retrait de la restriction « fiches seulement » des clients de collaborateur ou de partenaire | 230/230 ; eslint 0 erreur ; build local ; **recette navigateur 52/52** (PC 1440 et mobile 375 : portail, connexion compacte, mot de passe puis code pour collaborateur, client et Admin, aucune session avant le code, code de nouveau exigé après déconnexion, changement de langue sans reconnexion, pré-réservation d'un client de collaborateur acceptée, réservation bloquée par le verrou fermé, page Sécurité) | `48f0575` | ✅ | ✅ V10-01, 16/12 à 22 h 21, BUILD_ID `tpiU-vJ7__EdY9cDYJ3-S` ; connexion Admin réelle avec code confirmée par Dimitri — `JOURNAL_DEPLOIEMENT_V10_01.md` |
| V10-04 | **Cinq rapports dans GESTION, en lecture seule** (§011 à §016) : récoltes ; commandes et réservations (12 indicateurs cliquables + disponibles, 11 filtres) ; collaborateurs ; partenaires ; clients. Zone « Supervision commerciale » en tête du tableau de bord. Page `/admin/gestion/rapports`. Aucune deuxième base : `src/lib/commerce/reports.mjs` lit le Suivi de production et la Gestion | 244/244 ; eslint 0 erreur ; build local réussi | recette navigateur 124/124 (1440, 768, 375 et 320 px) | ✅ | voir `JOURNAL_DEPLOIEMENT_V10_04.md` |
| V10-04b | Demande du 22/12, onglet « 1. Données GPS » : **I.** captage (**A.** point GPSGM du rucher et liste des points ; **B.** ruches une par une) ; **II.** synthèse du rucher. Deux enregistrements séparés, garantis par le serveur : « Enregistrer la localisation globale du rucher (point GPSGM) » et « Enregistrer les informations relatives au rucher » (uniquement en fin de formulaire, avec « Annuler »). Récolte : « Enregistrer la récolte » placé juste après le bilan de répartition des bocaux. Le bloc « 3. Point GPSGM et météo » quitte la page des récoltes : point, météo et ruches de la récolte se choisissent dans l'onglet 1, formulaire « Observation météo de la récolte », où la météo relevée au captage du point est présélectionnée | 244/244 ; eslint 0 erreur ; build local réussi | recette navigateur 58/58 (1440 et 375 px) | ✅ | voir `JOURNAL_DEPLOIEMENT_V10_04.md` |
| V10-04c | Demande du 22/12 : **textes blancs en blanc plein** dans les espaces privés (administration, Gestion, rapports, suivi, produits, messagerie, espaces collaborateur et partenaire). Ils étaient affichés entre 25 et 85 % d'opacité. Dorés, couleurs d'état et site public inchangés | 244/244 ; eslint 0 erreur ; build local réussi | 20 écrans contrôlés dans le navigateur : aucun texte blanc atténué | ✅ | voir `JOURNAL_DEPLOIEMENT_V10_04.md` |
| V10-04d | Demande du 22/12 : **cases du code (4 × 4 caractères) élargies** : Admin 38 → 93 px sur PC et 73 px sur mobile ; collaborateur, partenaire et client 75 à 104 px ; hauteur 58 px. Panneau Admin élargi à l'étape du code seulement | 244/244 ; eslint 0 erreur ; build local réussi | quatre écrans de code à 1440, 768, 375 et 320 px, sans débordement de page | ✅ | voir `JOURNAL_DEPLOIEMENT_V10_04.md` |

Recette faite sur un serveur local isolé : données fictives, courriels capturés localement (aucun envoi réel), aucun accès aux données de production.

### V10-04 — ce qui reste à faire ou à savoir

- **Rapport des récoltes des collaborateurs, partenaires et clients (§011)** : pas encore livré. Le rapport actuel est réservé à Admin ; la version limitée aux informations autorisées, en six langues, relève de V10-05.
- **Récoltes à venir** : aucune prévision n'est inventée. Une récolte apparaît « à venir » si elle n'a aucun bocal et une date future ou absente. Le statut enregistré ne suffit pas : il vaut « planifiée » par défaut, même récolte faite.
- **Commandes en attente de paiement** : réservations dont les instructions de virement sont actives ou dont le virement est signalé. Elles font partie des réservations.
- **Période** : elle porte sur la date de la demande ou de la réservation, pas sur celle du paiement.
- Les quantités commercialisables restent à 0 en production tant qu'aucun article n'est composé (conditionnements à valider par Abdel).

---

## English summary

**V10-00 audit, 16 Dec 2026 (no code change, no deployment).**

- **Git:** the branch is in sync with origin at `6f9d637`. The owner's local files (`products.json`, translations, media, `commit_msg.txt`) are preserved and differ from production data, which is the reference.
- **SSH:** the PC's new IP works with key auth and host-key checking. No protection was removed.
- **Production:** live BUILD_ID `Jxcv-19uufe4VJh7eUxzh`, built on 16 Dec at 17:18. The live sources are V9.2-01 (`a6a5def`) **plus a patch installed directly on the server, outside Git**:
  - a single Collaborator/Partner dropdown replaces the two cards;
  - the login page has a compact layout;
  - the access block is scaled to half size.
- **V9.2-02 (Admin mandatory code) is not live**, and it conflicts with that patch in four files. The patch must be merged into Git before any deployment.
- **Commerce database:** 0 stock items, orders, payments or bank details; the lock is closed; 1 collaborator account is active.
- **Checks:** tests 230/230; ESLint 0 errors, 41 warnings.
- **Not started:** House honeys, the five reports, the premium product sheets, organoleptic analyses, passkeys and live UI refresh.
- **Decisions needed:**
  - ✅ Settled by Dimitri on 16 Dec (evening): clients of associates and partners can reserve, order and pre-order; associates and partners can also act for their attached clients. The opposite restriction in `64526db` will be removed.
  - ✅ The 17:18 server patch was typed by hand in the hosting account's terminal (no agent session, no commit); Dimitri recognises it as the latest change to keep (the server does not record which person typed it). Keep it and complete it: merge it into Git with the 4-box code input, adapt one structural test (3/4 on the exact production tree), and keep the smaller size while restoring mobile readability (list text around 16 px, touch target around 44 px).
  - Account sign-in (password + code, session only after the code) is live; Admin sign-in is still password-only until V10-01.
  - Abdel must supply packaging, prices, bank details and upcoming harvests.
  - The predictable coffret reference (R1).
- **Gauges (V10, 26 domains):** code 64 %, validated in production 28 %.
- **V10-00b delivered (`48f0575`, not deployed):** the server patch is merged into Git with the 4-box code input, mobile readability floors added (16 px fields, 44 px touch targets), the "product sheets only" restriction removed for clients of associates and partners; 230/230 tests, browser acceptance 52/52 (desktop and mobile).
- **Proposed order:** V10-00b (merge the server patch) → V10-01 (deploy the Admin code with Dimitri present) → V10-04 (read-only reports) → V10-02 → V10-03 → V10-05 to V10-10.
- **V10-04 (22 Dec):** five read-only reports in GESTION (harvests, orders and reservations, collaborators, partners, clients) with clickable figures and filters, reusing the existing data. The restricted harvest report for the other roles is still to do (V10-05).
- **V10-04b (22 Dec):** the GPS tab is split into capture (A. apiary point, B. hives one by one) and apiary summary, with two separate saves enforced by the server.
