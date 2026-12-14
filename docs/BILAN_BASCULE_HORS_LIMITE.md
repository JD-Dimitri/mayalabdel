# BILAN DE BASCULE HORS LIMITE — MAYA L'ABDEL® (06/12/2026, 16 h)

Document de passation : il permet de reprendre le projet sans les conversations.
Il ne contient ni identifiant, ni adresse de serveur, ni clé. Les accès restent en local, chez le propriétaire.

*Version française. English summary at the end.*

## Bilan de passation — 14/12/2026, 23 h (V9)

**En ligne** : V9-06, commit `9059e30`, BUILD_ID `NxGNyzyupM5OUT96OVYz9`, base commerciale en schéma 4. Espaces individuels fermés, transactions verrouillées. Détails : `JOURNAL_DEPLOIEMENT_V9_03.md` et `JOURNAL_DEPLOIEMENT_V9_05.md`.

**V9-07 : écrit en local, ni commité, ni déployé.** Onglet « Accès privé » (Correspondance privée), connexions Collaborateur et Partenaire séparées, « Mes clients » en tête, bouton « Retour Gestion ». Tests 191/191 avant l'ajout du bouton ; build réussi après ; recette navigateur non terminée.

**À faire, dans l'ordre**
1. Corriger 2 erreurs eslint (à identifier ; probablement les liens vers `/admin/gestion`).
2. « Retour » affiche la connexion alors que la session Admin est ouverte : remplacer l'entrée d'historique à la connexion et rediriger `/admin/login` si la session est valide.
3. Tests, build, recette, commit, déploiement. Mettre à jour la fiche et le site de `test-local/` (encore en V9-06).
4. Actualiser les jauges du registre et `EXPLICATION_ETAPES_IA.md`.
5. Lot suivant : authentification forte d'Admin (§075-§076).

