import BackButton from "@/components/layout/BackButton";
import "@/styles/private-spaces.css";

export const metadata = {
  title: "Espace privé | Maya l'abdel®",
  description: "Espace privé Maya l'abdel®.",
  alternates: { canonical: "https://www.mayalabdel.com/admin" },
  robots: { index: false, follow: false },
  openGraph: {
    title: "Espace privé | Maya l'abdel®",
    description: "Espace privé Maya l'abdel®.",
    url: "https://www.mayalabdel.com/admin",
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
  // Seul point de montage du bouton « Retour » : ce layout ne couvre que
  // /admin/** — donc l'espace privé, /admin/gestion inclus (et /gestion, qui
  // y est redirigé par next.config.mjs). Aucune page publique ne passe ici.
  return (
    <div className="maya-admin">
      <BackButton />
      {children}
    </div>
  );
}
