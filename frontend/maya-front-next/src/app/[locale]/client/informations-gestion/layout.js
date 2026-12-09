// Espace client privé (accès par code) : jamais indexé.
import "@/styles/private-spaces.css";

export const metadata = {
  title: "Espace client — Maya l’abdel®",
  robots: { index: false, follow: false },
  // Aperçu du lien (WhatsApp, e-mail…) : logo réduit d'un tiers (2/3 de la largeur), centré.
  openGraph: {
    title: "Espace client — Maya l’abdel®",
    images: [{ url: "/images/og/espace-client.png?v=20261206", width: 768, height: 768, alt: "Maya l’abdel®" }],
  },
};

export default function Layout({ children }) {
  return children;
}
