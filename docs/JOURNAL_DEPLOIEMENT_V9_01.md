# Journal de déploiement V9-01 et V9-02 — 14/12/2026

**Résultat : EN LIGNE.** Branche `gestion-recoltes-codes-2026-12-04`, mise en production autorisée par Dimitri (« GO DEPLOIEMENT GLOBAL », 14/12/2026).

| | V9-01 | V9-02 |
|---|---|---|
| Commit déployé | `2ddeeea` | `e2e04b7` |
| Version en ligne avant | V5.4.45, `778b82a`, BUILD_ID `LesreEFpeI8P0c7VsMuX-` | V9-01, BUILD_ID `JqfEh8pRPPC2-UPhpomw8` |
| BUILD_ID après | `JqfEh8pRPPC2-UPhpomw8` | `T6DgPuFuIcbD9ZIoh1D8p` |
| Redémarrage Passenger | 20:59:03 | 21:02:35 |
| Fichiers installés | 28 (13 modifiés, 15 nouveaux) | 3 |

## 1. Contenu

**V9-01**
- ADMIN > SUIVI DE PRODUCTION et moteur commercial transactionnel (`node:sqlite`) : stocks, réservations, pré-réservations, commandes, paiements (virement, espèces), devises et taux, coordonnées bancaires, rapprochement, expéditions directes et groupées, livraisons, retours, statistiques par pays.
- **Verrou serveur** : les opérations sur le stock, les commandes et les paiements sont **fermées**. Elles resteront fermées tant que le stock n'est pas relié aux récoltes de la Gestion (directive 06). Admin peut les ouvrir dans Paramètres, avec son mot de passe ; l'ouverture est journalisée.
- Accès : suppression du « ? » et de la phrase « Une difficulté pour accéder à votre espace ? — Correspondance privée » (Eurofins, espace client, double vérification). La page Correspondance privée et ses motifs sont conservés.
- Menu : ACCÈS PRIVÉ redevient la correspondance privée (V6.6 lot A).
- Lien Gestion du tableau de bord Admin : `<Link>` (erreur eslint corrigée).

**V9-02** (demande de Dimitri pendant le déploiement)
- Espace client : suppression des phrases « Votre code est valable 6 mois… » et « Ce code est personnel… », et de la dernière règle CSS de l'ancien « ? ».

## 2. Contrôles avant mise en ligne

- Tests automatisés : 165/165 (V9-01), assistance 9/9 (V9-02).
- eslint : aucune erreur dans les fichiers livrés. 11 erreurs anciennes ailleurs, non bloquantes ; elles sont listées au § 6.
- Build local webpack : réussi, 159 pages.
- Recette navigateur de Suivi de production : 71/71. Conditions : serveur local isolé, compte Admin de recette, base temporaire, données fictives.
  - Les 10 onglets sont couverts, ainsi que les 14 indicateurs cliquables.
  - Détails du stock : réservés, vendus, disponibles, journal.
  - Doublons de clients signalés.
  - Taux réels du fournisseur : 14 devises sur 14, « TAUX DE CHANGE DU JOUR ».
  - Virement JPY : montant sans décimale, taux figé. Un paiement incomplet est refusé sans motif ; la double confirmation est idempotente.
  - Paiement en espèces en KRW, avec équivalent EUR figé.
  - Expéditions : directe partielle, groupée, et groupée refusée hors portefeuille du destinataire. Les statuts expédiée, en cours et livrée sont respectés sans double comptage.
  - Annulation non réintégrée. Pré-réservation sans effet sur le stock, puis convertie.
  - 6 réservations simultanées du dernier coffret : 1 seule réussit (les 5 autres reçoivent 409).
  - Clic sur un pays. Aucun débordement horizontal de 320 à 1920 px.
  - Aucune erreur JavaScript : les seules lignes en console sont les refus HTTP volontaires (403, 400, 423).
- Défaut trouvé pendant la recette et corrigé : sur mobile, le bouton « ← Retour » chevauchait le surtitre. Les onglets passent sur deux colonnes.
- Espace client (V9-02) : vérifié dans un navigateur en FR, EN et AR. Aucun « ? », aucune des deux phrases, formulaire intact.

## 3. Procédure suivie

1. **SSH** : alias `mayalabdel`, clé existante, vérification de l'identité du serveur maintenue. Nouvelle IP autorisée par Dimitri le 14/12. Aucune clé régénérée.
2. **Audit** : production identique à `778b82a` (empreintes comparées). Node v22.24.0, `node:sqlite` disponible. Pas de base commerciale. 87 Go libres. Maintenance désactivée. `package.json` et `package-lock.json` inchangés, donc les `node_modules` ne sont pas touchés.
3. **Sauvegardes** :
   - complète : `~/backups/maya-front-next_AVANT_V9-01_20261214-203940.tar.gz`, 760 Mo, hors `node_modules` et `.next/cache`. Elle contient `.env.local`, `data/`, `private/`, `server.js` et `.next`. `sha256sum -c` OK, droits 600.
   - `.htaccess` du dossier racine du domaine : `~/backups/docroot-htaccess_AVANT_V9-01_20261214-204130`.
   - V9-02 : `~/backups/maya-front-next_AVANT_V9-02_20261214-210143.tar.gz` (3 fichiers et `.next`), `sha256sum -c` OK.
   - Copie de `.next` avant le build : `~/deployments/V9-01/next_avant`.
