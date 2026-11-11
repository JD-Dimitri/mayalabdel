# Passation — Section « Analyses biologiques & traçabilité »

Document de reprise pour Codex. Étape 1 livrée et vérifiée ; les étapes 2 et 3 restent à faire.
Écrit le 5 septembre 2026, dépôt `maya-labdel-refonte-v1`, branche `develop`.

---

## 1. Ce qui est fait (étape 1 — modèle de données)

**Build webpack : exit 0, 131/131 pages. `tsc --noEmit` : exit 0.**

### Fichiers modifiés

| Fichier | Contenu |
|---|---|
| `frontend/maya-front-next/src/cms/types/product.ts` | Types `DocumentAuthenticityStatus`, `AnalysisParameterStatus`, `AnalysisParameter`, `AnalysisReportMetadata`, `PollenAnalysis`, `ProductAnalysis`. `analysis` ajouté à `Product` (obligatoire) et à `ProductInput` (optionnel, partiels imbriqués explicites). |
| `frontend/maya-front-next/src/cms/mock/productsRepository.ts` | `defaultAnalysis`, `mergeAnalysis()` (fusion à deux niveaux), `withAnalysisDefaults()` (normalisation en lecture), branchement dans `mergeProduct`, `list()` et `getById()`. |
| `frontend/maya-front-next/src/cms/data/analysisParameters.ts` | **Nouveau.** Catalogue des 22 paramètres standards : `ANALYSIS_PARAMETER_TEMPLATES`, `parameterFromTemplate()`, `createStandardParameters()`. |

**Non touchés, volontairement :** routes API, `productService`, formulaire, pages publiques.
Les routes n'ont besoin d'aucune modification : elles font `await request.json()` sans validation de forme, `analysis` les traverse dès que le type l'autorise.

### La structure retenue

```ts
analysis: {
  documentAuthenticityStatus: "authentic" | "declared_fake" | "draft" | "to_verify" | "unknown",
  reportMetadata: {
    sampleNumber, reportNumber, clientReference, receivedAt, analysisStartedAt,
    issuedAt, laboratory, accreditation, signatory, sampleWeight, transportMode
  },
  parameters: [{
    key, label, value, uncertainty, unit, guideValue, method,
    compliant: boolean | null,
    status: "confirmed" | "to_verify" | "not_measured",
    note
  }],
  pollenAnalysis: { available, dominantSpecies, dominantPollenPercentage, method, note },
  traceabilityNotes: ""
}
```

Trois décisions validées par le client, à respecter :

1. **`status` est distinct de `compliant`.** `compliant: null` dit « non calculable » ; il ne dit pas « valeur douteuse ». Le second champ est nécessaire.
2. **`compliant` est saisi par l'admin, jamais déduit.** Les valeurs guides sont contextuelles (« ≤ 40 mg/kg ou ≤ 80 origine tropicale ») ; un calcul automatique se tromperait précisément sur les cas à double seuil. La valeur guide est affichée pour aider, jamais interprétée.
3. **L'analyse pollinique n'existe QUE dans `pollenAnalysis`.** Ne pas la remettre dans `parameters` : deux sources pour la même information finiraient par se contredire.

### Valeurs conservées en chaîne, pas en nombre

Les rapports contiennent `<0.5` et `<30`. Aucun type numérique ne représente ces valeurs sans perdre l'opérateur. `value` et `uncertainty` sont donc des `string`. Ne pas « corriger » cela en `number`.

---

## 2. Compatibilité ascendante — comment les anciennes fiches sont protégées

C'est le point le plus important de cette étape.

**Le problème.** `list()` et `getById()` renvoyaient le JSON brut du disque, **sans passer par `mergeProduct`**. Une fiche enregistrée avant cette évolution n'a aucune clé `analysis` ; un `product.analysis.parameters.map(...)` dans le futur formulaire aurait planté à l'ouverture — écran blanc sur chaque fiche ancienne.

**Le cas réel.** `data/products.json` contient une fiche, « Miel Tan Rouge », avec 53 codes d'accès générés. Vérifié : elle n'a **pas** de clé `analysis` sur disque.

**Le correctif.** `withAnalysisDefaults()` est appliqué dans `list()` et `getById()`. Il complète l'objet **en mémoire** ; le fichier n'est pas réécrit. La fiche ancienne se comporte comme une fiche neuve et n'est réellement migrée sur disque qu'au prochain enregistrement.

**Preuve, faite de bout en bout** (serveur de production sur le port 3010, session admin réelle, `GET /api/admin/products`) :

