# Module /gestion — récoltes, références et codes clients

État au 05/12/2026 — branche `gestion-recoltes-codes-2026-12-04` (contient aussi la finalisation). **DÉPLOYÉ en production le 05/12/2026** (build o2switch 138/138, sauvegarde préalable `~/backups/maya-front-next_AVANT_GESTION_*`). `main` non fusionnée.

## Décisions
| # | Sujet | État |
|---|---|---|
| 1 | Syntaxe de la référence | **VALIDÉE (Abdel, 05/12)** : référence courte `TR001-089/345` (`{VARIETE}{NUM:3}-{TOTAL_VARIETE:3}/{TOTAL_RECOLTE:3}`). Année et numéro de récolte tenus dans le back-office, pas dans le code. |
| 1b | Présentation /gestion | **VALIDÉE** : tableau groupé `Année` > `N° de récolte (ordre)` > liste des codes de la récolte en dessous. |
| 2 | Numéro de récolte commun ou par variété | En attente |
| 3 | Rattachement des 345 produits (année / récolte) | En attente |
| 4-7 | Format, périmètre, usage, parcours du code client | En attente (architecture configurable prête) |
| 8 | Téléchargement des PDF | En attente (consultation seule par défaut) |
| 9-10 | Références imprimées / politique de révocation | Règles de sécurité posées (jamais de renumérotation silencieuse) |

## Réalisé (code dans `frontend/maya-front-next/src/lib/gestion/`)
- `calc.mjs` : durées (08:30→11:38 = 3 h 08), statistiques de production, % en nombre et en masse, aucune division par zéro.
- `referenceFormat.mjs` : générateur centralisé paramétrable, largeur auto (> 999 sans troncature), détection de doublons.
- `clientCodes.mjs` : codes secrets (crypto.randomInt, 60 bits par défaut), stockés en empreinte HMAC-SHA256, indice de 4 caractères.
- `store.mjs` : JSON atomique (tmp + rename), file d'attente, `.bak` + instantané quotidien, jeux « réel » et « démo » séparés.
- `service.mjs` : années, variétés, récoltes (météo, horaires, provenance), lignes de production, séries provisoires/définitives, réédition sans renumérotation des produits distribués, codes clients (émission, réinitialisation, suppression protégée « je supprime tout » + mot de passe, révocation), documents PDF privés versionnés et liés explicitement à récolte/variété/série/produit, vérification publique du code, historique.
- Unicité des références : par récolte (conséquence de la décision 1).

## Réalisé ensuite (05/12)
- API admin `/api/admin/gestion` (+ documents, file, export CSV), garde session + origine, mot de passe pour les actions destructives.
- Interface : tableau de bord, années > récoltes > codes, variétés, modale des codes, analyses, historique, paramètres, onglet Produits existant.
- Parcours public par code client sur `/acces-analyses-eurofins` (6 langues), limitation des tentatives, retour vers /admin/gestion après connexion.
- Tests : `npm run test:gestion` (10/10) ; E2E local OK.

## Formulaire de récolte (demande d'Abdel, 05/12)
- Sous chaque récolte du tableau (Année > N° de récolte) : un formulaire « RÉCOLTE — 2026 · 1re récolte (N° 1) » avec le détail de la récolte (date, horaires, durée, météo), le champ **NOMBRE DE PRODUITS RÉCOLTÉS (/xxx)**, puis le nombre de produits de chaque variété.
- Si la somme des variétés ne correspond pas au nombre récolté, la génération est bloquée.
- Bouton **GÉNÉRER LES CODES** : génère les codes de cette année et de cette récolte uniquement (action `generateHarvest`). La liste complète des codes s'affiche sous le formulaire, par variété.
- Codes provisoires tant que le format n'est pas validé ; une fois les codes définitifs, les quantités ne sont plus modifiables depuis le formulaire (réédition via « Gérer les codes »).
- Tests : 11/11.

- 06/12 : bouton « Modifier la récolte » (date, horaires, météo, température, humidité, intitulé ; numéro figé dès qu'il existe des codes définitifs), bouton « Remplacer le PDF » dans Analyses Eurofins (nouvelle version, l'ancienne est conservée), tableau des récoltes lisible sur mobile (blocs empilés, sans défilement horizontal).

