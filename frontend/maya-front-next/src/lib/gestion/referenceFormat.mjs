// Générateur CENTRALISÉ des références commerciales (traçabilité produit).
//
// Une référence commerciale est PRÉVISIBLE : elle identifie un produit et
// peut être imprimée sur le coffret, mais elle n'est JAMAIS un secret
// d'accès (voir clientCodes.mjs pour les codes secrets).
//
// Le format est un GABARIT paramétrable (réglage « Paramètres » du module),
// pas une chaîne figée dans plusieurs composants. Jetons disponibles :
//   {ANNEE}            année de récolte (4 chiffres)
//   {RECOLTE:n}        numéro de récolte, complété à n chiffres
//   {VARIETE}          code abrégé de la variété (ex. TR)
//   {NUM:n}            numéro individuel dans la variété, complété à n chiffres
//   {TOTAL_VARIETE:n}  nombre de produits de la variété dans la récolte
//   {TOTAL_RECOLTE:n}  nombre total de produits de la récolte
//   {NUM_RECOLTE:n}    numéro de la pièce dans toute la récolte (continu)
//   {DEBUT_SERIE:n}    premier numéro de la plage de la variété dans la récolte
//   {FIN_SERIE:n}      dernier numéro de la plage de la variété dans la récolte
//
// Largeur : n est un MINIMUM. Si une valeur a plus de chiffres (série > 999),
// la largeur s'élargit à la place de tronquer ; à l'intérieur d'une même série
// NUM est complété à la largeur du total pour que les références restent
// alignées (ex. 1 200 produits : 0001 … 1200).
//
// PROPOSITION NON VALIDÉE (décision 1 à confirmer avec Abdel) :
//   2026-R03-TR001-089/345

// DÉCISION ABDEL (05/12/2026) : la référence imprimée reste courte
// (TR001-089/345) ; l'année et le numéro de récolte sont tenus dans le
// back-office (en-têtes du tableau /gestion : année > récolte > codes), pas
// dans le code. L'unicité est donc garantie PAR RÉCOLTE (voir service.mjs).
export const LEGACY_TEMPLATE = "{VARIETE}{NUM:3}-{TOTAL_VARIETE:3}/{TOTAL_RECOLTE:3}";
// FORMAT OFFICIEL VALIDÉ PAR DIMITRI (06/12/2026) : 001-049/312, sans lettres.
//   001 : numéro de la pièce dans la récolte (numérotation continue de la
//         récolte : 1re variété 001…049, 2e variété 050…137, etc.)
//   049 : dernier numéro de la plage de la variété (fin de série)
//   312 : nombre total de pièces de la récolte
// La première pièce de chaque série porte donc exactement le code de la série
// (001-049/312, 050-137/312) et CHAQUE coffret garde un code qui lui est
// propre : la validité de 6 mois démarre coffret par coffret.
// Zéros initiaux, tiret et barre oblique sont conservés (chaîne de caractères).
export const DEFAULT_TEMPLATE = "{NUM_RECOLTE:3}-{FIN_SERIE:3}/{TOTAL_RECOLTE:3}";
export const OFFICIAL_TEMPLATE = DEFAULT_TEMPLATE;
/** Code gravé au format officiel (3 chiffres minimum par groupe ; plus si la récolte dépasse 999 pièces). */
export const OFFICIAL_CODE_RE = /^[0-9]{3,6}-[0-9]{3,6}\/[0-9]{3,6}$/;
export function isOfficialCode(code) { return OFFICIAL_CODE_RE.test(String(code || "").trim()); }
// Variante longue proposée puis écartée (conservée comme option de réglage).
export const LONG_TEMPLATE = "{ANNEE}-R{RECOLTE:2}-{VARIETE}{NUM:3}-{TOTAL_VARIETE:3}/{TOTAL_RECOLTE:3}";

const TOKEN_RE = /\{(ANNEE|RECOLTE|VARIETE|NUM_RECOLTE|NUM|TOTAL_VARIETE|TOTAL_RECOLTE|DEBUT_SERIE|FIN_SERIE)(?::(\d{1,2}))?\}/g;
const KNOWN = new Set(["ANNEE", "RECOLTE", "VARIETE", "NUM", "NUM_RECOLTE", "TOTAL_VARIETE", "TOTAL_RECOLTE", "DEBUT_SERIE", "FIN_SERIE"]);