```
fiche             : Miel Tan Rouge
analysis present  : True
cles              : documentAuthenticityStatus, parameters, pollenAnalysis, reportMetadata, traceabilityNotes
authenticite      : unknown
reportMetadata    : 11 champs, tous vides = True
parameters        : []
pollenAnalysis    : {available: False, dominantSpecies: '', dominantPollenPercentage: '', method: 'PTH04', note: ''}
traceabilityNotes : ''
```

Et après cet appel, `analysis` reste **absent du disque** — la normalisation n'a rien réécrit, comme prévu.

**Conclusion : « Miel Tan Rouge » ne peut pas provoquer d'écran blanc.** Toute fiche qui atteint un composant est passée par `list()` ou `getById()`, donc porte une section `analysis` complète.

**Règle à ne pas casser :** si une nouvelle méthode de lecture est ajoutée au dépôt, elle doit elle aussi passer par `withAnalysisDefaults()`. C'est le seul point de fragilité de ce dispositif.

### La fusion à deux niveaux

`analysis` contient deux objets imbriqués. Une fusion plate (`{...defaultAnalysis, ...input.analysis}`) effacerait les dix autres champs de `reportMetadata` dès que le formulaire n'en envoie qu'un. `mergeAnalysis()` traite donc `reportMetadata` et `pollenAnalysis` à leur propre niveau.

`parameters` est au contraire **remplacé en bloc** : c'est le comportement correct pour un tableau ; une fusion élément par élément n'aurait aucun sens.

---

## 3. Ce qui reste à faire

### Étape 2 — Section de formulaire

Créer `src/cms/components/ProductForm/AnalysesSection.tsx` sur le modèle des sept sections existantes, et la monter dans `ProductForm.tsx` (une ligne). Prévoir aussi les styles du tableau dynamique dans `formStyles.ts`.

La section doit contenir : statut d'authenticité (liste déroulante), les 11 champs de `reportMetadata`, le **tableau dynamique** de paramètres (ajout / suppression de ligne, avec les colonnes libellé, valeur, incertitude, unité, valeur guide, méthode, conformité, statut, note), la sous-section pollinique, et les notes de traçabilité.

Le client a insisté : **pas 19 champs plats**. Un bouton « Charger les paramètres standards » appelant `createStandardParameters()` est le bon point de départ d'une fiche neuve.

### Étape 3 — Le reste, dans cet ordre

Le rendu du mail WordPress et la modale d'envoi dépendent de cette structure ; ils viennent après.

---

## 4. Les données Eurofins réelles, pour la saisie

Seuls **2 des 9 PDF** de `private/eurofins-docs/` sont d'authentiques rapports Eurofins : `tan-red-honey-analysis.pdf` et `jamrose-honey-analysis.pdf` (Eurofins Analytics France — Nantes, accréditation COFRAC 1‑0287, échantillons 370‑2025‑00000603 et 370‑2025‑00000600, 14/01/2025, validés par Arthur Chapuis).

Deux autres portent la mention explicite « **document factice à usage de test** » : `analyses-miels-general.pdf` et `miel-bois-vert-analysis.pdf`. Les cinq derniers (`miel-bj`, `miel-cc`, `miel-jc`, `miel-ml`, `miel-rm`) font 9 à 15 lignes, sans en-tête ni référence Eurofins ni accréditation : ils ne se déclarent pas factices mais n'ont aucune marque d'authenticité. **C'est exactement ce que `documentAuthenticityStatus` sert à distinguer.**

### Valeurs mesurées des deux rapports authentiques

