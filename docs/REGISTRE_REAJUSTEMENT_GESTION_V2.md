# Registre — Réajustement global du module Gestion (référentiel V2)

Mis à jour le 08/12/2026, branche `gestion-recoltes-codes-2026-12-04`. Version anglaise : [plus bas](#english-version).
Complète [REGISTRE_DEMANDES_GESTION.md](REGISTRE_DEMANDES_GESTION.md) (demandes MAY-01 à MAY-28), qui reste valable.

Aucune mise en production. Aucune donnée réelle modifiée. Les tests ont été faits sur des données fictives, dans un dossier temporaire.

## 1. Parcours retenu

Le propriétaire arrive sur le **tableau des récoltes**. Il crée une récolte ou en reprend une en brouillon.
Le parcours suit ensuite les sections numérotées du design de référence (maya_contact.jpg, styles `pcms-*` du formulaire produit) :

1. Récolte.
2. Variétés de miel.
3. Carte GPSGM et météo de la récolte.
4. Fiches de miel.
5. Codes clients.
6. Envoi vers l'espace client.

Tout est saisi à la main : aucune API météo ni relief n'est requise.

## 2. Matrice différentielle

Légende des états :
- **EXISTANT CONFORME** : déjà en place, gardé tel quel.
- **À MODIFIER**, **À SIMPLIFIER**, **À IMPLÉMENTER** : état avant l'intervention.
- **TESTÉ** : vérifié par un test automatisé exécuté le 08/12.
- **VALIDÉ** : confirmé par le propriétaire.

La validation par le propriétaire reste à faire pour toutes les lignes.

| Id | Demande | État initial | Réalisé | Fichiers | Tests | État |
|---|---|---|---|---|---|---|
| V2-02 | Design de maya_contact.jpg | À MODIFIER (barre de 9 onglets, onglet météo automatique en premier) | Entrée directe sur le tableau des récoltes, sections numérotées `pcms-panel`, bouton « ← Retour » fixe. Onglets secondaires gardés (Espace client, Codes, Analyses, Variétés, Tableau de bord, Historique, Paramètres) et masqués pendant la saisie d'une récolte | GestionModule.jsx, HarvestFlow.jsx | build ; capture admin non faite (voir B3) | EN COURS |
| V2-04 | Tableau principal des récoltes | À IMPLÉMENTER | Colonnes : année, ordre, bocaux, variétés, fiches, codes, publication, état. Boutons Créer / Ouvrir / Reprendre | HarvestFlow.jsx | build | EN COURS |
| V2-05 | Informations de la récolte | À SIMPLIFIER | Année, ordre sans limite arbitraire (99 → 999), bocaux, date, période, poids, miel brut, ruches visitées et productives, observations | HarvestFlow.jsx, service.mjs | T01-T04 | TESTÉ |
| V2-06 | Variétés | À MODIFIER | Le nombre de variétés génère les blocs. Par bloc : nom, nom scientifique (jamais inventé), origine botanique, bocaux, poids, point GPSGM, informations complémentaires | HarvestFlow.jsx, service.mjs | T05-T07 | TESTÉ |
| V2-07 | Répartition stricte des bocaux | EXISTANT, à compléter | Affichage en direct : récoltés, attribués, restant, dépassement. Blocage côté navigateur et côté serveur. Brouillon toujours possible | HarvestFlow.jsx, service.mjs | T08-T13 | TESTÉ |
| V2-08/09 | Une seule carte GPSGM | À SIMPLIFIER (2 cartes côte à côte) | Une carte Google Maps (satellite, relief, plan), zoom 3 à 18, déplacement, captage par clic. Calque météo Windy superposé, opacité réglable (zoom ≤ 11). Les points sont cliquables | HarvestFlow.jsx | build ; capture admin non faite (B3) | EN COURS |
| V2-10 | Informations géographiques et d'accès | EXISTANT CONFORME (fiche rucher MAY-07/08/09) | Réutilisée dans la fiche du point GPSGM | HarvestFlow.jsx (ApiarySheet) | tests MAY-07 | TESTÉ |
| V2-11 | Relief manuel | À MODIFIER (calcul automatique) | Type de terrain, pente, versant, distance à la mer, description, UNESCO. L'analyse automatique n'est plus appelée par le parcours | service.mjs (`cleanGeo`) | T14-T17 | TESTÉ |
| V2-12 | Météo manuelle, par récolte | À MODIFIER (API Open-Meteo, attachée au relevé) | Conditions, saison, température, humidité, précipitations, ensoleillement, vent, particularités, observations. Stockée dans `harvest.gpsgmWeather[pointId]` : une nouvelle récolte n'écrase pas l'ancienne | service.mjs, HarvestFlow.jsx | T16, T18 | TESTÉ |
| V2-13 | Dépendances devenues inutiles | — | Plus appelés par le parcours : WeatherCapture, PointCapture, `/api/admin/gestion/terrain` (analyse), `/api/admin/gestion/weather`. Rien n'est supprimé (voir §4) | — | — | DOCUMENTÉ |
| V2-14 | GÉNÉRER LA FICHE / LES FICHES | À IMPLÉMENTER | Une variété d'une récolte = une fiche. Pas de doublon. Les compléments déjà saisis sont conservés. Rien n'est publié automatiquement | service.mjs (`generateFiches`) | T21-T23 | TESTÉ |
| V2-15/16 | Contenu et gestion des fiches | À IMPLÉMENTER | Collection, essence, essence du coffret, origine, millésime, description, caractéristiques, informations botaniques et complémentaires (traduits automatiquement en 5 langues). Images, PDF, point GPSGM. États : Brouillon, Générée, À compléter, Publiée, Dépubliée | HarvestFlow.jsx, service.mjs (`updateFiche`) | T24, T37 | TESTÉ |
| V2-17 | Une analyse Eurofins par fiche | EXISTANT (import, lecture, validation), association à faire | Import depuis la fiche, rattaché à sa ligne de production. Consultation, remplacement versionné, lecture et validation des résultats (`ReportResults`, inchangé) | HarvestFlow.jsx | T26-T27, T47 | TESTÉ |
| V2-18 | GÉNÉRER LES CODES, allumé après les fiches | À IMPLÉMENTER | Bouton visible mais inactif tant qu'il n'y a pas de fiche ; doré et actif ensuite. Le serveur refuse aussi sans fiche. Moteur de codes inchangé | HarvestFlow.jsx, service.mjs (`generateFicheCodes`) | T29-T31 | TESTÉ |
| V2-19 | Format 001-049/312 | EXISTANT CONFORME | Plages 001-049, 050-137, 138-312/312 vérifiées, sans doublon. Codes définitifs jamais régénérés | — | T32-T34 | TESTÉ |
| V2-20 | Envoi vers l'espace client | À IMPLÉMENTER | Sélection une, plusieurs ou toutes. Confirmation. Retrait sans suppression. **Un code ne reçoit que la fiche de son miel** | service.mjs (`publishFiches`, `publicFiches`) | T35-T37, T45 | TESTÉ |
| V2-21 | Espace client administrable | EXISTANT, régression locale corrigée | Le bouton « Modifier l'espace » était masqué à l'administrateur par une modification locale : il est rétabli. Aperçu administrateur sans code (`?apercu=1`) et aperçu d'un code donné, sans utilisation comptée. Refusés sans session admin (403) | ClientSpaceAdmin.jsx, route client, page client | T40, T48 | TESTÉ (sauf l'affichage connecté, B3) |
| V2-22 | Authentification client par code | EXISTANT CONFORME | Inchangée : session signée commune aux langues, 6 mois, limites de tentatives | — | T41-T43, T57-T58, T63 | TESTÉ |
| V2-23 | Accès Eurofins = espace client complet | À MODIFIER (vue réduite séparée) | Le code ouvre la même session signée, puis redirige vers l'espace client dans la langue courante. Pas de second système d'accès | route eurofins/verify, page Eurofins | T44 | TESTÉ |
| V2-24/25/26 | Une seule carte Google Maps et boutons LIEU DE RÉCOLTE | À IMPLÉMENTER | Une iframe Google Maps (intégration gratuite, sans clé). Boutons Monde, Océan Indien, La Réunion, Patrimoine mondial. Chaque bouton « Lieu de récolte » recentre la même carte, avec marqueur, et y fait défiler la page | page client | T49-T53, T55 | TESTÉ (sauf T56, B1) |
| V2-27 | Confidentialité des ruchers | À MODIFIER | Point exact interne ; point publiable approché à 0,01° (~1 km) par défaut ; point exact seulement après validation cochée ; aucun point si « none ». Filtrage côté serveur | service.mjs (`publicPoint`) | T54 (API et page) | TESTÉ |
| V2-29 | Responsive | — | Espace client à 390 et 1440 px : 0 px de débordement. Gestion : non mesurée (B3) | — | T65 partiel, T66 | EN COURS |

