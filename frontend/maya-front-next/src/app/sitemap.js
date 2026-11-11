import { SITE_URL, buildAlternates } from "@/lib/seo";
import { routing } from "@/i18n/routing";

const ROUTES = [
  { path: "/", priority: 1.0 },
  { path: "/elegance-origines", priority: 0.8 },
  { path: "/heritage", priority: 0.8 },
  { path: "/signature-du-terroir", priority: 0.8 },
  { path: "/signature-du-terroir/collections-millesimes", priority: 0.7 },
  { path: "/signature-du-terroir/piece-de-collection", priority: 0.7 },
  { path: "/signature-du-terroir/propolis-originelle", priority: 0.7 },
  { path: "/signature-du-terroir/quintessence-botanique", priority: 0.7 },
  { path: "/exigence", priority: 0.8 },
  { path: "/exigence/extraction-holistique", priority: 0.7 },
  { path: "/exigence/excellence-purete", priority: 0.7 },
  { path: "/acces-analyses-eurofins", priority: 0.5 },
  { path: "/exigence/elixirs-exception-hors-standards", priority: 0.7 },
  { path: "/correspondance-privee", priority: 0.6 },
  { path: "/remise-internationale", priority: 0.6 },
  { path: "/recherches-apicoles", priority: 0.6 },
  { path: "/cgv", priority: 0.3 },
  { path: "/mentions-legales", priority: 0.3 },
];

// Toutes les routes publiques sont désormais routées par locale (rollout
// complet du plan SEO multilingue) — une entrée par langue avec ses
// alternates hreflang, pour chacune.
const LOCALE_ROUTED_PATHS = ROUTES.map((r) => r.path);

export default function sitemap() {
  const lastModified = new Date();
  const entries = [];

  for (const { path, priority } of ROUTES) {
    const changeFrequency = path === "/" ? "weekly" : "monthly";

    if (LOCALE_ROUTED_PATHS.includes(path)) {
      const alternates = buildAlternates(path);
      for (const locale of routing.locales) {
        entries.push({
          url: alternates.languages[locale],
          lastModified,
          changeFrequency,
          priority,
          alternates: { languages: alternates.languages },
        });
      }
    } else {
      entries.push({
        url: new URL(path, SITE_URL).toString(),
        lastModified,
        changeFrequency,
        priority,
      });
    }
  }

  return entries;
}
