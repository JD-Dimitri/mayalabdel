// V9.2-A01/A02 — portail « Collaboration privée » : page d'orientation, sans donnée privée, non indexée.
// Feuille de style chargée par le layout serveur : présente avant l'affichage, même après un clic dans le menu.
import "../correspondance-privee/correspondance-v0.css";
import { PORTAIL } from "@/components/client/portailTextes.mjs";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = PORTAIL[locale] || PORTAIL.fr;
  return { title: `${t.titre1} ${t.titre2} — Maya l’abdel®`, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default function Layout({ children }) {
  return children;
}