## 3. Tests exécutés le 08/12/2026

- `npm run test:gestion` : **29/29**, dont 3 nouveaux tests V2 (récolte et brouillon ; GPSGM ; fiches, codes, publication, confidentialité, aperçu).
- `npm run test:surveillance` : 2/2.
- Lint des fichiers modifiés : 0 erreur. Deux erreurs de lint existaient déjà dans ProduitsGestion.tsx et page.jsx : non traitées.
- Build de production (`next build --webpack`) : réussi.
- Navigateur (Playwright, build de production, données fictives dans un dossier temporaire) : **26/26** à 390 et 1440 px. Points vérifiés :
  - sans code, puis code invalide : refus ;
  - code valide : seule la fiche du miel est affichée, avec son PDF ;
  - une seule carte ; le bouton Lieu de récolte la recentre ;
  - aucune coordonnée exacte dans la page ;
  - FR → EN et FR → AR sans ressaisie du code ;
  - aucune erreur JavaScript, aucun débordement ;
  - accès Eurofins → espace client complet ;
  - aperçus administrateur refusés sans session (403) ;
  - /admin/gestion redirige vers la connexion (307).
- Non exécutés :
  - écrans d'administration connectés (B3) ;
  - T19 et T20 en navigateur ;
  - T56 (B1) ;
  - largeurs 360, 430, 768, 1024 et 1920 px ;
  - téléphone réel.

