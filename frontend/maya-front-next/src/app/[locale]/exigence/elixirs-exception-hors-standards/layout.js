import { SITE_NAME, DEFAULT_OG_IMAGE, buildAlternates, ogLocaleFor, getLocalizedPageSeo } from "@/lib/seo";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const seo = getLocalizedPageSeo("/exigence/elixirs-exception-hors-standards", locale);
  const alternates = buildAlternates("/exigence/elixirs-exception-hors-standards");

  return {
    title: seo.title,
    description: seo.description,
    alternates,
    robots: { index: true, follow: true },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: alternates.languages[locale],
      siteName: SITE_NAME,
      images: [{ url: DEFAULT_OG_IMAGE }],
      locale: ogLocaleFor(locale),
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default function Layout({ children }) {
  return children;
}
