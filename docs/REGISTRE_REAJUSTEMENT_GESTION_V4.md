# Registre de réajustement — Gestion V4 (08/12/2026)

> Version française d'abord ; version anglaise plus bas (*English version below*).

Branche de travail : `gestion-recoltes-codes-2026-12-04`. Le travail part du commit V2 `79462e7` : aucun commit ni registre V3 n'existait. Aucune fusion dans `main`, aucun déploiement, aucun push sans autorisation.

## 1. Audit différentiel (avant modification)

| Point V4 | État trouvé | Action |
|---|---|---|
| Navigation Gestion | 8 onglets (Récoltes, Espace client, Codes, Analyses, Variétés, Tableau de bord, Historique, Paramètres) et un bouton « Ouvrir l'espace client » | Remplacée par 5 onglets |
| Historique / Paramètres / Espace client | Dans Gestion | Déplacés dans l'administration |
| Champs de formulaire | Fond transparent, texte blanc | Fond blanc, texte noir, à portée limitée |
| Bogue « 1 → 4 donne 14 » | Confirmé dans `HarvestFlow.jsx` | Corrigé |
| Suppressions | Partielles (lieu, relevé, ligne, image), sans « Tout supprimer » | Généralisées, avec contrôle des dépendances |
| Météo | Saisie à la main dans la récolte | Observations datées (entités) ; choix explicite |
| Point GPSGM | Relief, fiche rucher, publication protégée | Conservé ; champs GPS et accès ajoutés |
| Codes 001-049/312, carte client, session Eurofins | Conformes | Inchangés |

## 2. Navigation

- **Gestion** comprend uniquement : Tableau de bord, 1. Données terrestres, 2. Descriptions des récoltes, 3. Variétés de miels, 4. Analyses Eurofins.
- **Administration** :
  - `/admin/historique` (avec recherche) ;
  - `/admin/parametres` ;
  - `/admin/espace-client` (accueil, images, envoi aux clients).
  - Mêmes fonctions et mêmes données. Session administrateur exigée (sinon redirection vers la connexion).
  - Liens ajoutés au tableau de bord d'administration.
- **Redirections des anciens liens** :
  - `?onglet=recoltes` et `?onglet=codes` ouvrent l'onglet 2 ;
  - `?onglet=historique`, `?onglet=parametres` et `?onglet=espace` mènent aux pages d'administration.
  - Le lien « Modifier l'espace » de l'espace client pointe vers `/admin/espace-client`.
- La **publication des fiches** reste dans le parcours (onglet 2, section 4).
- La **vue détaillée des codes par année** reste accessible en bas de l'onglet 2.

## 3. Champs de formulaire

