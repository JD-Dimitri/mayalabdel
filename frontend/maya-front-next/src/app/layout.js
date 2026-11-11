import "./globals.css";
import { Cormorant_Garamond } from "next/font/google";
import { headers } from "next/headers";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { NextIntlClientProvider } from "next-intl";
import { LanguageProvider } from "@/context/LanguageContext";
import { SITE_URL } from "@/lib/seo";

// Jamais mis en cache — lit maintenance.json à chaque requête
export const dynamic = "force-dynamic";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

// Metadata sitewide générique — le title/description/OG/alternates par page
// sont désormais portés par chaque layout.js (statique) ou generateMetadata
// (pages routées par locale sous src/app/[locale]/**, voir le plan SEO
// multilingue) — plus jamais par ce layout racine.
export const metadata = {
  metadataBase: new URL(SITE_URL),
  robots: { index: true, follow: true },
  icons: {
    icon: "/images/favicon/favicon.png",
    shortcut: "/images/favicon/favicon.png",
    apple: "/images/favicon/favicon.png",
  },
};

// Toutes les pages publiques de contenu sont désormais routées par locale
// sous src/app/[locale]/** (voir le plan SEO multilingue) — leur Header/
// Footer est rendu par src/app/[locale]/layout.js, pas ici. Seule
// /entree-residence reste hors de ce routing (page noindex, hors sitemap) et
// continue de recevoir son Header/Footer depuis ce layout racine.
const NON_LOCALE_PUBLIC_PATHS = ["/entree-residence"];
const NON_DEFAULT_LOCALES = ["en", "ar", "zh", "ja", "ko"];

function isLocaleRoutedPath(pathname) {
  const stripped =
    pathname.replace(new RegExp(`^/(${NON_DEFAULT_LOCALES.join("|")})(?=/|$)`), "") || "/";
  return !NON_LOCALE_PUBLIC_PATHS.includes(stripped);
}

export default async function RootLayout({ children }) {
  const headersList = await headers();

  // Next.js 16 : "x-pathname" (custom middleware header) ne passe plus.
  // Fallback sur "x-invoke-path" (header interne Next.js) ou null.
  const rawPathname =
    headersList.get("x-pathname") ||
    headersList.get("x-invoke-path") ||
    null;

  const pathname = rawPathname ?? "/";

  // Le mode maintenance (redirection vers /maintenance) est géré par
  // middleware.js, seul endroit fiable pour connaître le pathname — voir
  // ce fichier pour le contexte (le fallback de pathname ci-dessus, utilisé
  // uniquement pour l'affichage Header/Footer, n'est pas assez fiable pour
  // une redirection de sécurité).
  const isAdminArea =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/reception-mails-correspondance-privee");
  const showSiteNav =
    !isAdminArea && pathname !== "/maintenance" && !isLocaleRoutedPath(pathname);

  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Maya l'abdel®",
    alternateName: "Maya l'abdel Luxury Honey",
    url: SITE_URL,
    logo: `${SITE_URL}/images/favicon/favicon.png`,
    email: "contact@mayalabdel.com",
    address: {
      "@type": "PostalAddress",
      streetAddress: "79 Avenue Leconte de Lisle",
      postalCode: "97490",
      addressLocality: "Sainte-Clotilde",
      addressRegion: "La Réunion",
      addressCountry: "FR",
    },
  };

  return (
    <html lang="fr" className={cormorant.variable}>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <LanguageProvider>
          {/* Le bouton « Retour » n'est PLUS monté ici. Placé dans ce layout
              racine, il s'affichait sur la totalité du site — pages publiques
              comprises — alors qu'il ne doit exister que dans l'espace privé.
              Il vit désormais dans src/app/admin/layout.js, ce qui le rend
              structurellement incapable d'atteindre une page publique. */}
          {/* showSiteNav n'est vrai que pour les routes NON routees par locale
              (aujourd'hui la seule /entree-residence) : elles recoivent leur
              Header/Footer d'ici, alors que les pages [locale]/** les tiennent
              de src/app/[locale]/layout.js.

              MobileMenu, rendu par ce Header, utilise les hooks de navigation
              next-intl (@/i18n/navigation). Ces hooks exigent un
              NextIntlClientProvider : sans lui ils levent une exception et la
              page entiere renvoie une 500. Les pages [locale]/** ont deja le
              leur, d'ou ce provider limite a cette seule branche — locale "fr"
              car ces routes ne sont pas traduites, et sans messages car aucun
              de ces composants n'appelle useTranslations. */}
          {showSiteNav ? (
            <NextIntlClientProvider locale="fr">
              <Header />
              <main className="min-h-screen pt-[80.47px] min-[857px]:pt-[121.8px]">
                {children}
              </main>
              <Footer />
            </NextIntlClientProvider>
          ) : (
            <main className="">{children}</main>
          )}
        </LanguageProvider>
      </body>
    </html>
  );
}
