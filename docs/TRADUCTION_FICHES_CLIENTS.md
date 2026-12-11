# Traduction intégrale des fiches clients — complément V5.4.42 / V6 (11/12/2026)

> **Décision de Dimitri (11/12/2026, en ligne depuis V5.4.44) : traduction humaine, sans logiciel de traduction.**
> Aucun service (MyMemory, DeepL) n'est appelé, et aucune traduction produite par un logiciel n'est affichée.
> Les textes sont traduits par le dictionnaire métier ou rédigés à la main, puis enregistrés comme corrections dans « 5. Traductions des fiches ».
> Les 5 fiches en ligne sont à 100 % dans les 6 langues. Les titres de documents qui sont des noms de fichiers sont conservés tels quels.
> Les sections ci-dessous qui décrivent les fournisseurs automatiques ne s'appliquent que si cette décision change (`TRANSLATION_PROVIDER` dans `.env.local`).

[English version below](#english-version)

## 1. Principe

Les fiches se saisissent **une seule fois en français**. Elles s'affichent dans la langue du client : FR, EN, AR, ZH, JA ou KO. L'espace Admin reste en français.

## 2. Ordre de résolution d'un texte

1. Correction manuelle validée ou corrigée, saisie dans **Gestion → 5. Traductions des fiches**.
2. **Dictionnaire métier**, dans `src/lib/i18n/businessDictionary.mjs`.
   - Il compte 247 termes relus : apiculture, récoltes, variétés, botanique, espèces endémiques et indigènes, terroirs, reliefs, milieux, météo, mois et périodes, analyses, dégustation, conservation, stocks, production, réservations, commandes, distribution.
   - Il s'utilise sans aucun appel externe.
3. Traduction automatique déjà obtenue (cache).
4. Sinon, le texte reste en français. La traduction est alors demandée au fournisseur, mais seulement si le champ est autorisé à sortir.

Une correction manuelle n'est **jamais écrasée** : une relance automatique produit seulement une « proposition ».

## 3. Confidentialité (politique par champ)

| Politique | Champs | Fournisseur externe |
|---|---|---|
| Externe | nom du miel, période, descriptions, caractéristiques, flore, plantes mellifères, écologie, origine botanique, terroir, titres de documents | autorisé |
| **Local** | nom affiché du rucher, lieu-dit, localisation, description géographique, territoire, description du rucher, **tous les champs d'accès** | **jamais** : dictionnaire ou saisie manuelle |
| Conservé | commune, ville (noms officiels) | aucun : texte affiché tel quel, exempté |

**Jamais transmis ni traduits :**
- noms scientifiques, codes gravés, codes d'authentification ;
- valeurs numériques, dates, résultats d'analyse, PDF ;
- coordonnées GPS, données personnelles.

**Accès internes du rucher.** Les textes sur l'accès à pied, en voiture, par hélicoptère, les chemins, les observations et l'accès motorisé ne sont **jamais** envoyés au client. Un test le vérifie.

**Conditions des fournisseurs** (vérifiées le 11/12/2026) :
- **DeepL API Free** : les textes peuvent être conservés pour entraîner les modèles, et DeepL déconseille ce service pour des contenus confidentiels.
- **DeepL Pro** : les textes ne sont pas conservés, mais l'offre est payante. Elle n'est pas activée et exige l'autorisation de Dimitri.
- **MyMemory** : aucune règle publiée sur la conservation des textes envoyés.

C'est la raison de la politique « Local ».

## 4. Préparation

Les traductions sont préparées :
- après **chaque enregistrement** dans la Gestion, en arrière-plan ;
- à l'ouverture de l'aperçu de l'espace client ;
- à la demande, avec les boutons « Traduire les champs manquants » et « Retraduire toute la fiche ».

Un client n'attend jamais plus de 4 secondes.

## 5. Écran Admin « 5. Traductions des fiches »

- **Taux par fiche et par langue**, calculé sur les champs réellement traduits. Les noms officiels conservés ne comptent pas.
- **Statuts** : absente, automatique, automatique (ancienne), dictionnaire, corrigée, validée, obsolète, échec, conservé.
- **Actions** : enregistrer une correction, valider, relancer (champs externes seulement), garder tel quel (nom propre ou marque), retirer la correction.
- **Aperçu** de la fiche dans chaque langue (arabe de droite à gauche) et lien vers l'espace client dans les 6 langues.
- **Texte français modifié** : l'ancienne correction est signalée « obsolète », avec le texte d'origine. Elle peut être reprise dans l'éditeur ou ignorée, mais elle n'est jamais effacée.

## 6. Fournisseurs

L'architecture accepte plusieurs fournisseurs (fonction `registerProvider`) :
- **DeepL** est utilisé si `DEEPL_API_KEY` est présent dans `.env.local`. Il refait alors les anciennes traductions automatiques.
- **MyMemory** est utilisé sinon, avec un filtre contre les entrées absurdes de sa mémoire collaborative.
- `TRANSLATION_PROVIDER=none` coupe tout appel externe.

**Aucun service payant n'est activé.**

## 7. Stockage

Le fichier est `data/traductions-contenu.json` :
- il est privé (mode 600), jamais publié et jamais écrasé au déploiement ;
- il est partagé entre les processus Passenger : le fichier est relu dès qu'il change, et les écritures sont fusionnées.

## 8. Tests

- **Tests unitaires** (fournisseur simulé, qui valide la logique et non la qualité linguistique) : 10 tests dans `tests/gestion/traduction-fiches.test.mjs`.
  - Ils couvrent le dictionnaire, la confidentialité, les accès internes, la priorité des corrections et les traductions obsolètes.
  - Ils couvrent aussi la complétude, les pannes, les réponses incohérentes, la mémoire polluée, le quota, le cache, la fusion entre processus, les traductions concurrentes, le registre de fournisseurs et la langue demandée.
- **Essai de bout en bout réel** du 11/12/2026, avec une fiche de test isolée et fictive « FLEUR ROUGE », sur un serveur local et avec le vrai service MyMemory.
  - Tous les champs externes ont été traduits dans les 5 langues : 82 % par langue avant les corrections, 100 % en EN et en AR après les corrections manuelles des 3 champs confidentiels.
  - Une traduction obsolète a été détectée après modification du lieu-dit.
  - La session s'est conservée en passant par les 6 langues.
  - **Aucun texte confidentiel n'a été envoyé** sur les 25 textes transmis, et aucun accès interne n'est apparu dans les réponses.
  - Arabe RTL, ordinateur et mobile : aucune erreur JS, aucun débordement.
  - Cet essai a révélé un défaut qui faisait perdre des traductions lors d'écritures concurrentes. Il est corrigé et couvert par un test.

---

## English version

> **Decision (11 Dec 2026, live since V5.4.44): human translation, no translation software.**
> No provider (MyMemory, DeepL) is called and no machine output is displayed.
> Texts come from the business dictionary or are written by hand, then saved as corrections in "5. Traductions des fiches".
> The 5 live sheets are 100 % translated in all 6 languages. Document titles that are file names are kept as they are.
> The provider sections below only apply if this decision changes (`TRANSLATION_PROVIDER` in `.env.local`).

**Translating client honey sheets — V5.4.42 / V6 supplement (11 Dec 2026)**

- **Principle.** A sheet is written **once, in French**. It is displayed in the client's language: FR, EN, AR, ZH, JA or KO. The Admin area stays in French.
- **Resolution order.**
  1. A validated or corrected manual translation, entered in Gestion → 5.
  2. The business dictionary: 247 reviewed terms, used with no external call.
  3. A cached machine translation.
  4. Otherwise French. A translation is then requested from the provider, but only for fields allowed to leave the server.

  Manual corrections are **never overwritten**: a relaunch only produces a "proposal".
- **Privacy.** Field policies:
  - **External**: descriptive texts.
  - **Local**: apiary name, place, location and **all access fields**. They are never sent to a provider; only the dictionary or a manual entry translates them.
  - **Preserved**: official municipality and town names, shown as entered.

  Scientific names, codes, numbers, dates, lab results, PDFs, GPS coordinates and personal data are never translated or sent. Internal apiary access information never reaches clients, and a test checks this.
- **Provider terms** (checked 11 Dec 2026):
  - DeepL API Free may keep texts to train its models.
  - DeepL Pro does not keep texts, but it is paid and therefore not enabled.
  - MyMemory publishes no retention policy.
- **Preparation.**
  - Translations are prepared after every save, when the client-area preview opens, and on demand.
  - A client never waits more than 4 seconds.
- **Admin screen.**
  - Completeness per sheet and language, counting only fields that are really translated.
  - Statuses: absent, automatic, automatic (legacy), dictionary, corrected, validated, obsolete, failed, preserved.
  - Actions: save a correction, validate, relaunch (external fields only), keep as is (proper name or brand), remove the correction.
  - Six-language preview, including right-to-left Arabic.
  - Obsolete translations are flagged and never deleted.
- **Providers.**
  - The architecture accepts several providers (`registerProvider`).
  - DeepL is used when `DEEPL_API_KEY` is set; otherwise MyMemory, with a filter against absurd entries from its shared memory.
  - `TRANSLATION_PROVIDER=none` disables all external calls.
- **Storage.**
  - `data/traductions-contenu.json` is private and never deployed or overwritten.
  - It is safe for several server processes: the file is re-read when it changes and writes are merged.
- **Tests.**
  - 10 unit tests with a simulated provider.
  - One real end-to-end run with an isolated fictitious sheet and the real provider: every field allowed to leave the server was translated in all five languages.
  - No confidential text was sent; the run checked right-to-left Arabic, desktop and mobile layouts, and the session kept across languages.
  - The run revealed a lost-write bug under concurrent saves, now fixed and covered by a test.