- Fond blanc, texte et curseur noirs, bordure visible, texte indicatif `#595959`, options blanc sur noir, `color-scheme: light`.
- Portée : classe `.gm-root` (Gestion et pages d'administration reprises). Les pages publiques ne sont pas touchées.
- Cases à cocher, curseurs et sélection de fichiers sont exclus.
- Listes déroulantes : largeur limitée à 100 % et texte tronqué, ce qui supprime les débordements.

## 4. Champs numériques — cause du « 14 »

L'ancien champ `type="number"` était lié à `varieties.length`. Une saisie vide était aussitôt remplacée par 1 (`Number("") || 1`) : effacer « 1 » laissait « 1 », et taper 4 donnait « 14 ».

Correction :
- un brouillon texte, librement modifiable et temporairement vide ;
- appliqué à la sortie du champ ou sur Entrée, et borné entre 1 et 60 ;
- confirmation avant de retirer des variétés déjà renseignées ;
- bouton « Retirer » sur chaque variété.

Les autres champs numériques étaient déjà en texte libre, avec validation à l'enregistrement par le serveur.

## 5. Suppressions

Chaque table métier a « Supprimer » et « Tout supprimer » : points GPSGM, observations météo, anciens relevés automatiques, récoltes, fiches, variétés (toutes ou archivées seulement), images, analyses/PDF.

**Plan de suppression (lecture seule).** L'action `planDeletion` liste ce qui serait supprimé et ce qui bloque.

**Protections :**
- **Récolte** : protégée si un code client a été remis, utilisé ou ouvert à l'espace client, si un code d'accès a servi, ou si une fiche est publiée. Sinon, suppression en cascade : lignes, fiches, séries, codes, associations. Les PDF restent dans « Analyses » et les relevés sont détachés.
- **Variété** : refusée si elle est utilisée par une récolte ou des codes ; il faut l'archiver.
- **Fiche** : refusée si elle est publiée.
- **PDF** : refusé s'il est visible par des clients. Toutes ses versions sont effacées du stockage privé ; un fichier partagé est signalé.
- **Point GPSGM** : refusé s'il est utilisé par une récolte ou une fiche, ou si l'une de ses observations a été choisie. Sinon, il est supprimé avec ses observations (aucune donnée orpheline).
- **Observation** : refusée si une récolte l'a choisie.

**« Tout supprimer » :**
- affiche le comptage, les conséquences et les éléments protégés ;
- exige la phrase exacte « je supprime tout » **et** le mot de passe administrateur, vérifiés par le serveur (`PASSWORD_ACTIONS`) ;
- conserve et liste les éléments protégés.

Toute suppression est journalisée dans l'historique.

L'agent n'a supprimé aucune donnée réelle : les fonctions sont livrées, leur usage appartient au propriétaire.

## 6. Données terrestres (GPSGM)

- **Carte unique** : géographie Google et calque météo Windy, avec le même centre et le même zoom. Un clic = un point.
- **Limite documentée** : en navigation libre, la carte Google se déplace seule (aucune API gratuite de synchronisation). Le calque Windy est alors masqué, pour ne jamais montrer deux vues décalées. Windy plafonne au zoom 11.
- **Trois ensembles par point :**
  - **GPS** : latitude et longitude modifiables (le repère suit la saisie), nom du point, nom du rucher, commune, secteur, lieu-dit, informations internes.
  - **Géologie** : relief, forêt et environnement, chemins et accès. Nouveaux champs : à pied, voiture, hélicoptère, type, état et description du chemin, difficultés, durée, observations. Ces champs sont **internes** et ne sont jamais transmis au client.
  - **Observations météo** : entités datées. Champs : date, heure, période, conditions, °C, %, mm, ensoleillement, vent en km/h, direction, intensité, saison, description. Modifiables et supprimables.
- **Choix explicite dans la récolte** (onglet 2, section 3), sans association automatique par année. Une copie datée est figée dans la récolte : modifier l'observation ne réécrit pas l'historique. L'observation se modifie ou se retire à tout moment, même après les codes.

## 7. Tableau de bord

Indicateurs cliquables :
- points GPSGM, récoltes, variétés, fiches, analyses, codes, fiches publiées ;
- éléments incomplets ;
- actions en attente : récoltes sans codes, fiches prêtes non publiées, résultats d'analyse non vérifiés.

## 8. Tests exécutés

| Contrôle | Résultat |
|---|---|
| `test:gestion` (tests métier, dont le nouveau test V4 : observations, dépendances, cascade, phrase de confirmation, journalisation) | 30/30 |
| Lint des fichiers modifiés | Propre (des erreurs anciennes demeurent dans d'autres fichiers) |
| `npm run build` | OK |
| Navigateur, espace client (données fictives, serveur isolé) | 26/26 |
| Débordement horizontal à 360, 390, 430, 768, 1024, 1440, 1920 px | 0 px |
| `/admin/historique`, `/admin/parametres`, `/admin/espace-client` sans session | Redirection vers la connexion (307) |
| `planDeletion`, `deleteItem`, `deleteAll` sans session | 401 |

## 9. Bloquants et reste à faire

- **B3 — écrans d'administration non testés dans un navigateur.** Aucune session administrateur n'a été fabriquée. Une connexion d'essai pourrait de plus fermer la session réelle du propriétaire (exclusion mutuelle des sessions). Le propriétaire doit se connecter et vérifier : onglets, champs blancs, « 1 → 4 », suppressions, carte et captures.
- Les **26 captures d'écran demandées** côté administration dépendent de B3. Les captures de l'espace client sont produites localement, hors dépôt.
- **Filtre des données de test** : facultatif. La bascule « Espace démo » existe mais reste masquée (`SHOW_DEMO`).
- **Limites officielles UNESCO** et **e-mails** : inchangés depuis la V2 (B1, B2).
- **Push** : non effectué, en l'absence d'autorisation permanente confirmée.

---

# Adjustment register — Gestion V4 (2026-12-08)

Working branch: `gestion-recoltes-codes-2026-12-04`. Work starts from V2 commit `79462e7`; no V3 commit or register existed. No merge into `main`, no deployment, no push without authorization.

## 1. Gap audit (before any change)

| V4 item | State found | Action |
|---|---|---|
| Gestion navigation | 8 tabs plus an "Open client area" button | Replaced by 5 tabs |
| History / Settings / Client area | Inside Gestion | Moved to the admin area |
| Form fields | Transparent background, white text | White background, black text, scoped |
| "1 → 4 gives 14" bug | Confirmed in `HarvestFlow.jsx` | Fixed |
| Deletion | Partial, no "Delete all" | Generalized, with dependency checks |
| Weather | Typed into the harvest | Dated observations (entities), chosen explicitly |
| GPSGM point | Relief, apiary sheet, protected publication | Kept; GPS and access fields added |
| 001-049/312 codes, client map, Eurofins session | Compliant | Unchanged |

## 2. Navigation

- **Gestion** has only: Dashboard, 1. Terrestrial data, 2. Harvest descriptions, 3. Honey varieties, 4. Eurofins analyses.
- **Admin area**:
  - `/admin/historique` (with search);
  - `/admin/parametres`;
  - `/admin/espace-client`.
  - Same functions and data. An admin session is required (otherwise redirect to login).
  - Links added to the admin dashboard.
- **Old links are redirected.** `?onglet=recoltes` and `?onglet=codes` open tab 2; the history, settings and client-area links go to the admin pages.
- **Sheet publication** stays in the workflow (tab 2, section 4).
- The **per-year code view** remains at the bottom of tab 2.

## 3. Form fields

- White background, black text and caret, visible border, `#595959` placeholders, light colour scheme.
- Scoped to `.gm-root`; public pages are untouched.
- Checkboxes, sliders and file pickers are excluded.
- Selects are capped at 100 % width and their text is truncated.

## 4. Numeric fields — cause of "14"

The old `type="number"` field was bound to `varieties.length`. An empty value was immediately replaced by 1 (`Number("") || 1`), so clearing "1" left "1" and typing 4 gave "14".

Fix:
- a free text draft that can be temporarily empty;
- applied on blur or Enter, clamped between 1 and 60;
- confirmation before dropping varieties that already hold data.

## 5. Deletion

Every business table has "Delete" and "Delete all". A read-only `planDeletion` lists what would be deleted and what blocks.

**Protections:**
- **Harvest**: protected when a client code has been distributed, used or opened, when an access code has been used, or when a sheet is published. Otherwise it is deleted in cascade.
- **Variety**: blocked while used; archive it instead.
- **Sheet**: blocked while published.
- **PDF**: blocked while visible to clients; all versions are erased.
- **GPSGM point**: blocked while used; otherwise deleted with its observations.
- **Observation**: blocked while a harvest has chosen it.

**"Delete all":**
- shows the count, consequences and protected items;
- requires the exact phrase "je supprime tout" **and** the admin password, both checked server-side;
- keeps protected items.

Everything is logged to the history. The agent deleted no real data.

## 6. Terrestrial data (GPSGM)

- **One map**: Google geography plus a Windy weather layer, sharing centre and zoom. One click = one point.
- **Documented limit**: in free navigation the Google map pans on its own (no free sync API), so the Windy layer is hidden. Windy stops at zoom 11.
- **Three data sets per point:**
  - **GPS**: editable lat/lon (the marker follows), names, commune, sector, locality.
  - **Geology**: relief, forest and environment, access details. The access details are internal and never sent to clients.
  - **Weather observations**: dated, editable and deletable.
- **Explicit choice in the harvest.** A frozen dated copy keeps the history intact.

## 7. Dashboard

Clickable indicators:
- GPSGM points, harvests, varieties, sheets, analyses, codes, published sheets;
- incomplete items;
- pending actions.

## 8. Tests run

- Business tests: 30/30.
- Lint: clean on changed files.
- Build: OK.
- Client browser tests: 26/26.
- No horizontal overflow at 7 widths.
- New admin pages redirect to login without a session (307).
- Deletion endpoints return 401 without a session.

## 9. Blockers

- **B3 — admin screens not tested in a browser.** No admin session was forged, and a test login could close the owner's real session (mutual exclusion). The owner must log in and check.
- **Admin screenshots** depend on B3.
- **Test-data filter**: optional.
- **B1 / B2**: unchanged.
- **Push**: not done.
