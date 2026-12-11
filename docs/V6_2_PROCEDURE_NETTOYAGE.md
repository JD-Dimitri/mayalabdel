# V6.2 — Nettoyage des données de test : audit et procédure

Date : 11/12/2026. Branche : `gestion-recoltes-codes-2026-12-04`. English version below.

**Aucune suppression automatique n'a été faite en production.** Dimitri réalise lui-même le nettoyage depuis ADMIN > GESTION.

## 1. Audit des mécanismes de suppression

| Mécanisme | Où | Protections vérifiées |
|---|---|---|
| Supprimer un élément | chaque ligne (GPSGM, observations, relevés, récoltes, variétés, fiches, analyses Eurofins, images, séries, codes produit, blocs et images de l'espace client) | contrôle des dépendances (refus motivé, code 409) ; session admin |
| Supprimer la sélection | barre de sélection de chaque table | dépendances vérifiées élément par élément ; éléments protégés conservés et listés ; **mot de passe** dès 2 éléments |
| Tout supprimer (par rubrique) | bouton « Tout supprimer » de chaque table | périmètre affiché avant confirmation (total, supprimables, protégés avec leur raison, conséquences) ; phrase exacte « je supprime tout » ; **mot de passe administrateur** ; éléments protégés jamais supprimés ; résultat affiché ; journal `suppression.totale` |
| Tout supprimer (codes d'une série) | fenêtre « Codes » d'une série | phrase + mot de passe ; codes déjà utilisés **révoqués et conservés** ; produits, récoltes, PDF et autres séries intacts |
| Remise à zéro des informations | tableau de bord Gestion | phrase « supprimer les informations » + mot de passe ; contrôle que les données n'ont pas changé depuis l'affichage ; archive exclusive préalable (`data/archives-remise-a-zero/`) ; PDF et images physiques conservés ; paramètres, plafonds et journal conservés |

**Dépendances bloquantes** (extrait) :
- un point GPSGM utilisé par une récolte ou une fiche ;
- une variété utilisée par une récolte ou une série, ou liée à un document ;
- une récolte dont des codes ont été remis ou utilisés, ou dont une fiche est publiée ;
- une fiche publiée ;
- un document lié à une fiche publiée ;
- un code ouvert ou attribué à un client.

**Une donnée n'est jamais jugée fictive d'après son nom** : la décision repose uniquement sur les liens réels.

### Anomalies trouvées et corrigées

1. **Les PDF Eurofins et images de variétés étaient effacés du disque** lors d'une suppression. La sauvegarde JSON ne les contient pas, donc la perte était irréversible.
   → Ils sont désormais **mis de côté** dans `data/sauvegardes-gestion/fichiers-supprimes/<jour>/{eurofins|images}/`, et peuvent être restaurés à la main.
2. **Il n'y avait pas de sauvegarde vérifiée juste avant une suppression** : seule existait une copie `.bak` (un seul niveau) plus une sauvegarde quotidienne.
   → Avant chaque suppression (un élément, une sélection, « Tout supprimer », codes d'une série), une copie exclusive est écrite dans `data/sauvegardes-gestion/avant-suppression/` puis **comparée par SHA-256** à l'original. Si la vérification échoue, rien n'est supprimé. Le nom de la sauvegarde est inscrit dans le journal et affiché à l'écran. Les 60 dernières sont conservées.

**Hors du périmètre** de ces boutons, et donc jamais touchés : compte administrateur, paramètres du site, traductions, SMTP, sécurité, modèles, composants graphiques, photos et vidéos du site (`public/`), produits du catalogue (`data/products.json`).

**Modules V6 et V6.1 pas encore créés** (stocks, clients, réservations, commandes, distributions, analyses organoleptiques) : rien à nettoyer aujourd'hui. Leurs boutons de suppression reprendront le même mécanisme : périmètre, dépendances, phrase, mot de passe, sauvegarde vérifiée, journal.

## 2. Tests (environnement isolé, données fictives)

`tests/gestion/suppression-v62.test.mjs` (dossier temporaire, jeu `demo`) :
1. la sauvegarde est identique octet par octet à l'état d'avant, et elle est citée dans le journal ;
2. un PDF supprimé est mis de côté ;
3. une image supprimée est mise de côté ;
4. une variété liée à une récolte est conservée par « Tout supprimer ».

Suite complète : **121/121**.

## 3. Procédure pour Dimitri (production)

1. Avant de commencer, demander une sauvegarde serveur (archive de `data/` et `private/`).
2. Se connecter à ADMIN > GESTION, jeu de données **Réel**.
3. Ordre conseillé, à cause des dépendances :
   1. Espace client : retirer les fiches publiées ;
   2. codes clients et séries ;
   3. fiches ;
   4. récoltes ;
   5. analyses Eurofins de test ;
   6. variétés ;
   7. observations et relevés ;
   8. points GPSGM.
4. Pour chaque « Tout supprimer » :
   1. lire le périmètre (total, protégés et raisons) ;
   2. saisir « je supprime tout » puis le mot de passe ;
   3. noter le nom de la sauvegarde affiché.
5. Si un élément reste « protégé », lire sa raison. Ne pas forcer : traiter d'abord la dépendance indiquée, ou garder l'élément s'il est réel.
6. Autre possibilité pour un jeu entièrement fictif : la **remise à zéro des informations** (archive complète préalable, fichiers conservés).
7. Après le nettoyage, vérifier :
   - le tableau de bord Gestion est à zéro ;
   - l'espace client refuse les anciens codes de test ;
   - les PDF supprimés sont dans `fichiers-supprimes` ;
   - le journal contient chaque opération.

État constaté le 11/12 : la production contient **0 récolte, 0 fiche et 0 code**. Les données de test se trouvent dans l'exemple local isolé, pas en production. Le nettoyage en production porte donc surtout sur d'éventuels points GPSGM, variétés ou documents saisis pendant les essais.

## 4. Après le nettoyage

En l'absence de données, les indicateurs affichent zéro. Aucune donnée fictive n'est réintroduite. Les futurs tableaux de bord V6 et V6.1 auront des états vides explicites (« Aucune demande enregistrée pour le moment »). Les tests utilisent exclusivement des dossiers temporaires ou l'exemple `archives-local/exemple-gestion`.

---

## English version

**No automatic deletion was performed in production.** Dimitri performs the cleanup himself from ADMIN > GESTION.

- **Audit:** the per-item, selection, per-table « Tout supprimer », series-code and full information-reset mechanisms were reviewed.
  - Dependency checks, the scope preview, the exact phrase « je supprime tout », the admin password and the audit log were all in place.
  - Linked items are kept, never deleted, and data is never judged fictitious from its name.
- **Two defects fixed:**
  1. Deleted Eurofins PDFs and variety images were erased from disk, and the JSON backups do not contain them. They are now moved to `data/sauvegardes-gestion/fichiers-supprimes/`.
  2. Every deletion is now preceded by an exclusive backup, verified with SHA-256. If verification fails, nothing is deleted. The backup name is logged and shown on screen.
- **Tests:** 4 new isolated tests; full suite 121/121.
- **Procedure:** server backup first, then delete in dependency order: published fiches → codes and series → fiches → harvests → documents → varieties → observations and readings → GPSGM points. Note each backup name, and never force a protected item.
- **Production status (11 Dec):** production holds 0 harvests, 0 fiches and 0 codes.