## Assistant de saisie et demandes d'Abdel (06/12)
- **Assistant pas à pas** en haut de l'onglet Récoltes : `Année (liste) | N° de récolte | nombre de produits récoltés | poids` → Valider → nombre de variétés → pour chaque variété : nom (+ nombre de produits, + nom scientifique facultatif) → Valider → « Fin ? o/n » → **codes générés** sous « 2026 | 2e récolte ». Le code reste `TR001-089/345` : l'année et le N° de récolte ne figurent que dans le tableau. Action serveur `createHarvestWithCodes` (une seule transaction : année, récolte, variétés nouvelles et codes).
- **Variétés nouvelles** : code abrégé automatique (Fleur rouge → FR) et **couleur parlante** automatique (`src/lib/gestion/varietyColors.mjs`) : Tan Rouge = rouge RG, Cannelle Blanche = blanc BN, Fleur Jaune = jaune JN, Baie Rose = rose RS ; « miel de montagne » → terre → marron MR ; un nom sans couleur est « décrit » par thème (forêt → vert, lagon → bleu…). Une couleur déjà prise n'est jamais réattribuée (Fleur rouge → bordeaux BX). La couleur se change dans l'onglet Variétés.
- **Nom scientifique** affiché sous chaque miel (tableaux, légende, assistant). Démo : Weinmannia tinctoria (Tan Rouge), Hypericum lanceolatum (Fleur Jaune), Schinus terebinthifolius (Baie Rose) ; Cannelle Blanche et données réelles : à renseigner par Abdel.
- **Récapitulatif par année** (Année 2023 — 3 récoltes…) et **archives** : une année archivée reste consultable (sélecteur « Afficher dans le tableau » ou clic sur la ligne).
- Tests : 13/13.
- **Simplification (06/12, demande de Dimitri)** : l'assistant pas à pas devient un **formulaire unique** : Année, Ordre de récolte (N°), Nombre de variétés (ajoute/retire les lignes), puis pour chaque variété **Nom | Nom scientifique | Nombre de produits** (aperçu du premier code), nombre total récolté en contrôle facultatif, et un seul bouton **Valider** à la fin. Le tableau affiche ensuite `Année | Ordre de récolte` puis les codes en dessous, récolte par récolte. Le nom scientifique saisi fait foi. Les anciens formulaires d'ajout sont repliés dans « Saisie avancée » ; la modification d'une récolte est repliée sous ses codes.

