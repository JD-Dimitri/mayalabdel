import { DEFAULT_OG_IMAGE_META, buildAlternates, ogLocaleFor, getLocalizedPageSeo } from "@/lib/seo";

// Aperçu de partage de la page d'accueil (WhatsApp / réseaux sociaux).
// La description française est un texte fourni par la Maison pour le partage ;
// les autres langues gardent la description tirée de leurs traductions.
const HOME_SHARE_SITE_NAME = "MAYA L’ABDEL®";
const HOME_SHARE_DESCRIPTION_FR =
  "Dans le silence des forêts de la Réunion. Naît un miel, presque secret. Empreinte sauvage, élégance pure, prélude d’or.";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const seo = getLocalizedPageSeo("/", locale);
  const alternates = buildAlternates("/");
  const description = locale === "fr" ? HOME_SHARE_DESCRIPTION_FR : seo.description;

  return {
    title: seo.title,
    description,
    alternates,
    robots: { index: true, follow: true },
    openGraph: {
      title: seo.title,
      description,
      url: alternates.languages[locale],
      siteName: HOME_SHARE_SITE_NAME,
      images: [DEFAULT_OG_IMAGE_META],
      locale: ogLocaleFor(locale),
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description,
      images: [DEFAULT_OG_IMAGE_META.url],
    },
  };
}

export { default } from "./residence/page";