| `key` | Paramètre | Tan Rouge | Jamrose | Unité |
|---|---|---|---|---|
| `humidity` | Humidité à 20 °C | 17,4 (± 0,5) | 18,3 (± 0,5) | % |
| `fructoseNmr` | Fructose (RMN ¹H) | 39,1 (± 2,0) | 38,0 (± 2,0) | g/100 g |
| `glucoseNmr` | Glucose (RMN ¹H) | 32,8 (± 2,0) | 32,2 (± 2,0) | g/100 g |
| `fructoseGlucoseSum` | Fructose + Glucose | 71,9 (± 4,0) | 70,1 (± 4,0) | g/100 g |
| `fructoseGlucoseRatio` | Rapport F/G | 1,19 (± 0,05) | 1,18 (± 0,05) | — |
| `sucrose` | Saccharose | < 0,5 | < 0,5 | g/100 g |
| `hmfNmr` | 5-HMF (RMN ¹H) | 8 (± 6) | 12 (± 6) | mg/kg |
| `freeAcidity` | Acidité libre | 19,1 (± 7,6) | 20,8 (± 8,3) | meq/kg |
| `hmfLcVisDad` | 5-HMF (LC/VIS/DAD) | 11,7 (± 2,2) | 12,7 (± 2,3) | mg/kg |
| `citricAcid` | Acide citrique | 1,56 (± 0,21) | 1,53 (± 0,20) | g/100 g |
| `ethanol` | Éthanol | 157 (± 27) | 215 (± 35) | mg/kg |
| `lacticAcid` | Acide lactique | 8 (± 4) | 9 (± 4) | mg/kg |
| `succinicAcid` | Acide succinique | < 10 | < 10 | mg/kg |
| `proline` | Proline | 113 (± 20) | 128 (± 22) | mg/kg |
| `dihydroxyacetone` | Dihydroxyacétone | 50 (± 11) | 55 (± 12) | mg/kg |
| `spectralFingerprint` | Empreinte spectrale | 455 (± 66) | 450 (± 65) | mg/kg |
| `fructoseEnzymatic` | Fructose (enzymatique) | 356,2 (± 20,8) | 349,7 (± 20,5) | g/kg |
| `glucoseEnzymatic` | Glucose (enzymatique) | 321,9 (± 19,1) | 315,6 (± 18,8) | g/kg |
| `sucroseEnzymatic` | Saccharose (enzymatique) | < 30 | < 30 | g/kg |
| `totalSugars` | Somme des sucres | 678,2 (± 21,75) | 665,3 (± 21,36) | g/kg |
| `turanose`, `mannose`, `aceticAcid` | — | demandés, sans résultat | idem | — |

**Le point de vigilance, à ne pas figer.** La ligne `hmfLcVisDad` (11,7 / 12,7 mg/kg) apparaît dans le PDF **sous l'étiquette « Acidité libre »**, mais son unité (mg/kg) et la valeur guide qui suit (≤ 40 mg/kg) désignent le 5-HMF dosé par LC/VIS/DAD — l'extraction de texte décale probablement l'étiquette d'une ligne. Ce paramètre est initialisé en `status: "to_verify"` avec une note explicite. **Il faut ouvrir le PDF et vérifier à l'œil avant de le publier comme donnée acquise.**

### Métadonnées des deux rapports

| Champ | Tan Rouge | Jamrose |
|---|---|---|
| `sampleNumber` | 370-2025-00000603 | 370-2025-00000600 |
| `reportNumber` | PR-25-AA-000002-01 | PR-25-AA-000003-01 |
| `clientReference` | 1 | RE 2024/10 |
| `receivedAt` | 07/01/2025 08:06 | 07/01/2025 08:06 |
| `analysisStartedAt` | 07/01/2025 | 07/01/2025 |
| `issuedAt` | 14/01/2025 | 14/01/2025 |
| `laboratory` | Eurofins Analytics France (Nantes) | idem |
| `accreditation` | COFRAC 1-0287 | idem |
| `signatory` | Arthur Chapuis | idem |
| `sampleWeight` | 378 g + 106 g + 107 g = 591 g | 380 g + 107 g + 108 g = 595 g |
| `transportMode` | La Poste (Colissimo) | idem |

`documentAuthenticityStatus` : **`draft`** pour ces deux-là — ce sont des « rapports préliminaires », le mot figure en tête de chaque page.

### Nom scientifique

Le rapport Tan Rouge est le seul document du dossier à nommer une espèce :
*« Miel de fleurs issu d'un arbre endémique rare de l'île de La Réunion appelé le Tan rouge (**Weinmannia tinctoria**) »*. Le champ `Nom scientifique` existe déjà dans la section Produit du formulaire.

L'analyse pollinique (package PTH04) a été **demandée** mais ne figure dans aucun des deux rapports préliminaires : `pollenAnalysis.available` reste `false`.

---

## 5. Autres chantiers en attente sur ce projet

Sans rapport avec les analyses, mais validés par le client et non commencés.

### Sécurité — plan validé, étape 0 livrée

`src/lib/rateLimit.js` **existe déjà** (limiteur à fenêtre glissante, en mémoire, testé : 11 tests, 0 échec) mais **n'est encore importé nulle part**. Restent :

