export const metadata = {
  title: "Maya l'abdel® | Maya l'abdel®",
  description: "Maya l'abdel® — Luxury Honey.",
  alternates: { canonical: "https://www.mayalabdel.com/entree-residence" },
  robots: { index: false, follow: false },
  openGraph: {
    title: "Maya l'abdel® | Maya l'abdel®",
    description: "Maya l'abdel® — Luxury Honey.",
    url: "https://www.mayalabdel.com/entree-residence",
    siteName: "Maya l'abdel® — Luxury Honey",
    images: [{ url: "/images/residence-images/hero-image.png" }],
    locale: "fr_FR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Maya l'abdel® | Maya l'abdel®",
    description: "Maya l'abdel® — Luxury Honey.",
    images: ["/images/residence-images/hero-image.png"],
  },
};

export default function Layout({ children }) {
  return children;
}
