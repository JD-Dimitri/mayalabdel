import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { LocaleRoutedLanguageProvider } from "@/context/LanguageContext";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import FooterGap from "@/components/layout/FooterGap";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <LocaleRoutedLanguageProvider>
        <Header />
        <main
          lang={locale}
          dir={locale === "ar" ? "rtl" : "ltr"}
          // `min-h-screen` retiré : il imposait à <main> une hauteur minimale de
          // 100vh. Sur une page dont le contenu est plus court que l'écran —
          // elegance-origines sur téléphone, par exemple — <main> s'étirait et
          // repoussait le footer, créant un grand vide sous le bouton vidéo.
          // /residence ne montrait pas le défaut parce que son contenu dépasse
          // 100vh et ne déclenche jamais l'étirement. Sans cette hauteur
          // imposée, le footer suit désormais le padding-bas de la section
          // (72px, la référence /residence) sur TOUTES les pages.
          className="luxury-editorial pt-[80.47px] min-[857px]:pt-[121.8px]"
        >
          {children}
        </main>
        <Footer />
        <FooterGap />
      </LocaleRoutedLanguageProvider>
    </NextIntlClientProvider>
  );
}
