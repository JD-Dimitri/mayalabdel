import LogoText from "@/components/ui/LogoText";

const BRAND_MARKER = "Maya l'abdel®";

// Segment insécable : un texte placé entre [[ et ]] dans translations.js est
// rendu d'un seul tenant (white-space: nowrap), quelle que soit la largeur de
// l'écran. Sert à garder « Maya l'abdel® » sur la même ligne que l'expression
// qui l'accompagne (ex. « les miels endémiques Maya l'abdel® ») dans un texte
// courant dont les retours à la ligne ne sont pas fixés. Le segment doit rester
// court : plus large que l'écran, il serait rogné au lieu de passer à la ligne.
const NOWRAP_PATTERN = /\[\[(.+?)\]\]/;

// « Luxury Honey » placé juste après la marque, avec ou sans tiret séparateur
// (« — », « – » ou « - ») : le tiret est supprimé à l'affichage.
const LUXURY_SUFFIX = /^\s*(?:[—–-]\s*)?Luxury Honey/;

// Rendu « Maya l'abdel® Luxury Honey » :
//  - espace entre ® et Luxury réduite DE MOITIÉ : espace insécable rendue à
//    50 % de la taille de police, donc exactement la moitié de la largeur
//    d'une espace normale, toujours visible, sans jamais coller ® et Luxury
//    ni les séparer en fin de ligne ;
//  - « Luxury Honey » jamais en italique, même dans un paragraphe italique ;
//  - couleur, taille et police héritées du texte : seul le style change ;
//  - l'espace entre Luxury et Honey reste celle du texte.
function renderLuxurySuffix(text, key) {
  const match = text.match(LUXURY_SUFFIX);
  if (!match) return null;
  return [
    <span key={`${key}-sp`} aria-hidden="true" style={{ fontSize: "50%" }}>{" "}</span>,
    <span key={`${key}-lh`} style={{ fontStyle: "normal" }}>Luxury Honey</span>,
    text.slice(match[0].length),
  ];
}

function renderBrand(text, keyPrefix = "brand", startsAfterBrand = false) {
  const result = [];
  const parts = text.split(BRAND_MARKER);

  parts.forEach((part, index) => {
    // Le texte qui suit une marque (ou qui commence un segment juste après une
    // marque, cas « Maya l'abdel®]] Luxury Honey ») peut porter le suffixe.
    const followsBrand = index > 0 || startsAfterBrand;
    const suffix = followsBrand ? renderLuxurySuffix(part, `${keyPrefix}-${index}`) : null;
    if (suffix) result.push(...suffix.filter(Boolean));
    else if (part) result.push(part);

    if (index < parts.length - 1) {
      result.push(
        <strong key={`${keyPrefix}-${index}`} className="font-bold">
          <LogoText />
        </strong>
      );
    }
  });

  return result.length === 1 && typeof result[0] === "string" ? result[0] : result;
}

export default function withBrand(text) {
  if (typeof text !== "string") return text;
  if (!NOWRAP_PATTERN.test(text)) return renderBrand(text);

  // split avec un groupe capturant : les indices impairs sont les segments
  // insécables, les indices pairs le texte libre qui les entoure.
  const segments = text.split(/\[\[(.+?)\]\]/);
  return segments.map((segment, index) => {
    if (!segment) return null;
    const afterBrand = index > 0 && (segments[index - 1] || "").endsWith(BRAND_MARKER);
    const content = renderBrand(segment, `brand-${index}`, afterBrand);
    return index % 2 === 1 ? (
      <span key={`nowrap-${index}`} style={{ whiteSpace: "nowrap" }}>
        {content}
      </span>
    ) : (
      <span key={`text-${index}`}>{content}</span>
    );
  });
}
