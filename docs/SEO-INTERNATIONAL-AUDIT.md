# MAYA L'ABDEL® — Audit SEO International (Phase A)

Date : 2026-07-11
Statut : **Audit uniquement — aucune correction appliquée.**

---

## Constat central (à valider avant toute implémentation)

**Il n'existe aujourd'hui aucun routing par langue réel.** Le site est une seule arborescence d'URLs françaises (`src/app/residence`, `src/app/heritage`, etc.), sans segment `[lang]` ni groupe `(locale)`. Le changement de langue (`src/components/layout/LanguageSwitcher.jsx`) ne fait que `setCurrentLang(code)` dans un `LanguageContext` React — **aucune navigation, aucun changement d'URL**. Les boutons de langue sont de simples `<button onClick>`, pas des `<a href>`/`<Link>`.

Conséquences directes, factuelles :

- Il n'existe **pas** d'URL `/en`, `/ar`, `/zh`, `/ja`, `/ko` — le brief SEO les présuppose ("routes multilingues... /en /ar /zh /ja /ko"), mais elles n'existent pas dans le code actuel.
- `<html lang="fr">` est **codé en dur** dans `src/app/layout.js:116`. Il est réécrit en `en`/`ar`/etc. **uniquement côté client**, après hydratation React (`LanguageContext.jsx`, `useEffect`) — **invisible pour tout crawler qui ne réexécute pas le JavaScript**, donc invisible pour l'indexation réelle par langue.
- Les 24 fichiers `layout.js` (un par route) exportent chacun un `metadata` **statique et unique, en français**. Il n'y a ni `generateMetadata`, ni variante par langue, ni `hreflang` (`alternates.languages`), nulle part.
- `sitemap.js` liste 18 routes, **100% en version française unique** — aucune variante par langue.
- `robots.js` autorise `/` globalement, avec un domaine de production correct (`https://www.mayalabdel.com`), mais ne référence évidemment aucune locale puisqu'aucune URL de locale n'existe.

**Implication à trancher avec vous** : le brief demande hreflang, canonical par langue, sitemap multilingue, metadata localisées, Open Graph par langue, liens internes conservant la locale, sélecteur de langue navigable par crawler. **Tout cela suppose des URLs distinctes par langue.** Sans elles, aucune de ces recommandations SEO standard n'est techniquement applicable — on ne peut pas mettre un `hreflang="en"` cohérent vers une page qui n'a pas d'URL propre.

Deux options possibles, avec impact très différent :

1. **Implémenter un vrai routing par langue** (ex. `src/app/[lang]/...` ou `/en/heritage` réels) — c'est un changement d'architecture significatif (déplacement de toutes les pages sous un segment dynamique, migration du `LanguageContext` vers un état dérivé de l'URL, mise à jour de tous les liens internes/menu/footer/CTA pour être locale-aware, redirections depuis les URLs actuelles pour ne rien casser). Gros chantier, mais c'est la seule façon de satisfaire réellement le brief SEO tel qu'écrit.
2. **SEO partiel, sans routing par langue** : corriger uniquement ce qui est possible sans URLs distinctes — `<html lang>` dynamique server-side pour au moins la version FR par défaut, une entrée `x-default` unique dans le sitemap, un unique jeu de metadata (déjà le cas). On resterait alors avec un site **mono-langue du point de vue SEO/indexation**, quelle que soit la langue affichée visuellement côté client — ce qui ne répond pas à l'objectif énoncé (« chaque langue comprise comme une version localisée légitime »).

Je ne choisis pas à votre place : c'est une décision d'architecture avec un vrai coût d'implémentation (option 1) vs un compromis qui ne remplit pas l'objectif SEO déclaré (option 2). Le brief lui-même dit *« ne pas modifier les routes sans nécessité réelle »* — mais dans ce cas précis, la nécessité réelle découle directement de l'objectif SEO que vous avez fixé, donc les deux consignes du brief sont en tension l'une avec l'autre.

---

## Ce qui est déjà correct et n'a pas besoin d'être touché

- Domaine de production correctement configuré dans `sitemap.js`/`robots.js`/`seo.js` (`https://www.mayalabdel.com`, pas de localhost).
- `canonical` déjà présent sur chaque route (en absolu), pas de canonical erronée vers la home détectée.
- `robots.js` exclut déjà `/admin`, `/gestion`, `/api/`, `/maintenance`, `/entree-residence`, `/reception-mails-correspondance-privee` — les zones privées sont déjà protégées de l'indexation.
- Metadata FR existantes (title/description/OG) déjà présentes sur les 24 routes, pas de trous détectés à ce niveau pour le français.

---

## Autres points du brief non encore audités (dépendent de la décision ci-dessus)

Balayés dans les 4 audits précédents mais dont l'implémentation dépend entièrement du choix d'architecture ci-dessus, donc non détaillés davantage ici pour l'instant : hiérarchie H1/H2/H3 par locale (déjà en partie couvert par l'audit typographie — 3 pages sans `<h1>` du tout, indépendamment de la langue), données structurées (aucun JSON-LD détecté dans les fichiers audités), 404 multilingue, indexation de `/maintenance` (déjà `noindex` de facto via `robots.js`, à confirmer explicitement dans les metadata de la page elle-même).

**Statut global** : ⏳ Audit bloqué sur une décision d'architecture à prendre avec vous avant de poursuivre le chantier SEO.