- **Étape 1** — limiter `/api/eurofins/verify` et `verify-document` (~10 tentatives / 10 min / IP), réponse à durée constante en cas d'échec, et rendre le **code fiche relisable** : enregistrer `firstUsedAt` sans bloquer les lectures suivantes. Le code document reste à usage unique. *Motif : le format `NN-NNN/NNN` est devinable et chaque validation réussie consomme le code — un attaquant qui énumère brûle les codes des vrais clients.*
- **Étape 2** — la réinitialisation de mot de passe renvoie `{ok:true}` alors qu'elle n'a rien envoyé (variables `ADMIN_EMAIL` / `SMTP_*` absentes). Distinguer « adresse inconnue » (succès silencieux) de « serveur mal configuré » (erreur claire). **Ne jamais exposer au public le nom des variables manquantes** — détail en log serveur uniquement, message générique côté client.
- **Étape 3** — 2FA admin par mail vers `mayalabdel@gmail.com`, derrière `ADMIN_2FA` (absent ou `off` = comportement actuel). Code à 6 chiffres, stocké en HMAC, expiration 10 min, limiteur sur la vérification, destruction du défi après trop d'essais. **Si l'envoi échoue, aucun login accordé.**

> ⚠️ **Ne pas livrer la 2FA avant d'avoir prouvé que l'envoi SMTP fonctionne en production.** La 2FA et la réinitialisation dépendent des mêmes variables : l'activer sans envoi opérationnel verrouille le client hors de son back-office, sans recours. Commande de vérification (liste les noms, jamais les valeurs) :
> `grep -oE '^[A-Z_0-9]+=' /home/fulu7537/apps/maya-front-next/.env.local | tr -d '='`

### Espace gestion — demandé, périmètre validé, non commencé

- Boutons **« Tout réinitialiser »** (remet tous les codes en « disponible », fiches intactes) et **« Tout supprimer »** (fiches + codes). Confirmation par saisie explicite et décompte préalable — 53 codes déjà distribués sont en jeu. **Ne pas supprimer les fichiers de `private/eurofins-docs/`** : ce sont les rapports Eurofins authentiques, leur perte serait irréversible.
- Bouton **« Voir »** par miel → modale en lecture seule de la fiche, avec un bouton **« Envoyer »** (fiche complète **sans** les codes d'accès — ils partent par le bouton dédié).
- Bouton **« Ajouter les informations du miel »** dans le formulaire de réponse aux mails, à côté des drapeaux de traduction : lie une fiche au message.
- Bouton **« Tester les codes »** → `https://mayalabdel.com/acces-analyses-eurofins` : **fait**, dans l'en-tête de la modale des codes d'accès.

### Modale d'envoi façon page maintenance

Le modèle d'e-mail WordPress a été retrouvé. Il n'existe **aucune sauvegarde du 29 mai 2026** ; le `wp-content/` de `C:\laragon\www\maya-archive\archive-wp-old\` porte cette date, et la sauvegarde `.wpress` exploitable est celle du 28 avril 2026 (`mayalabdel-com-20260428-192340-b186o7m5fs36.wpress`).

Le `database.sql` (49 Mo) en a été extrait avec le script `wpress_extract.py`. Le snippet cherché s'appelle **`MAILS OBTENTION CODES CLIENTS V11 (V7) [maya_mail_eurofins]`** — 38 000 caractères, table `snippets`, avec la rangée de drapeaux (`me-flags-row`) et la palette orange `#fe9100` sur fond `#0d0d0d` que le client veut reprendre.

### Points signalés, non corrigés

- `public/images/residence-images/flower.png` pèse **7,4 Mo** (242 Ko avant la v21) pour un affichage à 490 px maximum.
- **17 erreurs ESLint** préexistantes (apostrophes non échappées, `<a>` au lieu de `<Link>`, `setState` dans un effet). Aucune ne bloque le build.
- `deletePdfFile()` n'est jamais appelé : supprimer une fiche laisse des PDF orphelins.
- Les écritures JSON se font sans verrou (lecture → modification → réécriture intégrale).

---

## 6. Règles de travail posées par le client

- **Étape par étape**, jamais tout d'un bloc. Annoncer les fichiers avant de les modifier.
- Après chaque étape : lancer `NEXT_TELEMETRY_DISABLED=1 npm run build -- --webpack`, donner le résultat, lister les fichiers modifiés, expliquer comment tester à la main.
- Limiter les changements au strict nécessaire, ne pas toucher aux pages publiques, ne pas casser l'admin existant.
- **Turbopack est interdit pour le build de production** (o2switch) ; `next.config.mjs` doit conserver `experimental: { cpus: 1, workerThreads: false }`.
- Après chaque tâche, ajouter un chapitre à `docs/EXPLICATION_ETAPES_IA.md` — le cours cumulatif du projet, actuellement à 8 chapitres.