**Pièges** : revenir avant V9-05 exige de restaurer aussi la copie SQLite ; ne jamais commiter les modifications locales de Dimitri (`data/products.json`, libellés de `client/informations-gestion/page.js`, médias d'origine).

**Décisions attendues de Dimitri** : coordonnées bancaires réelles, fournisseur SMS, conditions commerciales, ouverture des espaces, contrôle visuel en ligne.

**English:** V9-06 is live. V9-07 (private access tab, separate partner sign-in, Gestion button) is local only: not committed, not deployed, browser run unfinished.

---

## 1. Démarrage en 5 minutes
1. `git fetch`, puis se placer sur la branche **`gestion-recoltes-codes-2026-12-04`** (déployée, à jour avec le dépôt distant).
2. Lire, dans cet ordre :
   - `AGENTS.md` ;
   - `docs/DEPLOIEMENT_O2SWITCH.md` ;
   - `docs/GESTION_RECOLTES_CODES.md` (module Gestion, FR/EN) ;
   - `docs/SURVEILLANCE.md`.
3. Application : `frontend/maya-front-next` (Next.js 16, build **webpack**).
   - Tests : `npm run test:gestion` (20/20) et `npm run test:surveillance` (2/2).
   - Build : `NODE_OPTIONS=--max-old-space-size=4096 npm run build -- --webpack`.
4. Production o2switch : utiliser les accès SSH configurés en local, jamais écrits dans le dépôt. Appliquer la procédure du §7.

## 2. État de référence (vérifié le 06/12/2026)
| Élément | Valeur |
|---|---|
| Dépôt | `JD-Dimitri/mayalabdel` |
| Branche de travail | `gestion-recoltes-codes-2026-12-04`, dernier commit `6336397` (06/12 15:54), synchronisée avec `origin` |
| Écart avec `main` | 23 commits d'avance, 0 de retard. **Aucune fusion sans « fusionne dans main »** |
| Production | www.mayalabdel.com = commit `6336397` (sources identiques), build serveur webpack 151/151, application redémarrée le 06/12 vers 15 h 55 |
| Fichiers locaux non commités | `frontend/maya-front-next/data/products.json` (produit de test : **ne jamais le commiter**) |

## 3. Terminé et testé
**Site public**
- **Image Propolis et vidéo des ruches troncs** : en ligne, identiques à l'octet près au local (propolis.png 1 334 732 o ; video-ruches-tronc.mp4 134 621 333 o).
- **Copies statiques de juin** : celles du dossier racine du domaine, qui masquaient les nouvelles images, ont été remplacées le 06/12. Voir le piège n° 1.
- **Coupures de texte** : en ligne (contrôle du HTML et du JavaScript servis).
- **Adresses e-mail** : les mentions légales et les CGV en ligne ne contiennent que `contact@mayalabdel.com`.
- **« Since 2007 » (Remise internationale)** : police Cormorant Garamond (mesurée dans Chrome sur le build de production), conforme au point 05.
- **Titre « Sources Botaniques d'Exception »** (Quintessence botanique) : **diminué** à 80 % sur ordinateur (27,36 → 21,89 px), minimum mobile inchangé, variantes chinoise, japonaise et coréenne réduites dans la même proportion. Vérifié en ligne.

**Module Gestion (/admin/gestion) et espace client**
- **Saisie et codes** : assistant de saisie (année | récolte | variétés → codes) ; code client = **code produit** (ex. TR001-089/345) ; accès ouvert par « Donner accès client » ou par e-mail ; accès retirable.
- **Codes valables 6 mois** après la première utilisation (06/12) :
  - au-delà, cadre « **Code expiré !** » en 6 langues, avec contacter La Maison et déjà client o/n ;
  - badge admin « Utilisé · valable jusqu'au … » ;
  - « Réactiver » ouvre une nouvelle période de 6 mois.
- **Météo** :
  - **du moment même de la récolte** : date et heure de La Réunion, interpolation à la minute au point GPS du lieu de récolte, rattachement direct à la récolte ;
  - relevé en direct sur place ;
  - météo reconstituée après la saisie.
  - Source des valeurs : Open-Meteo.
- **Carte Windy** intégrée, centrée sur le lieu de récolte ; lien Météo-France La Réunion.
- **Espace client** `/client/informations-gestion` et e-mails en **6 langues** (FR, EN, AR en RTL, ZH, JA, KO).
- **Lieux de récolte** : adresse, point GPS et altitude (Paramètres).
- **Prêt pour le premier essai du propriétaire** :
  - données d'essai supprimées en production le 06/12, après sauvegarde serveur ;
  - paramètres et variétés (Tan Rouge, Fleur bleue) conservés ;
  - onglet « Produits » (anciens codes fiche) et « Espace démo » masqués, réactivables par une ligne.

**Module Surveillance (/admin/surveillance)** : caméras, envoi d'images sécurisé par clé, vue en direct, galerie, journal, guide. Les tests passent ; aucune caméra n'est encore installée.

**Preuves du 06/12** :
- tests : Gestion 20/20, Surveillance 2/2 ;
- build local et serveur : 151/151 ;
- navigateur : 7/7 sur le panneau météo (Windy, moment pré-rempli, aucun débordement à 390 px, aucune erreur JavaScript) ;
- relevé réel du 03/12 à 08:30 au point de test : bruine légère, 20,7 °C ;
- code produit saisi deux fois : accepté les deux fois.

## 4. Migrations et données
- Aucune migration de schéma : `schemaVersion` 1, stockage JSON dans `data/` (jamais publié).
- **Sauvegardes serveur du 06/12** (dans le dossier des sauvegardes) :
  - `maya-front-next_AVANT_CODES6M_WINDY_20261206-154948.tar.gz` (application) ;
  - `data-gestion_AVANT_NETTOYAGE_TESTS_20261206-155410.tar.gz` (données d'essai supprimées) ;
  - `GestionModule.jsx_AVANT_MASQUAGE_*`.
  - Auparavant : `AVANT_CODE_PRODUIT`, `AVANT_CODE_UTILISE`, `AVANT_I18N`, `AVANT_METEO_POST`, `AVANT_SURVEILLANCE`, `docroot-images-perimees`.

## 5. Reste à faire
1. **Premier essai du propriétaire** : saisir la première vraie récolte, générer les codes, donner l'accès client, contrôler l'espace client.
2. **Lieux de récolte** : saisir dans Paramètres le point GPS et l'altitude réels (sinon la météo utilise un point par défaut).
3. **Format des références** : à valider par le propriétaire (Paramètres → « Valider le format »). Tant qu'il ne l'est pas, les séries sont **provisoires** (supprimables).
4. **SMTP de production** : prouver un envoi réel avant d'activer la double authentification.
5. **Caméras** : choix du matériel par le propriétaire (critères dans `docs/SURVEILLANCE.md`), puis création des caméras dans l'administration.
6. **Points bloqués de la finalisation** :
   - Quintessence Q1 : la taille exacte n'a jamais été précisée ; une réduction de 80 % a été appliquée, à confirmer ;
   - Q4 (« et gustative ») : demande d'origine introuvable ;
   - Résidence : abeille cliquable avec vidéo, jamais déployée.
7. **Fusion dans `main`** : uniquement sur ordre explicite.
8. Piste de performance : `translations.js` (6 langues) est chargé côté client ; le découper par langue accélérerait le premier clic sur mobile.

## 6. Prochaine action concrète
Accompagner le premier essai du propriétaire sur /admin/gestion (récolte → codes → accès client), puis corriger ce qu'il remonte. Commencer par saisir le lieu de récolte réel dans Paramètres.

## 7. Règles impératives
- Aucune mention d'outil d'assistance (commits, PR, code, documentation) ; pas de ligne `Co-Authored-By`. Avant chaque commit et chaque push : rechercher dans les fichiers indexés et les nouveaux commits tout nom d'outil d'assistance et toute ligne de co-auteur.
- Ne jamais publier : secrets, `.env*`, `data/`, `private/`, sauvegardes, codes clients réels, documents Eurofins, accès SSH.
- Ne jamais écraser sur le serveur : `.env.local`, `data/`, `private/`, `public/uploads/`, `server.js`, la configuration Passenger, `node_modules/`.
- Déploiement :
  1. contrôle de dérive (md5 des fichiers en production, comparés au commit précédent) ;
  2. sauvegarde ;
  3. dépôt dans un dossier tampon et comparaison (NOUVEAU / IDENTIQUE / REMPLACE) ;
  4. copie, build webpack sur le serveur, `touch tmp/restart.txt` ;
  5. contrôles `curl` espacés.
- Ne pas modifier la page Correspondance privée.
- Mode maintenance : une page publique doit se comporter comme hors maintenance.
- Ne jamais annoncer un build ou un test sans l'avoir exécuté.

## 8. Outils et pièges
1. **Le dossier racine du domaine masque `public/`.** Il contient d'anciennes copies statiques de juin (images, documents, `_next`) qu'Apache sert avant l'application. Toute image modifiée sous le même nom doit aussi y être recopiée, puis vérifiée avec `curl` (taille servie).
2. **Limite « 429 Trop de requêtes »** de l'hébergeur : plusieurs pages chargées d'affilée par un navigateur automatisé déclenchent un blocage temporaire. Les feuilles de style ne chargent plus et les mesures deviennent fausses : tout s'affiche en Times New Roman. Mesurer sur le build local (sources identiques), ou espacer les requêtes.
3. **Node en production** n'est pas dans le PATH : activer d'abord l'environnement Node de l'application.
4. **`package.json` en production** diffère du local (script de test) : ne pas l'écraser.
5. **Build pendant `next dev`** : 404 sur les routes modifiées ; relancer le serveur.
6. **`withStore` est asynchrone** : lire le fichier après la fin de l'écriture.
7. **Fuseau** : les moments de récolte sont saisis à l'heure de La Réunion (UTC+4), même si l'administrateur est à Paris.

## 9. JP — jauge de l'intervention du 06/12
| Chantier | Avancement | État |
|---|---|---|
| Vérification et mise en ligne du front | ██████████ 100 % | propolis, vidéo, coupures, e-mails, Since 2007 vérifiés ; titre Quintessence diminué et en ligne |
| Codes valables 6 mois | ██████████ 100 % | testés, déployés |
| Windy et météo du moment de la récolte | ██████████ 100 % | testés (navigateur et appel réel), déployés |
| Espace Gestion nettoyé et prêt | ██████████ 100 % | données d'essai supprimées après sauvegarde ; onglets inutiles masqués |
| Bilan de bascule | ██████████ 100 % | ce document |
**Total intervention : 100 %**

## 10. JPGLOB — projet entier
| Domaine | Avancement | État vérifié |
|---|---|---|
| Site public (pages, 6 langues, médias) | █████████░ 95 % | en ligne ; restent l'abeille de la Résidence, Q1 à confirmer et Q4 |
| Module Gestion | █████████░ 90 % | en ligne, vidé pour l'essai ; restent l'essai réel, la validation du format et les lieux GPS |
| Espace client et accès Eurofins | █████████░ 90 % | en ligne, 6 langues ; à éprouver avec de vrais clients |
| Surveillance | ██████░░░░ 60 % | logiciel prêt ; matériel non choisi |
| E-mails, SMTP et double authentification | █████░░░░░ 50 % | envoi réel non prouvé ; 2FA bloquée |
| Gouvernance (main, documentation) | ████████░░ 80 % | 23 commits à fusionner sur accord ; documentation FR/EN à jour |
**Global projet : ≈ 85 %.** Étapes restantes jusqu'à 100 % : essai du propriétaire et corrections, preuve SMTP puis 2FA, caméras, abeille de la Résidence, Q1/Q4, fusion dans `main`.

---

## English summary
- **Branch:** `gestion-recoltes-codes-2026-12-04` @ `6336397`, deployed on www.mayalabdel.com. It is 23 commits ahead of `main`; do not merge without explicit approval.
- **Done and tested (06/12):**
  - front-end checks (propolis image, trunk-hive video, text cuts, contact@ e-mails, "Since 2007" in Cormorant) and the reduced Quintessence title;
  - client codes valid for 6 months after first use ("Code expired!" in 6 languages);
  - harvest-moment weather (Reunion time, interpolated to the minute at the harvest GPS point);
  - embedded Windy map;
  - Gestion space cleared of trial data (backed up) and simplified for the owner's first real harvest.
- **Next:**
  - owner's first real harvest;
  - real harvest GPS sites;
  - reference-format validation;
  - SMTP proof, then 2FA;
  - cameras;
  - Residence bee video;
  - Q1/Q4.
- **Pitfalls:**
  - the domain docroot serves stale June copies before the app;
  - the host's 429 rate limit breaks automated measurements;
  - Node is not on the server PATH.
