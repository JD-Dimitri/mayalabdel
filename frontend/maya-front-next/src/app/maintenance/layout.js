export const metadata = {
  title: "Maintenance en cours | Maya l'abdel®",
  description: "Le site Maya l'abdel® est en cours de maintenance.",
  alternates: { canonical: "https://www.mayalabdel.com/maintenance" },
  robots: { index: false, follow: false },
  openGraph: {
    title: "Maintenance en cours | Maya l'abdel®",
    description: "Le site Maya l'abdel® est en cours de maintenance.",
    url: "https://www.mayalabdel.com/maintenance",
    siteName: "Maya l'abdel® — Luxury Honey",
    images: [{ url: "/images/residence-images/hero-image.png" }],
    locale: "fr_FR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Maintenance en cours | Maya l'abdel®",
    description: "Le site Maya l'abdel® est en cours de maintenance.",
    images: ["/images/residence-images/hero-image.png"],
  },
};

export default function Layout({ children }) {
  return children;
}
