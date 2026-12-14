// Rendu unique de la marque "Maya l'abdel®" — référence visuelle : le footer.
// Gras et non-italique forcés en inline (l'emporte sur un parent en italique,
// ex. paragraphes de texte courant), pour une typographie uniforme partout
// où le nom de la marque est affiché comme logo.
export default function LogoText() {
  return (
    <strong style={{ fontWeight: 700, fontStyle: "normal" }}>
      Maya l&apos;abdel
      <sup style={{ fontSize: "0.35em", verticalAlign: "super", letterSpacing: 0 }}>®</sup>
    </strong>
  );
}
