# Registre — Réajustement Gestion V5.3 (internationalisation de l'espace client)

> Français d'abord ; version anglaise plus bas.

## Architecture constatée

- i18n du site : `LanguageContext` + `src/data/translations.js` côté pages publiques, `next-intl` pour le routage (`/`, `/en`, `/ar`, `/zh`, `/ja`, `/ko`). Les six langues sont configurées. La langue choisie est mémorisée par le mécanisme existant du site.
- Espace client : dictionnaires locaux dans les six langues (`T`, `ACCESS`, `REPORT`, `FICHE`, `TERRAIN`…), fiches traduites par le serveur (`translations` des variétés), météo traduite (`translateWeather`).

## Réalisé (lot 5)

| Exigence | Réalisation | Vérification |
|---|---|---|
| § 01-02 Sélecteur identique au site, sans doublon | L'espace client affichait un second sélecteur sous l'en-tête. Il est supprimé : le sélecteur de l'en-tête du site (même composant `LanguageSwitcher`, mêmes drapeaux) reste en haut de page à chaque étape. | T226 navigateur |
| § 03 Parcours d'authentification traduit | Formulaire de double vérification, messages, assistance « ? » et correspondance préremplie dans les six langues ; RTL arabe ; codes, numéros et adresses en LTR | T222 navigateur |
| § 05 Session indépendante de la langue | Cookie de session `Path=/` commun aux six langues. Le parcours en cours est conservé (identifiant gardé dans l'onglet, codes jamais stockés côté navigateur). La langue d'envoi des prochains messages suit le changement. | T214-T219 : vérification e-mail conservée en passant FR → EN → AR, aucun nouvel e-mail ni SMS ; session conservée en FR/EN/ZH/JA/KO après activation ; expiration inchangée |

## Restant

- § 04 Éditeur multilingue des blocs (lot 7) : sélection de la langue, traductions manquantes signalées, prévisualisation par langue, médias partagés sans duplication, aucune traduction inventée publiée comme officielle.
- § 06 Sommaire et carte unique pour plusieurs miels (lot 6).
- Captures de l'espace client dans chaque langue, sur ordinateur et smartphone.
- Vérification des six langues en production après déploiement.

---

# Register — Gestion V5.3 (client area internationalisation)

- The duplicate language selector inside the client area was removed. The site header selector (same component, same flags) stays at the top of the page at every step.
- The authentication journey, the help panel and the prefilled correspondence are available in all six languages. Arabic is RTL; codes, phone numbers and e-mail addresses stay LTR.
- Changing language never resets the session or the verification journey, never sends new messages, and never changes the expiry date. This was checked in the browser.
- Remaining:
  - multilingual block editor (lot 7);
  - honey summary and single map (lot 6);
  - screenshots in every language;
  - production check after deployment.
