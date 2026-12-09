import "@/styles/private-spaces.css";

export const metadata = {
  title: "Espace privé | Maya l'abdel®",
  description: "Espace privé Maya l'abdel®.",
  alternates: { canonical: "https://www.mayalabdel.com/reception-mails-correspondance-privee" },
  robots: { index: false, follow: false },
  openGraph: {
    title: "Espace privé | Maya l'abdel®",
    description: "Espace privé Maya l'abdel®.",
    url: "https://www.mayalabdel.com/reception-mails-correspondance-privee",
    siteName: "Maya l'abdel® — Luxury Honey",
    images: [{ url: "/images/residence-images/hero-image.png" }],
    locale: "fr_FR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Espace privé | Maya l'abdel®",
    description: "Espace privé Maya l'abdel®.",
    images: ["/images/residence-images/hero-image.png"],
  },
};

export default function Layout({ children }) {
  return children;
}
