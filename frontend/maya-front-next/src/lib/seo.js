import { translations } from "@/data/translations";
import { routing } from "@/i18n/routing";

export const SITE_URL = "https://www.mayalabdel.com";
export const SITE_NAME = "Maya l'abdel® — Luxury Honey";
// Image de partage (WhatsApp, Facebook, LinkedIn…) : JPG OPAQUE sur fond noir.
// L'ancienne hero-image.png était transparente (logo blanc sur canal alpha) :
// WhatsApp remplit la transparence en blanc, d'où un aperçu blanc. Le nom de
// fichier daté force les messageries à ignorer leur ancien aperçu en cache —
// pour changer l'image, créer un NOUVEAU nom plutôt que d'écraser celui-ci.
export const DEFAULT_OG_IMAGE = "/images/og/maya-labdel-og-whatsapp-20260928.jpg";
export const DEFAULT_OG_IMAGE_META = {
  url: DEFAULT_OG_IMAGE,
  width: 1200,
  height: 630,
  alt: "MAYA L’ABDEL® — Miels endémiques rares",
};

const OG_LOCALE = { fr: "fr_FR", en: "en_US", ar: "ar_AR", zh: "zh_CN", ja: "ja_JP", ko: "ko_KR" };

// Construit le canonical + les alternates hreflang pour un chemin nu (sans
// préfixe de locale), une entrée par langue supportée — voir le plan SEO
// multilingue. `path` doit commencer par "/" (ex. "/residence", pas "/en/residence").
export function buildAlternates(path) {
  const languages = {};
  for (const locale of routing.locales) {
    const prefix = locale === routing.defaultLocale ? "" : `/${locale}`;
    languages[locale] = new URL(`${prefix}${path}`, SITE_URL).toString();
  }
  return {
    canonical: languages[routing.defaultLocale],
    languages,
    ogLocale: OG_LOCALE[routing.defaultLocale],
  };
}

export function ogLocaleFor(locale) {
  return OG_LOCALE[locale] || OG_LOCALE.fr;
}

// Les blocs de translations.js ne sont pas tous de la même forme : la plupart
// sont des tableaux de lignes, mais certains sont une chaîne unique (ex.
// `pieceDeCollection.bloc1`). Appeler `.join()` à l'aveugle faisait planter
// generateMetadata, et donc TOUTE la page, dans les 6 langues. On normalise ici
// une bonne fois plutôt que de dépendre de la forme exacte de chaque clé.
function toText(value) {
  if (Array.isArray(value)) return value.flat().join(" ").replace(/\n/g, " ");
  if (typeof value === "string") return value.replace(/\n/g, " ");
  return "";
}