function digits(n) {
  return String(Math.max(0, Math.floor(n))).length;
}

/**
 * Vérifie un gabarit. Erreurs bloquantes / avertissements.
 * @returns {{ ok:boolean, errors:string[], warnings:string[] }}
 */
export function validateTemplate(template) {
  const errors = [];
  const warnings = [];
  if (typeof template !== "string" || !template.trim()) {
    return { ok: false, errors: ["Le gabarit est vide."], warnings };
  }
  if (template.length > 120) errors.push("Le gabarit est trop long (120 caractères maximum).");
  const tokens = [...template.matchAll(/\{([^}]*)\}/g)].map((m) => m[1].split(":")[0]);
  for (const t of tokens) if (!KNOWN.has(t)) errors.push(`Jeton inconnu : {${t}}.`);
  if (!tokens.includes("NUM") && !tokens.includes("NUM_RECOLTE")) errors.push("Le jeton {NUM} ou {NUM_RECOLTE} (numéro individuel) est obligatoire.");
  if (!tokens.includes("VARIETE") && !tokens.includes("NUM_RECOLTE")) errors.push("Sans {VARIETE}, utilisez {NUM_RECOLTE} (numérotation continue de la récolte) pour que chaque code reste unique.");
  if (!tokens.includes("ANNEE")) warnings.push("Sans {ANNEE}, la même référence peut exister dans deux années : elle est distinguée par l'année et la récolte du back-office.");
  if (!tokens.includes("RECOLTE")) warnings.push("Sans {RECOLTE}, la même référence peut exister dans deux récoltes : elle est distinguée par la récolte du back-office.");
  if (/[<>"'`\\]/.test(template.replace(TOKEN_RE, ""))) errors.push("Caractères interdits dans le gabarit.");
  return { ok: errors.length === 0, errors, warnings };
}

/**
 * Formate UNE référence.
 * @param {string} template
 * @param {{year:number, harvestNumber:number, varietyCode:string, serial:number,
 *          varietyTotal:number, harvestTotal:number}} ctx
 */
export function formatReference(template, ctx) {
  const numWidthFloor = digits(Math.max(ctx.varietyTotal || 0, ctx.serial || 0));
  const start = ctx.varietyStart || 1;
  const globalNum = start + (ctx.serial || 1) - 1;
  const end = ctx.varietyEnd || start + (ctx.varietyTotal || 1) - 1;
  const harvestWidth = digits(Math.max(ctx.harvestTotal || 0, globalNum, end));
  return template.replace(TOKEN_RE, (_, name, padRaw) => {
    const pad = padRaw ? Number(padRaw) : 0;
    switch (name) {
      case "ANNEE": return String(ctx.year);
      case "RECOLTE": return String(ctx.harvestNumber).padStart(pad, "0");
      case "VARIETE": return String(ctx.varietyCode || "").toUpperCase();
      case "NUM": return String(ctx.serial).padStart(Math.max(pad, numWidthFloor), "0");
      case "TOTAL_VARIETE": return String(ctx.varietyTotal).padStart(pad, "0");
      case "TOTAL_RECOLTE": return String(ctx.harvestTotal).padStart(pad, "0");
      case "NUM_RECOLTE": return String(globalNum).padStart(Math.max(pad, harvestWidth), "0");
      case "DEBUT_SERIE": return String(start).padStart(Math.max(pad, harvestWidth), "0");
      case "FIN_SERIE": return String(end).padStart(Math.max(pad, harvestWidth), "0");
      default: return "";
    }
  });
}

/**
 * Références d'une série : numéros firstSerial … firstSerial+count-1.
 * @returns {string[]}
 */
export function buildSeriesReferences(template, ctx, firstSerial, count) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    out.push(formatReference(template, { ...ctx, serial: firstSerial + i }));
  }
  return out;
}

/**
 * Doublons : internes à la liste proposée et avec les références existantes.
 * @returns {string[]} références en collision (sans répétition)
 */
export function findCollisions(proposed, existing) {
  const seen = new Set();
  const existingSet = new Set(existing || []);
  const collisions = new Set();
  for (const ref of proposed) {
    if (seen.has(ref) || existingSet.has(ref)) collisions.add(ref);
    seen.add(ref);
  }
  return [...collisions];
}
