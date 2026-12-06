// Espace client privé (accès par code) : jamais indexé.
export const metadata = {
  title: "Espace client — Maya l’abdel®",
  robots: { index: false, follow: false },
};

export default function Layout({ children }) {
  return children;
}