// Titre/description localisés pour les pages déjà routées par locale (PoC
// SEO multilingue) — composés à partir du contenu déjà traduit dans
// translations.js (jamais de copie inventée). Couvre uniquement les 3 pages
// migrées pour l'instant ; à étendre au fil du rollout complet.
export function getLocalizedPageSeo(path, locale) {
  const t = translations[locale] || translations.fr;

  if (path === "/residence" || path === "/") {
    return {
      title: `Maya l'abdel® — ${t.residence.tagline}`,
      description: toText(t.residence.poem),
    };
  }
  if (path === "/heritage") {
    return {
      title: `Maya l'abdel® — ${t.nav.heritage}`,
      description: toText(t.heritage.bloc1),
    };
  }
  if (path === "/acces-analyses-eurofins") {
    return {
      title: `${t.analysesEurofins.title} — Maya l'abdel®`,
      description: toText(t.analysesEurofins.intro),
    };
  }
  if (path === "/elegance-origines") {
    return {
      title: `${t.elegance.titleLine1} ${t.elegance.titleLine2} — Maya l'abdel®`,
      description: toText(t.elegance.bloc1),
    };
  }
  // Pages hub sans section de contenu dédiée en base (signature-du-terroir,
  // exigence) : titre traduit via le libellé de nav, description conservée
  // en FR faute de copie traduite propre à ces pages d'index — limitation
  // documentée, à combler si une vraie description par langue est rédigée.
  if (path === "/signature-du-terroir") {
    return {
      title: `Maya l'abdel® — ${t.nav.signatureDuTerroir}`,
      description: PAGE_SEO["/signature-du-terroir"].description,
    };
  }
  if (path === "/exigence") {
    return {
      title: `Maya l'abdel® — ${t.nav.exigence}`,
      description: PAGE_SEO["/exigence"].description,
    };
  }
  if (path === "/signature-du-terroir/collections-millesimes") {
    return {
      title: `${t.collectionsMillesimes.title} — Maya l'abdel®`,
      description: toText(t.collectionsMillesimes.bloc1),
    };
  }
  if (path === "/signature-du-terroir/piece-de-collection") {
    return {
      title: `${t.pieceDeCollection.title} — Maya l'abdel®`,
      description: toText(t.pieceDeCollection.bloc1),
    };
  }
  if (path === "/signature-du-terroir/propolis-originelle") {
    return {
      title: `${t.propolisOriginelle.title} — Maya l'abdel®`,
      description: toText(t.propolisOriginelle.bloc1),
    };
  }
  if (path === "/signature-du-terroir/quintessence-botanique") {
    return {
      title: `Maya l'abdel® — ${t.nav.quintessenceBotanique}`,
      description: toText(t.quintessenceBotanique.sigBody),
    };
  }
  if (path === "/exigence/extraction-holistique") {
    return {
      title: `Maya l'abdel® — ${t.nav.extractionHolistique}`,
      description: toText(t.extractionHolistique.bloc1),
    };
  }
  if (path === "/exigence/excellence-purete") {
    return {
      title: `${t.excellencePurete.title} — Maya l'abdel®`,
      description: toText(t.excellencePurete.bloc1),
    };
  }
  if (path === "/exigence/elixirs-exception-hors-standards") {
    return {
      title: t.elixirsHorsStandards.metaTitle,
      description: toText(t.elixirsHorsStandards.heroIntro),
    };
  }
  if (path === "/correspondance-privee") {
    return {
      title: `${t.correspondance.heroTitle1} ${t.correspondance.heroTitle2} — Maya l'abdel®`,
      description: toText(t.correspondance.heroPara1),
    };
  }
  if (path === "/remise-internationale") {
    return {
      title: `${t.whiteGlove.title} — Maya l'abdel®`,
      description: toText(t.whiteGlove.bloc1),
    };
  }
  if (path === "/recherches-apicoles") {
    return {
      title: t.recherchesApicoles.metaTitle,
      description: toText(t.recherchesApicoles.intro),
    };
  }
  if (path === "/cgv") {
    return {
      title: t.cgv.metaTitle,
      description: t.cgv.sections[0].blocks[0].p,
    };
  }
  if (path === "/mentions-legales") {
    return {
      title: t.mentionsLegales.metaTitle,
      description: t.mentionsLegales.sections[0].blocks[0].p,
    };
  }
  return null;
}