## Une ligne par miel + modale « Voir » (06/12)
- Sous chaque récolte, **une seule ligne par miel** : couleur, nom, nom scientifique, premier → dernier code, nombre de codes, boutons **Voir** et **Accès clients** (ancienne modale : codes d'accès, réinitialisation, suppression protégée).
- **Voir** ouvre la modale de tous les codes du miel (1 à N). Chaque ligne : **case à cocher**, code, **Supprimer**, **Modifier**, **Envoyer par e-mail**. Sélection multiple : envoyer ou supprimer la sélection ; recherche ; « afficher les supprimés ».
  - *Supprimer* = statut « supprimé » : historique conservé, numérotation des autres codes inchangée, accès client coupé.
  - *Modifier* = code (unique dans la récolte, l'original est gardé), client, e-mail du client, note.
  - *Envoyer par e-mail* = modale : e-mail du client, objet, message, nouveau code d'accès client (facultatif), marquer distribué, documents Eurofins et autres fichiers en pièces jointes (15 Mo). Route `/api/admin/gestion/mail`. Ordre sûr : nouveaux codes créés → envoi SMTP → anciens codes révoqués seulement si l'envoi réussit (sinon les nouveaux sont révoqués).
- Tests : 14/14.

## V2 de la gestion (06/12) : espace client dédié et images
- **Espace client `/client/informations-gestion`** (6 langues, suit le drapeau de langue du site, non indexé) : le client saisit son code (ou ouvre son lien privé `…/client/informations-gestion#code=…` ; le code est dans le fragment, jamais envoyé au serveur ni journalisé, et effacé de la barre d'adresse) et voit UNIQUEMENT son miel : images, nom, nom scientifique, description, terroir, puis Année | Récolte (date, horaires, météo, température, humidité, lieu), ses codes produit et ses analyses. Aucun accès à /admin. API dédiée `/api/client/informations` (données réelles uniquement, 10 essais / 10 min).
- **Depuis admin/gestion** : bouton « Ouvrir l'espace client ↗ » ; dans la modale « Voir », « Donner accès client » (par code ou pour la sélection) : crée un code personnel et affiche code + lien privé (copier / ouvrir). Les e-mails envoyés pointent désormais vers l'espace client.
- **Images des miels** : onglet Variétés, colonne Images (JPEG/PNG/WebP, 8 Mo, 12 par miel ; format vérifié sur le contenu). Stockées dans `data/gestion-images/` (hors public/, jamais écrasé au déploiement, ignoré par Git), servies par `/api/admin/gestion/images` (admin) et `/api/eurofins/image` (public : seulement les images d'un miel des données réelles). Champs Description et Terroir ajoutés à la fiche variété.
- Mode maintenance : l'espace client suit la même règle que /acces-analyses-eurofins (non listé dans ALWAYS_ALLOWED).
- Tests : 15/15.

## Météo relevée au moment de la récolte (06/12)
- En haut de l'onglet Récoltes, section **« 1. Météo au moment de la récolte »** : le jour de la récolte, sur place, cliquer / toucher **« Enregistrer les informations météo »**. Le serveur interroge en direct l'API **Open-Meteo** (gratuite, sans clé) et **consigne** le relevé horodaté : ciel, température, ressenti, humidité, vent, pluie, nébulosité, pression, heure d'observation, position.
- Position : celle du téléphone (GPS, autorisation demandée) ; à défaut, la **position du rucher** réglée dans Paramètres. Coordonnées arrondies à 0,01° (~1 km) avant l'envoi au service météo.
- Lors de la saisie (**« 2. Nouvelle récolte »**), choisir le relevé : la météo de la fiche (ciel, température, humidité, date si vide, détail du relevé) est celle du moment de la récolte. Un relevé peut aussi être rattaché après coup (« Rattacher à… »). Un relevé rattaché ne peut plus être supprimé (preuve).
- Route `/api/admin/gestion/weather` ; données dans `weatherReadings` du jeu de données. Tests : 16/16.

## Le code donné au client = le CODE PRODUIT (06/12)
- Décision : le client reçoit et saisit **précisément le code produit** de son pot, forme `TR001-089/345` (plus de code `MLC-…`). Saisie tolérante (minuscules, espaces, tirets).
- **Sécurité** : les codes étant séquentiels, un code n'ouvre l'espace client **que si l'accès a été donné** depuis /admin/gestion (« Donner accès client », par code ou pour la sélection) **ou après un envoi par e-mail réussi**. « Retirer l'accès » le referme ; supprimer un code le referme aussi. La ligne affiche « accès client ✓ ». Limite de 10 essais / 10 min conservée.
- **Même code dans deux récoltes** (l'année et la récolte ne figurent pas dans le code) : l'espace client propose de choisir « Miel · Année · récolte ».
- E-mail : tableau Miel | Votre code + bouton « Ouvrir mon espace client » (lien avec le code pour un seul produit). Les anciens codes `MLC-…` déjà remis restent lus.
- Tests : 16/16 (cas : refus avant accès, accès donné, code voisin refusé, ambiguïté entre 2029 et 2031, retrait, suppression).

### Client code = product code (EN)
The client now enters exactly the product code printed on the jar (e.g. `TR001-089/345`). Because codes are sequential, a code only opens the client space once access has been granted from /admin/gestion ("Give client access") or after a successful e-mail send; "Remove access" or deleting the code closes it. If the same code exists in two harvests, the client picks theirs (honey · year · harvest). Legacy `MLC-…` codes still work.

## Tout code est à usage unique : « Code déjà utilisé ! » (06/12)
- Tout code (code produit `TR001-089/345`, code fiche, code document, ancien code `MLC-…`) ne s'ouvre **qu'une fois** ; il est alors marqué **« Utilisé »** dans /admin/gestion (badge sur la ligne, total « n utilisé(s) » dans l'en-tête de la modale « Voir ») et dans la gestion des codes fiche.
- Nouvelle saisie du même code sur **/acces-analyses-eurofins** (ou dans l'espace client) : message **« Code déjà utilisé ! »** dans un petit cadre discret : **[Veuillez contacter La Maison]** (cliquable) et **« Déjà client ? Oui (o) / Non (n) »** (boutons ou touches o / n). **Oui** → page Correspondance privée (`/correspondance-privee`). **Non** ou le lien → petit formulaire d'objet **« Contacter La Maison »** (prénom, nom, e-mail, message), envoyé par l'API de contact du site avec le code concerné ; objet du mail : « [Maya l'abdel] Contacter La Maison - Prénom Nom ». 6 langues.
- **Réactiver** (par code ou pour la sélection) : La Maison rouvre un code pour une nouvelle saisie unique (ex. après contact du client) ; l'historique des utilisations est conservé.
- Le code produit est aussi accepté sur /acces-analyses-eurofins (accès donné requis, choix de la récolte si le code existe dans plusieurs récoltes).
- Tests : 16/16.

### Single-use codes (EN)
Every code opens only once and is then flagged "Used" in /admin/gestion. Entering it again on /acces-analyses-eurofins (or in the client space) shows "Code already used!" in a small discreet frame: [Please contact La Maison] and "Already a client? Yes (o) / No (n)". Yes → Private correspondence page; No → a short contact form with the subject "Contacter La Maison". La Maison can "Reactivate" a code for one more use.

## Lieux de récolte : météo au point GPS exact (06/12)
- **Service utilisé** : **Open-Meteo** (open-meteo.com), un service météo gratuit et sans clé qui regroupe les modèles des services météorologiques nationaux. Deux appels :
  - relevé **en direct** : `api.open-meteo.com/v1/forecast`, conditions actuelles ;
  - météo **reconstituée** : `archive-api.open-meteo.com/v1/archive`, archives horaires depuis 1940 (les jours récents passent par les heures passées de l'API de prévision).
- **Paramètres → Lieux de récolte** : nom, adresse, **point GPS** (on peut coller « latitude, longitude ») et **altitude**, avec un lien vers la carte. La météo est demandée **au point exact**, sans arrondi, et l'altitude est transmise : le service corrige alors température et humidité selon l'altitude, ce qui compte beaucoup à La Réunion.
- Chaque récolte se rattache à son lieu : dans le formulaire de récolte (champ « Lieu de récolte ») et dans « Modifier la récolte ».
- **Relevé en direct** : le lieu de récolte est choisi par défaut ; la position du téléphone reste possible.
- **Météo reconstituée** : elle utilise le lieu de la récolte.
- Les lieux et les points GPS ne sont **jamais montrés aux clients** (protection des ruchers). Un lieu utilisé par une récolte ne peut pas être supprimé.
- La « position par défaut » ne sert plus qu'en dernier recours.

## Rond drapeau de l'e-mail (06/12)
- La fenêtre « Envoyer par e-mail » utilise un **rond drapeau identique à celui du site** : même taille, même bordure or, même halo, même animation, fermeture après 10 s. Un clic le déploie **à l'horizontale sur PC** et **à la verticale sur mobile**. Il change seulement la langue de l'e-mail, pas celle du site. Composant : `src/components/ui/FlagLanguagePicker.jsx`.

## Météo APRÈS la saisie de la récolte (06/12)
- Sous chaque récolte, ligne **« Météo de la récolte »** : valeur et origine (*relevée sur place*, *reconstituée*, *saisie à la main*, ou *non renseignée*).
- Bouton **« Météo reconstituée (après coup) »** : quand la récolte a été saisie plus tard sans relevé sur place, le serveur interroge les **archives horaires Open-Meteo** (depuis 1940 ; pour les jours récents, les heures passées de l'API de prévision) pour **le jour et les heures de la récolte** (heure de début → heure de fin ; 9 h–12 h par défaut), à la **position du rucher** (Paramètres). Ciel dominant, température et humidité moyennes, pluie cumulée, vent, nébulosité ; le tout est rattaché à la fiche avec la mention « reconstituée » et la période.
- Garde-fous : date de récolte requise ; position du rucher requise ; **un relevé fait sur place n'est jamais remplacé** ; une météo saisie à la main n'est remplacée qu'après confirmation ; « Reconstituer de nouveau » remplace l'ancienne reconstitution sans doublon.
- Important : la justesse dépend de la position du rucher réglée dans Paramètres.
- Tests : 18/18.

### Weather after data entry (EN)
Each harvest shows its weather and where it comes from. "Reconstructed weather (after the fact)" fetches Open-Meteo hourly archives for the harvest date and hours at the apiary position, and attaches the result labelled "reconstructed". An on-site reading is never replaced.

## Traduction (« GO I18N », 06/12) : espace client et e-mails en 6 langues
- **Espace client** `/client/informations-gestion` : le rond drapeau du site (même composant `LanguageSwitcher`) est affiché en haut de la page, en plus de celui de l'en-tête. Tout est traduit (FR, EN, AR de droite à gauche, ZH, JA, KO) : libellés, météo (libellés Open-Meteo traduits), description et terroir du miel, cadre « Code déjà utilisé ! ». Le nom du miel et le nom scientifique ne se traduisent pas.
- **Traductions des miels** : onglet Variétés → « Modifier » → bloc « Traductions pour le client » (terroir et description par langue, avec le drapeau). Une langue laissée vide affiche le français.
- **E-mails** (modale « Envoyer par e-mail ») : ligne de **ronds drapeaux** « Langue de l'e-mail ». Choisir un drapeau pré-remplit l'objet et le message dans cette langue (modifiables) ; le gabarit (tableau Miel | Votre code, récolte, bouton « Ouvrir mon espace client », mention) et le **lien** vers l'espace client (`/en/…`, `/ja/…`) suivent la langue ; l'arabe est envoyé de droite à gauche.
- Module partagé : `src/lib/gestion/i18n.mjs`. Tests : 17/17.

### Translation (EN)
The client space shows the site's round-flag language switcher and is fully translated into the 6 site languages (labels, weather, honey description and terroir, "code already used" frame); honey names and scientific names are never translated. Per-language description/terroir are entered in the Varieties tab (empty = French). The "Send by e-mail" dialog has a row of round flags: the chosen language pre-fills subject and message and translates the whole e-mail template and the client-space link.

### Harvest form (EN)
Under each harvest row: harvest details, the "number of products harvested (/xxx)" field, per-variety quantities and a GENERATE button that creates the codes for that year and harvest only. A mismatch between the declared total and the per-variety sum blocks generation. Since 06/12: "Edit harvest" button, "Replace PDF" button (new version, previous kept), mobile-friendly harvest table. Since 06/12 (pm): step-by-step wizard (year | harvest no. | harvested count → number of varieties → each variety → "Done? y/n" → codes), automatic variety codes and meaningful colours (red RG, white BN, yellow JN, pink RS, brown MR…, never reused), scientific name under each honey, per-year summary and archived years still viewable. Then simplified into one single form (year, harvest order, number of varieties, then name | scientific name | count per variety, one Validate button); the table shows "Year | Harvest order" with the codes underneath. Then: one line per honey with a "View" button opening a modal of all its codes (checkbox, delete, edit, send by e-mail with optional new client access code and attachments; old codes revoked only after a successful send). V2 (done 06/12): dedicated client page /client/informations-gestion (code or private link, honey info only, no admin access) and image upload per honey. Pending "GO I18N": full translation of client space and outgoing e-mails. Weather (06/12): "Record weather information" button on site at harvest time (live Open-Meteo reading, timestamped and stored, phone GPS or apiary position rounded to ~1 km); the reading is then picked in the harvest form so the harvest weather matches the actual moment.

## Codes valables 6 mois (06/12, remplace l'usage unique)
- Un code (code produit TR001-089/345 ou code client MLC) reste utilisable **6 mois à compter de sa première utilisation**. La date de première utilisation est conservée ; les consultations suivantes ne la repoussent pas.
- Au-delà, le client voit le cadre « **Code expiré !** » (6 langues), avec les mêmes choix que « Code déjà utilisé ! » : contacter La Maison, déjà client o/n.
- Dans /admin/gestion, le badge indique « Utilisé · valable jusqu'au JJ/MM/AAAA » ou « Expiré le … ». « Réactiver » ouvre une nouvelle période de 6 mois à la prochaine utilisation.
- Tests : réutilisation acceptée, date conservée, refus « expired » après 6 mois (codes client et codes produit).

### Codes valid for 6 months (EN)
A code stays usable for 6 months after its first use, then shows "Code expired!" (6 languages). The admin badge shows the expiry date. "Reactivate" starts a new 6-month period.

## Carte Windy et météo du moment même de la récolte (06/12)
- Panneau « 1. Météo au moment de la récolte » :
  - nouveau champ **Moment de la récolte** (date et heure, heure de La Réunion) ;
  - « Maintenant (sur place) » garde le relevé en direct ;
  - nouveau choix **Récolte concernée**, qui pré-remplit le moment (date + heure de début) et le lieu de la récolte, puis rattache directement le relevé.
- Moment passé : le serveur interroge Open-Meteo au point GPS exact (et à l'altitude) du lieu de récolte. Il prend les deux heures qui encadrent le moment et **interpole à la minute**. Le ciel retenu est celui de l'heure la plus proche. Le relevé porte la mention « moment de la récolte » et la fiche affiche « Météo … du JJ/MM/AAAA à HH:MM (heure de La Réunion) ».
- Moment dans le futur : refusé.
- **Carte Windy** intégrée (vent, pluie, nuages, modèle ECMWF), centrée sur le point GPS du lieu choisi, avec des liens « Ouvrir Windy » et « Météo-France La Réunion ». Météo-France ne propose pas de carte intégrable, d'où le lien. La carte sert à consulter ; les valeurs de la fiche viennent d'Open-Meteo, au même point GPS.
- Correction : la route météo transmet désormais le lieu de récolte choisi. Auparavant, il était ignoré et c'était la position par défaut qui était utilisée.
- Test : interpolation 10 h 15, UTC+4, rattachement, refus d'un moment futur, point GPS et altitude transmis.

### Windy map and harvest-moment weather (EN)
- The weather panel has a "harvest moment" (date and time, Reunion time) and an optional "harvest" selector that pre-fills that moment.
- For a past moment, the hourly Open-Meteo values at the exact GPS point are interpolated to the minute and attached to the harvest.
- A Windy map centred on the harvest place is embedded, with links to Windy and Météo-France La Réunion.

## Bocal, e-mails de luxe, espace client multilingue, police uniforme (06/12)
- Le mot « Pot » disparaît : le type de conditionnement est **Bocal** (« 1 bocal », « 2 bocaux » et plus). Toute ancienne valeur « Pot » est lue comme « Bocal ».
- **Tous les e-mails envoyés** aux destinataires (codes de récolte, envoi de produit, réponse aux messages) utilisent le même gabarit que le site : fond noir, logo, or, Cormorant Garamond. Le gabarit commun est `src/lib/email/luxury.js`. Les codes sont écrits en chiffres alignés, pour rester lisibles. Le mail des codes rappelle : « Votre code est valable 6 mois à compter de sa première utilisation. » (6 langues).
- **Espace client** : une fois le code saisi, on peut changer de langue sans le ressaisir. Les informations restent dans l'onglet du navigateur (sessionStorage) : 9 minutes sans nouvel appel, puis revérification automatique pendant 2 heures. Un rappel de validité de 6 mois s'affiche sous le formulaire.
- **Police uniforme** : tous les textes narratifs prennent la taille du texte de référence de Quintessence (`clamp(14px, 3.2vw, 18px)`, interligne 2, réductions chinoises, japonaises et coréennes habituelles). La documentation `cours-architecture.html` est réduite et passe entièrement en Cormorant Garamond.

### Jar, luxury e-mails, multilingual client area, uniform font (EN)
- The "Pot" wording is replaced by "Bocal" (jar; "1 bocal", "2 bocaux" and more).
- Every e-mail sent to recipients uses the site's black and gold template (`src/lib/email/luxury.js`). The codes e-mail states the 6-month validity in 6 languages.
- The client area keeps the verified code in the browser tab, so switching languages does not require typing it again.
- Narrative text on every page uses the Quintessence reference size and line height. The documentation page fonts are reduced.

## Point de récolte : captage GPS sur Windy et Google Maps, relief 1 km, climat (06/12)
- Onglet **Années & récoltes**, panneau « 1. Météo et terrain », section **« 2. Point de récolte : GPS, relief, climat »**.
- Champ **« Adresse approximative ou point GPS du point de récolte »** : une adresse (recherche OpenStreetMap) ou un point « -21.1234, 55.5678 ». « Ma position » utilise le GPS du téléphone.
- **Deux cartes synchronisées côte à côte** (l'une sous l'autre sur téléphone) : Windy (météo) et Google Maps (satellite, relief ou plan). Mode **captage GPS** : un clic ou un toucher sur l'une des deux cartes capte le point ; glisser déplace les deux cartes ; molette ou − / + pour zoomer. Les cartes intégrées ne transmettent pas leurs clics : une couche transparente convertit la position du clic en GPS (projection Web Mercator, vérifiée au pixel près). La carte Windy intégrée ne dépasse pas le zoom 11 ; sa conversion utilise son propre zoom. Le « mode navigation libre » rend la main aux cartes.
- Chaque point s'ajoute au **tableau** : point GPS, adresse approximative, **relief dans un rayon de 1 km** (altitude, minimum, maximum, dénivelé, pente, type de terrain, versant ; 33 altitudes Open-Meteo), **climat des 12 derniers mois** (température moyenne, mois le plus frais et le plus chaud, pluie annuelle, mois le plus arrosé et le plus sec) et **itinéraire à pied** (Google Maps).
- **« Enregistrer ce point »** le range dans les lieux de récolte, avec son relief et son climat. **« Enregistrer les informations météo et géologiques »** fait de même avec le point capté (case cochée), puis relève la météo à ce point et la rattache à la récolte choisie. La récolte prend alors ce lieu.
- **Espace client** : chaque récolte faite à ce lieu affiche « Relief (rayon de 1 km) » et « Climat (12 derniers mois) » en 6 langues. Le point GPS exact et l'adresse ne sont **jamais** transmis au client (protection des ruchers).
- Si le point GPS d'un lieu est modifié à la main, l'ancienne analyse est effacée. Elle est recalculée au prochain relevé.
- Test : grille de 1 km, exposition, climat, enregistrement du lieu, rattachement à la récolte, absence du GPS exact côté client (21/21).

### Harvest point: GPS capture on Windy and Google Maps, 1 km relief, climate (EN)
- An address or GPS field, plus two synchronised maps (Windy and Google Maps). A click or tap on either map captures the GPS point through a transparent capture layer (Web Mercator).
- Each point gives the terrain within a 1 km radius, the climate of the last 12 months, the approximate address and a walking route.
- Saved points become harvest places. Their relief and climate appear in the client area for every harvest made there, in 6 languages, never with the exact GPS position or the address.

## Espace client modifiable, envoi à plusieurs clients, réorganisation des onglets (06/12)
- **Onglets**, dans l'ordre de travail :
  - Tableau de bord ;
  - **1. Données terrestres** : A. Données météo ; B. Données géologiques des récoltes (cartes, lieux de récolte, position par défaut, sortis des Paramètres) ; bouton **« Valider — enregistrer les données météo et géologiques »**. Le Tableau de bord affiche ensuite ces données ;
  - **2. Descriptions des récoltes** : année et ordre de la récolte (1re, 2e, 3e…). Les données terrestres de la même année s'y rattachent **automatiquement** ;
  - **3. Variétés de miels** : la fiche est saisie en français ; à l'enregistrement, elle est **traduite automatiquement** en 5 langues (la partie « Traductions pour le client » est supprimée) ;
  - **4. Analyses Eurofins** (PDF) ;
  - Espace client ; Historique ; Paramètres (format de référence, code client, PDF côté client).
- **Onglet Espace client** :
  - « Voir l'espace client » ;
  - **« Modifier l'espace »** : message d'accueil en 6 langues, avec « Traduire depuis le français » ; images ; informations supplémentaires, pour tous les clients ou pour une seule récolte. Toute modification met l'espace **« À envoyer »** ;
  - **« Envoyer au(x) client(s) »** : choix des codes, puis une ou plusieurs adresses (20 au plus). Option « un code différent par client ». Chaque client reçoit son code et le lien, saisit son code et voit ses miels. Après l'envoi, l'espace passe à **« Envoyé »**.
- Sur l'espace client public, un administrateur connecté voit le bouton **« Modifier l'espace (administration) »**. Il mène à `/admin/gestion?onglet=espace`.
- **Aperçu du lien** (WhatsApp, e-mail) : image dédiée, logo réduit d'un tiers.
- Tests : 22/22 ; navigateur 18/18 (onglets) et espace client (FR, EN, AR, 1280 et 390 px).

### Editable client area, multi-recipient sending, tab reorganisation (EN)
- Tabs follow the workflow:
  1. Ground data of the harvest day (weather + geology, Validate → dashboard);
  2. Harvest descriptions (automatic link by year, harvest order);
  3. Honey varieties (French form, automatic translation on save);
  4. Eurofins analyses.
- "Client area" tab: edit the welcome text, images and extra information. The status becomes "To send". Then send to one or several clients (optionally one code each); the status becomes "Sent".
- Link preview uses a dedicated image with the logo reduced by one third.

## Reste à faire (ancienne liste)
1. Tests `node --test tests/gestion/` (30 cas du cahier des charges).
2. Routes API `src/app/api/admin/gestion/*` (auth `verifySession`, contrôle d'origine, mot de passe pour les actions destructives) et `/api/eurofins/verify` : essai du code client avant le parcours ficheCode/documentCode existant, limitation de tentatives (`src/lib/rateLimit.js`).
3. Interface `/admin/gestion` : onglets Tableau de bord (anneau + barre segmentée, palette validée `#338ced #e76624 #00a888 #d28e05`), Années/Récoltes (tableau groupé validé), Variétés, Production, Séries + modale des codes, Analyses, Historique, Paramètres ; l'onglet Produits reprend `ProduitsGestion` tel quel.
4. Après connexion, retour vers `/admin/gestion` lorsque l'on vient de `/gestion`.
5. Page publique `/acces-analyses-eurofins` : affichage du résultat code client (6 langues).
6. `.gitignore` : `data/gestion-*.json`, `data/sauvegardes-gestion/`.

## Réajustements du 06/12/2026 (passeport numérique)

Détail et décisions : [REGISTRE_DEMANDES_GESTION.md](REGISTRE_DEMANDES_GESTION.md).

- **Format officiel des codes gravés `001-049/312`** : n° de la pièce dans la récolte – fin de la plage de la variété / total de la récolte. Chaque coffret a son code ; les codes existants ne changent pas.
- **Session client** : après saisie du code, une session signée (cookie HttpOnly commun à toutes les langues) permet de changer de langue sans ressaisie ni nouvelle utilisation comptée.
- **Validité** : 6 mois par défaut à compter de la première connexion, réglable dans Paramètres, jamais rétroactive.
- **Fiche rucher** (onglet 1 › Lieux de récolte › « Fiche rucher ») : nom affiché, localisation lisible, relief, environnement, botanique, accès. Jamais de GPS, d'adresse ni d'accès motorisé côté client.
- **Récolte** : ruches visitées et productrices, miel brut, coffrets, période, description ; bocaux et kilos conditionnés calculés.
- **Rapports** (onglet 4 › « Lire et valider les résultats ») : coller le texte du PDF ; lecture locale qui reprend les valeurs telles quelles ; publication au client après validation. Visionneuse intégrée dans l'espace client.

### Adjustments of 06/12/2026 (English)

Official engraved code format `001-049/312` (piece number in the harvest – end of the variety range / harvest total, one code per box, existing codes unchanged); signed client session shared by all languages; configurable non-retroactive validity (6 months by default); apiary sheet (never GPS, address or motorised access for clients); hives visited/productive and computed jar and packaged-kg figures; report results read locally from pasted PDF text and published only after validation; embedded PDF viewer. See the register for decisions.
