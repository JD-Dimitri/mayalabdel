# Registre — Correctif GPSGM V5.4.34.8 (11/12/2026)

> Français d'abord ; version anglaise plus bas.

Branche : `gestion-recoltes-codes-2026-12-04`. Base : `491d69e`. Aucune fusion dans `main`. Aucun déploiement.

## Erreur constatée en production

`Uncaught ReferenceError: Field is not defined` quand l'administrateur clique sur la carte GPSGM (onglet « 1. Données GPS géo météorologiques des récoltes »).

**Cause** : la version V5.3 (`565dffc`) a ajouté dans `TerrainTab.jsx` un second formulaire, `ManualGpsForm`. Il utilisait le composant `<Field>`, qui n'existe que dans `GestionModule.jsx` et n'est transmis à `TerrainTab` que par la propriété `ui`. Un clic sur la carte crée un point en mode création : ce formulaire s'affiche, et React plante. ESLint le signalait déjà (`react/jsx-no-undef`, 8 erreurs).

## Anomalies traitées

Les fiches d'origine MAYA-BUG-015 à 023 ne figurent pas dans le dépôt. Les numéros ci-dessous ont donc été attribués à partir des anomalies constatées pendant l'audit. Si les fiches d'origine existent ailleurs, il faudra les rapprocher de ce tableau.

| N° | Anomalie | Correction | Test |
|---|---|---|---|
| MAYA-BUG-015 | `Field is not defined` au clic sur la carte | Formulaire fautif retiré ; un seul formulaire (`GpsgmPointForm`), qui reçoit `Field` | ESLint `jsx-no-undef`/`no-undef` dans `gpsgm.test.mjs` ; navigateur |
| MAYA-BUG-016 | Deux formulaires pour le même point (dont un placé sous le tableau, loin de la carte) | Un seul formulaire, placé juste sous la carte | source + navigateur |
| MAYA-BUG-017 | Seconde carte (`StaticMapImage`, iframe Google en double) | Retirée : seule la carte GPSGM (Google + calque Windy) subsiste | source + navigateur |
| MAYA-BUG-018 | Coordonnées égales à 0 masquées ou refusées (`altitude && …`, `!v.lat`) | Contrôle `checkPoint` : 0 accepté, champ vide refusé, virgule acceptée | unitaire + serveur |
| MAYA-BUG-019 | Repère hors du cadre après une saisie manuelle | La carte se recentre si le repère sort du cadre (le zoom est conservé) | navigateur |
| MAYA-BUG-020 | Données imbriquées du rucher : clés pointées (`apiary.displayName`) écrites à plat, objets partagés, valeurs nulles | `editablePoint` : copie des objets `apiary` et `geo`, valeurs nulles remplacées par une chaîne vide, mode de publication normalisé | unitaire + serveur |
| MAYA-BUG-021 | Publication exacte proposée sans confirmation (le serveur la ramenait en silence au point approché) | Refus à l'écran si la case n'est pas cochée, puis confirmation explicite ; le serveur reste l'arbitre | unitaire + serveur + navigateur |
| MAYA-BUG-022 | Erreur d'API affichée seulement en haut de page ; modifications perdues en changeant d'onglet ou en fermant la page | Message sous la carte (saisie conservée) ; confirmation avant de changer d'onglet ; alerte `beforeunload` | navigateur (erreur 500 simulée) |
| MAYA-BUG-023 | Suppression : météo figée d'une récolte non comptée comme dépendance ; l'ancienne action `deleteHarvestSite` ne vérifiait que `siteId` | Dépendance `gpsgmWeather` ajoutée au plan de suppression ; `deleteHarvestSite` applique le même plan | serveur |

## Fichiers modifiés

- `src/app/admin/gestion/TerrainTab.jsx` : état unique `point`, enregistrement sous la carte, contrôles, protections.
- `src/app/admin/gestion/gpsgmPoint.mjs` (nouveau) : fonctions pures (`parseCoord`, `emptyPoint`, `editablePoint`, `checkPoint`, `needsExactConfirm`).
- `src/app/admin/gestion/HarvestFlow.jsx` : recentrage sur le repère ; « masqué » insécable à 320 px.
- `src/app/admin/gestion/GestionModule.jsx` : `run(…, onError)`, garde de changement d'onglet, champs obligatoires en extra-gras et soulignés.
- `src/lib/gestion/service.mjs` : dépendances de suppression d'un point.
- `tests/gestion/gpsgm.test.mjs` (nouveau) : 7 tests de non-régression.

**Conservé** :
- Google (satellite, relief, plan), calque Windy avec opacité, zoom (molette, pincement, + / −, clavier), déplacement, navigation libre, observations météo.
- `PointCapture.jsx` est inchangé. Seuls `reliefText` et `climateText` y sont encore utilisés : le panneau `WeatherCapture` à deux cartes n'est affiché par aucun onglet, il ne crée donc pas de doublon visible.

## Tests réellement exécutés (11/12/2026)

- `npm run test:gestion` : 33/33.
- `gpsgm.test.mjs` : 7/7.
- reset + client-secret : 6/6.
- surveillance : 2/2.
- auth : 14/14.
- maintenance : 40/40.
- ESLint (module Gestion) : 0 erreur `jsx-no-undef`. Restent 2 erreurs antérieures, hors du correctif : un `setState` dans un effet, et un lien `<a>` vers `/admin/` dans `page.jsx`.
- Navigateur (Playwright, serveur local isolé) : **33/33**. Conditions de la recette :
  - données Gestion, session et identifiants dans un dossier temporaire ;
  - aucune donnée réelle utilisée.
  - Parcours vérifié :
    - clic sur la carte et point généré ;
    - aucune erreur JavaScript ;
    - un seul formulaire et une seule carte ;
    - « Enregistrer » sous la carte ;
    - champs éditables sur fond blanc, consultation sur fond noir ;
    - saisie manuelle qui déplace le repère ;
    - latitude invalide refusée ;
    - publication exacte refusée sans validation ;
    - erreur 500 simulée ;
    - enregistrement, réouverture et modification ;
    - garde du changement d'onglet ;
    - suppression ;
    - zoom et opacité Windy ;
    - toucher sur mobile ;
    - aucun débordement de 320 à 1920 px (9 largeurs).
- Build Next.js complet (`--webpack`) : réussi.

## Restant

- Recette par le propriétaire sur ses propres données, après déploiement autorisé.
- Déploiement : non fait. Il attend une autorisation explicite.

---

# Register — GPSGM fix V5.4.34.8 (11/12/2026)

- **Root cause:** in V5.3, `TerrainTab.jsx` gained a second form, `ManualGpsForm`, which used `<Field>` outside its scope. Clicking the map crashed React with `ReferenceError: Field is not defined`.
- **Fix:**
  - one map, one form (`GpsgmPointForm`) and one `point` state;
  - the Save bar sits directly under the map;
  - the static second map and the duplicate form were removed.
- **Behaviour now:**
  - zero coordinates are accepted, and nested apiary data is copied safely;
  - exact publication needs the checkbox plus an explicit confirmation;
  - API errors are shown under the map;
  - unsaved changes are guarded on tab switch and page unload;
  - deleting a point also checks the frozen harvest weather.
- **Bug numbers:** MAYA-BUG-015 to 023 were assigned during this audit, because the original tickets are not in the repository.
- **Tests run:**
  - unit and server suites all green: gestion 33/33, GPSGM 7/7, others green;
  - browser checks 33/33 on an isolated local server, from 320 to 1920 px;
  - full webpack build OK.
- **Not done:** no deployment, no merge into `main`.