## 4. Composants devenus facultatifs (non supprimés)

- `WeatherCapture` (onglet « 1. Données terrestres ») et `PointCapture` (deux cartes) : plus affichés. Fichiers conservés ; PointCapture.jsx porte aussi des modifications locales non commitées d'une autre intervention.
- Routes `/api/admin/gestion/terrain` (analyse de relief et de climat) et `/api/admin/gestion/weather` (Open-Meteo) : plus appelées par le parcours. Conservées pour les données historiques ; leur suppression demande votre accord.
- Assistant « Description des récoltes » (`createHarvestWithCodes`) : plus affiché. L'action serveur et ses tests sont conservés.

## 5. Blocages

- **B1 — Limites officielles UNESCO.** La carte client gratuite (iframe) ne peut pas tracer de polygone. Le bouton « Patrimoine mondial » centre la carte sur le bien. La page indique que les limites officielles ne sont pas tracées et renvoie vers la carte officielle de l'UNESCO (whc.unesco.org/fr/list/1317). Pour tracer ces limites, il faudrait deux choses :
  - les données géographiques officielles du bien (UNESCO / Parc national) ;
  - l'API JavaScript Google Maps, avec une clé et une facturation possible.

  Aucune dépense n'est engagée sans votre accord.
- **B2 — E-mails.** Inchangé depuis le registre MAY (B2).
- **B3 — Tests des écrans d'administration.** Ces tests demandent une session administrateur. Je n'ai ni lu les identifiants ni fabriqué de session, et je n'ai pas modifié `data/admin-session.json`. Merci de vérifier vous-même /admin/gestion connecté, ou d'autoriser une méthode de test.

## 6. Décisions à valider

1. **Point montré au client** : approché (~1 km) par défaut, exact seulement sur validation. Le texte du 08/12 demandait « le point GPS du lieu de récolte » ; le référentiel V2 (§27) demande sa protection. La version actuelle applique le §27.
2. **Images** : les images restent attachées au miel (variété). Elles sont donc partagées par toutes les récoltes de ce miel. Faut-il des images propres à chaque fiche ?
3. **Codes identiques dans deux récoltes** (D2) : le mécanisme existant (le client choisit sa récolte) est conservé. Aucune modification du système de codes.
4. **Téléchargement des PDF** : `allowDownload` est passé à « activé » par défaut dans une modification locale non commitée d'une autre intervention (store.mjs). Elle est conservée telle quelle : à confirmer (D6).

## 7. Modifications locales préexistantes (autres interventions)

- **Corrigées**, parce qu'elles empêchaient le module de fonctionner :
  - dans GestionModule.jsx, des références à des fonctions inexistantes (`CodesList`, `setSnapSeries`…) ;
  - le rechargement des données avait été retiré.
- **Rétablie** : ClientSpaceAdmin.jsx masquait « Modifier l'espace » à l'administrateur, contrairement au §21.
- **Laissées en l'état et non commitées** : `admin-auth.js` et `api/admin/login` (session administrateur exclusive), `PointCapture.jsx`, `data/products.json`.

---

<a id="english-version"></a>
# Register — Global readjustment of the Gestion module (V2 reference)

Updated 08/12/2026, branch `gestion-recoltes-codes-2026-12-04`. No production deployment. No real data changed.

## Workflow

The owner lands on the **harvest table**. They create a harvest or resume a draft. The workflow then follows the numbered sections of the reference design:

1. Harvest.
2. Honey varieties, with a strict jar split.
3. Single GPSGM map, with hand-entered weather per harvest and hand-entered relief per point.
4. Honey sheets: one per variety, never duplicated, owner edits kept.
5. Client codes: the button stays inactive until sheets exist (also refused server-side); official `001-049/312` engine unchanged.
6. Sending selected sheets to the client area.

## Key rules

- A client code only receives the sheet of its own honey.
- The published point is approximate (~1 km) unless the exact point is explicitly confirmed. This is filtered server-side.
- Eurofins access opens the same signed client session, then redirects to the full client area.
- The client area has a single Google Maps embed (free, no key). The World, Indian Ocean, Réunion and World Heritage buttons, and every "Harvest site" button, control that same map.
- Administrator previews (all published sheets, or a given code) count no code use. They are refused without an admin session.

## Tests run on 08/12/2026

- Business tests: 29/29. Surveillance tests: 2/2. Lint of changed files: clean. Production build: OK.
- Browser journey: 26/26 at 390 and 1440 px, on fictitious data in a temporary folder.
- Not run: signed-in admin screens (B3), the official UNESCO boundary (B1), the other widths, a real phone.

## Blockers

- **B1**: drawing the official UNESCO boundary needs official geodata plus a paid-tier Google Maps JavaScript key.
- **B2**: e-mails, unchanged.
- **B3**: admin screens could not be browser-tested without an admin session. No credentials were read and no session was forged.

## Decisions to validate

1. Exact vs approximate published point.
2. Images per honey or per sheet.
3. Identical codes across harvests (D2).
4. PDF download enabled by default (D6).