4. **Paquets** différentiels issus de Git, en LF (`git archive`, `core.autocrlf=false`). Contenu contrôlé : aucun `.env*`, `data/`, `private/`, `uploads/`, `server.js` ni `node_modules`. Envoi par scp, `sha256sum -c` OK à l'arrivée.
5. **Simulation** `rsync -rlt -c --no-perms --dry-run`, **sans `--delete`**, avec exclusions ancrées (`/data/`, `/private/`, `/public/uploads/`, `/server.js`, `/tmp/`, `/.env*`, `/node_modules/`). Relue : seuls les fichiers attendus.
6. **Installation** : empreintes des fichiers installés identiques au commit. Fichiers protégés identiques avant et après : `.env*`, `server.js`, `.htaccess`, `package*.json`, `data/*.json`, `private/` et la liste des `node_modules`.
7. **Build serveur** avec le Node 22 de l'environnement de l'application (sans l'activer, donc sans `npm install`). `.next/cache` supprimé, `NODE_OPTIONS=--max-old-space-size=4096 npm run build -- --webpack`. Code 0, 159/159, « ƒ Proxy (Middleware) ».
8. **Redémarrage** : `touch tmp/restart.txt`.

## 4. Base commerciale

- Créée **vide** le 14/12 à 21:03 : `~/apps/maya-front-next/data/commerce.sqlite`, schéma version 2, droits 600, mode WAL, `integrity_check` OK.
- Contenu : 0 client, 0 acteur, 0 article, 0 commande, 0 paiement, 0 coordonnée bancaire. Seules les 14 devises de référence sont présentes. Aucune donnée fictive.
- Non téléchargeable : `/data/commerce.sqlite` et `/commerce.sqlite` répondent 404. Le dossier `data/` est hors du dossier racine du domaine.
- **Sauvegarde et restauration vérifiées** :
  - copie cohérente par `VACUUM INTO` (compatible WAL) vers `~/backups/commerce/commerce_20261214-210341.sqlite`, avec son `.sha256`, droits 600 ;
  - la copie est intègre ;
  - restaurée dans un dossier temporaire, elle est rouverte par l'application.

## 5. Contrôles en ligne

- Accueil, résidence, correspondance privée et accès Eurofins répondent 200 dans les 6 langues (FR, EN, AR, ZH, JA, KO). La phrase d'assistance est absente partout.
- Espace client : 200 dans les 6 langues. Le JavaScript servi ne contient plus `ci-validity`, ni l'affichage de `t.privacy`, ni `cch-panel`. Le HTML sert bien le nouveau BUILD_ID.
- `/admin/suivi-production` et `/admin/gestion` sans session : 307, renvoi vers la connexion.
- `/api/admin/suivi-production` sans session : 403.
- Les contrôles sont faits avec curl, en espaçant les requêtes : le pare-feu d'o2switch renvoie 429 à Chromium en mode headless.
- **Pas encore fait** :
  - recette authentifiée en ligne ; elle ne doit rien modifier, et le verrou empêche de toute façon les opérations ;
  - contrôle visuel PC, tablette et mobile par Dimitri.

## 6. Anomalies et points ouverts

- `src/components/ClientCodeHelp.jsx` (ancien « ? ») reste sur le serveur, faute de `--delete`. Il n'est importé nulle part, donc ni compilé ni servi. Il pourra être retiré lors d'un nettoyage autorisé.
- **11 erreurs eslint anciennes**, non bloquantes (le build réussit) :
  - apostrophes non échappées : `forgot-password`, `DocumentsSection`, `GallerySection`, `LogoText` ;
  - `setState` dans un effet : `ProduitsGestion`, `login`, `entree-residence`, `MobileMenu` ;
  - fonction impure dans le rendu : `maintenance` ;
  - `<a>` vers `/admin/` dans `gestion/page.jsx`.

  Elles seront corrigées dans un lot dédié, testé page par page.
- **Le stock n'est pas encore alimenté par la Gestion.** C'est pourquoi les opérations commerciales restent verrouillées. Prochain lot : création des articles à partir des lignes de récolte de la Gestion, une seule fois par ligne, sans dépasser le nombre de bocaux de la Gestion.

## 7. Retour arrière

1. `cd ~/apps/maya-front-next`.
2. Restaurer les sources depuis la sauvegarde V9-01, en excluant `data/`, `private/` et `.env*`.
3. Restaurer `.next` : `mv .next ~/deployments/V9-01/next_retire && cp -a ~/deployments/V9-01/next_avant .next`.
4. `touch tmp/restart.txt`.

La base `data/commerce.sqlite` peut rester en place : l'ancienne version ne la lit pas.

---

## English summary

- **Live:**
  - V9-01 (`2ddeeea`, BUILD_ID `JqfEh8pRPPC2-UPhpomw8`, restart 20:59:03);
  - then V9-02 (`e2e04b7`, BUILD_ID `T6DgPuFuIcbD9ZIoh1D8p`, restart 21:02:35).
- **Deployed:**
  - Admin "Suivi de production" and the transactional commerce engine;
  - removal of the "?" and of the access-assistance sentence;
  - removal of the two sentences under the client-area form.
- **Commercial lock:** stock, order and payment operations are locked server-side until stock is fed from Gestion harvests.
- **Checks:**
  - 165/165 tests and a 71/71 browser run on isolated fictitious data;
  - full backup (760 MB, SHA-256 OK);
  - dry run without `--delete`, protected files unchanged;
  - server build 159/159;
  - live pages 200 in six languages, admin pages redirect to login, the API returns 403 without a session.
- **Commerce database:** created empty (14 reference currencies only), mode 600, WAL, not reachable over HTTP. A `VACUUM INTO` backup was verified and restored.
- **Open items:**
  - link stock to Gestion harvests (next lot);
  - an authenticated live check by the owner;
  - 11 old, non-blocking eslint errors;
  - an unused `ClientCodeHelp.jsx` left on the server.
