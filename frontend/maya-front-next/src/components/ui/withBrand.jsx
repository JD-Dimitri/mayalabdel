import LogoText from "@/components/ui/LogoText";

const BRAND_MARKER = "Maya l'abdel®";

// Segment insécable : un texte placé entre [[ et ]] dans translations.js est
// rendu d'un seul tenant (white-space: nowrap), quelle que soit la largeur de
// l'écran. Sert à garder « Maya l'abdel® » sur la même ligne que l'expression
// qui l'accompagne (ex. « les miels endémiques Maya l'abdel® ») dans un texte
// courant dont les retours à la ligne ne sont pas fixés. Le segment doit rester
// court : plus large que l'écran, il serait rogné au lieu de passer à la ligne.
const NOWRAP_PATTERN = /\[\[(.+?)\]\]/;

function renderBrand(text, keyPrefix = "brand") {
  if (!text.includes(BRAND_MARKER)) return text;

  const parts = text.split(BRAND_MARKER);
  const result = [];

  parts.forEach((part, index) => {
    if (part) result.push(part);
    if (index < parts.length - 1) {
      result.push(
        <strong key={`${keyPrefix}-${index}`} className="font-bold">
          <LogoText />
        </strong>
      );
    }
  });

  return result;
}

export default function withBrand(text) {
  if (typeof text !== "string" || !NOWRAP_PATTERN.test(text)) {
    return typeof text === "string" ? renderBrand(text) : text;
  }

  // split avec un groupe capturant : les indices impairs sont les segments
  // insécables, les indices pairs le texte libre qui les entoure.
  return text.split(/\[\[(.+?)\]\]/).map((segment, index) => {
    if (!segment) return null;
    const content = renderBrand(segment, `brand-${index}`);
    return index % 2 === 1 ? (
      <span key={`nowrap-${index}`} style={{ whiteSpace: "nowrap" }}>
        {content}
      </span>
    ) : (
      <span key={`text-${index}`}>{content}</span>
    );
  });
}