// Titres/descriptions par route — seule la version FR est indexable tant que
// le site n'a pas de routing par langue (le sélecteur est purement côté client).
export const PAGE_SEO = {
  "/": {
    title: "Maya l'abdel® — Miel de Luxe Artisanal de La Réunion",
    description:
      "Maison familiale française de miel d'exception récolté à La Réunion. Abeille noire endémique, savoir-faire ancestral, micro-récoltes rares et confidentialité absolue.",
  },
  "/residence": {
    title: "Maya l'abdel® — Miel de Luxe Artisanal de La Réunion",
    description:
      "Maison familiale française de miel d'exception récolté à La Réunion. Abeille noire endémique, savoir-faire ancestral, micro-récoltes rares et confidentialité absolue.",
    canonical: "/",
  },
  "/elegance-origines": {
    title: "Élégance & Origines — L'Abeille Noire de La Réunion",
    description:
      "Depuis 2007, Maya l'abdel® révèle le secret des abeilles noires endémiques de La Réunion : des miels rares, sauvages et précieux, sans artifice.",
  },
  "/heritage": {
    title: "Héritage — Maison Familiale d'Apiculture Biodynamique",
    description:
      "Fondée par Abdel Chafiai, Maya l'abdel® perpétue un savoir apicole ancestral en agriculture organo-biologique et biodynamique à La Réunion.",
  },
  "/signature-du-terroir": {
    title: "Signature du Terroir — Collections de Miels Rares",
    description:
      "La signature du terroir réunionnais Maya l'abdel® : collections, millésimes, propolis originelle et pièces de collection d'exception.",
  },
  "/signature-du-terroir/collections-millesimes": {
    title: "Cannelle Blanche — Collections & Millésimes",
    description:
      "Miel rare de Cannelle Blanche, extraction lente au pressoir traditionnel : texture crémeuse, arômes délicats, récolte confidentielle de moins de 30 kg.",
  },
  "/signature-du-terroir/piece-de-collection": {
    title: "Écrin de Collection — Coffret Artisanal Sculpté",
    description:
      "Coffret luxueux en bois sculpté, façonné dans des essences endémiques rares : une véritable pièce d'art au service du miel Maya l'abdel®.",
  },
  "/signature-du-terroir/propolis-originelle": {
    title: "Propolis Endémique — Joyau de la Ruche",
    description:
      "Propolis Maya l'abdel®, récoltée à la main selon un savoir-faire familial ancestral : pureté originelle et intensité rare du terroir réunionnais.",
  },
  "/signature-du-terroir/quintessence-botanique": {
    title: "Quintessence Botanique — Sources Rares & Endémiques",
    description:
      "Essences de Tan Rouge, Jambrosate, Cannelle Blanche, Baie Rose... Découvrez les sources botaniques d'exception de la collection Maya l'abdel®.",
  },
  "/exigence": {
    title: "Exigence — Pureté, Traçabilité & Analyses Eurofins",
    description:
      "L'exigence Maya l'abdel® : extraction holistique, excellence et pureté, analyses Eurofins et élixirs d'exception hors standards.",
  },
  "/exigence/extraction-holistique": {
    title: "Extraction Holistique — Pressoir Manuel Traditionnel",
    description:
      "Une extraction à l'ancienne, au pressoir manuel à écoulement lent, vingt-cinq fois plus longue qu'une extraction moderne, pour un miel authentique.",
  },
  "/exigence/excellence-purete": {
    title: "Excellence & Pureté — Analyses Eurofins",
    description:
      "Chaque récolte Maya l'abdel® est analysée par les laboratoires Eurofins : analyse isotopique du carbone, traçabilité parfaite, pureté garantie.",
  },
  "/acces-analyses-eurofins": {
    title: "Analyses Eurofins — Accès Client",
    description:
      "Saisissez votre code client pour accéder aux documents d'analyses scientifiques Eurofins de votre récolte Maya l'abdel®.",
  },
  "/exigence/elixirs-exception-hors-standards": {
    title: "Élixirs d'Exception, Hors Standards",
    description:
      "Miels endémiques hors normes issus d'un sanctuaire classé UNESCO à La Réunion : abeilles noires, floraisons rares, pureté souveraine et luxe indémontrable.",
  },
  "/correspondance-privee": {
    title: "Correspondance Privée — Contact Confidentiel",
    description:
      "Service de relation Maison pour collectionneurs privés, institutions et partenaires internationaux. Réponse prioritaire sous 24 à 48 heures ouvrées.",
  },
  "/remise-internationale": {
    title: "Remise Internationale Haute Attention — White Glove",
    description:
      "Un acheminement aérien haute attention, supervisé personnellement par la Maison, pour une remise internationale discrète et sécurisée de nos élixirs rares.",
  },
  "/recherches-apicoles": {
    title: "Recherches Apicoles",
    description:
      "L'abeille noire de Bourbon, Apis mellifera unicolor, façonne dans le secret des forêts primaires de La Réunion des miels d'une pureté absolue.",
  },
  "/cgv": {
    title: "Conditions Générales de Vente",
    description:
      "Conditions générales de vente encadrant la distribution des produits de la maison Maya l'abdel®, entre professionnels, dans un esprit de transparence.",
  },
  "/mentions-legales": {
    title: "Mentions Légales",
    description:
      "Mentions légales du site mayalabdel.com : éditeur, hébergeur O2SWITCH, protection des données personnelles et propriété intellectuelle.",
  },
  "/entree-residence": {
    title: "Maya l'abdel®",
    description: "Maya l'abdel® — Luxury Honey.",
    noindex: true,
  },
  "/maintenance": {
    title: "Maintenance en cours",
    description: "Le site Maya l'abdel® est en cours de maintenance.",
    noindex: true,
  },
};

const PRIVATE_PREFIXES = ["/admin", "/reception-mails-correspondance-privee", "/api"];

export function isPrivatePath(pathname) {
  return PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export function getPageSeo(pathname) {
  if (PAGE_SEO[pathname]) return PAGE_SEO[pathname];
  if (isPrivatePath(pathname)) {
    return { title: "Espace privé", description: "Espace privé Maya l'abdel®.", noindex: true };
  }
  return null;
}
