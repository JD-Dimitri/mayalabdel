// Couleurs des variétés (demande d'Abdel, 06/12/2026).
//
// Chaque miel reçoit une couleur qui « parle » : Tan Rouge = rouge (RG),
// Cannelle Blanche = blanc (BN), Fleur Jaune = jaune (JN), Baie Rose = rose (RS).
// Pour un nouveau nom :
//   1. un mot de couleur dans le nom l'emporte (« fleur verte » -> vert) ;
//   2. sinon on décrit le nom par un thème (« miel de montagne » -> terre ->
//      marron MR ; forêt -> vert ; mer -> bleu…) ;
//   3. la couleur doit être DIFFÉRENTE de celles déjà prises : sinon on essaie
//      ses voisines (rouge pris -> bordeaux, corail…), puis n'importe quelle
//      couleur libre.
// Le code couleur (RG, BN…) est un repère visuel du back-office : il ne
// remplace PAS le code variété des références (TR001-089/345 reste tel quel).

export const COLORS = [
  { key: "rouge", code: "RG", label: "Rouge", hex: "#c0452f" },
  { key: "blanc", code: "BN", label: "Blanc", hex: "#ece6d2" },
  { key: "jaune", code: "JN", label: "Jaune", hex: "#e8bb3c" },
  { key: "rose", code: "RS", label: "Rose", hex: "#e091a6" },
  { key: "marron", code: "MR", label: "Marron", hex: "#8a5a34" },
  { key: "vert", code: "VT", label: "Vert", hex: "#4fa060" },
  { key: "bleu", code: "BL", label: "Bleu", hex: "#4386cc" },
  { key: "orange", code: "OR", label: "Orange", hex: "#e47c2c" },
  { key: "violet", code: "VI", label: "Violet", hex: "#9466c0" },
  { key: "turquoise", code: "TQ", label: "Turquoise", hex: "#2db3a6" },
  { key: "bordeaux", code: "BX", label: "Bordeaux", hex: "#8e2b45" },
  { key: "corail", code: "CO", label: "Corail", hex: "#f07a68" },
  { key: "dore", code: "DR", label: "Doré", hex: "#c9a44a" },
  { key: "olive", code: "OL", label: "Olive", hex: "#8c8d3c" },
  { key: "indigo", code: "IN", label: "Indigo", hex: "#5a5fc0" },
  { key: "gris", code: "GR", label: "Gris", hex: "#a3a3a3" },
  { key: "ambre", code: "AM", label: "Ambre", hex: "#c7782a" },
  { key: "noir", code: "NR", label: "Noir", hex: "#5b5b5b" },
];
const BY_KEY = new Map(COLORS.map((c) => [c.key, c]));

// Mots de couleur explicites.
const COLOR_WORDS = {
  rouge: "rouge", rouges: "rouge", blanc: "blanc", blanche: "blanc", blancs: "blanc", blanches: "blanc",
  jaune: "jaune", jaunes: "jaune", rose: "rose", roses: "rose", marron: "marron", brun: "marron", brune: "marron",
  vert: "vert", verte: "vert", verts: "vert", vertes: "vert", bleu: "bleu", bleue: "bleu", bleus: "bleu",
  orange: "orange", violet: "violet", violette: "violet", mauve: "violet", noir: "noir", noire: "noir",
  dore: "dore", doree: "dore", or: "dore", gris: "gris", grise: "gris", turquoise: "turquoise",
  bordeaux: "bordeaux", corail: "corail", olive: "olive", indigo: "indigo", ambre: "ambre", pourpre: "bordeaux",
};
// Thèmes : on « décrit » le nom pour lui trouver une couleur.
const THEMES = {
  marron: ["montagne", "terre", "bois", "cafe", "chocolat", "chataigne", "caramel", "sol", "tronc", "ecorce", "piton", "rempart"],
  vert: ["foret", "arbre", "feuille", "herbe", "menthe", "eucalyptus", "the", "fougere", "prairie", "jardin", "bambou", "palmiste", "tamarin"],
  bleu: ["mer", "ocean", "ciel", "lagon", "riviere", "cascade", "eau", "bassin", "source", "lac"],
  jaune: ["soleil", "citron", "agrume", "mimosa", "tournesol", "ble"],
  orange: ["mangue", "papaye", "abricot", "goyave", "aube", "couchant", "safran", "curcuma"],
  rouge: ["feu", "volcan", "fraise", "cerise", "piment", "grenade", "framboise", "lave"],
  rose: ["litchi", "letchi", "jamrosa", "pitaya", "fleur de cerisier", "hibiscus"],
  violet: ["lavande", "lilas", "myrtille", "aubergine", "glycine", "orchidee"],
  blanc: ["coton", "neige", "nuage", "lait", "vanille", "jasmin", "acacia", "coco"],
  turquoise: ["corail", "recif"],
  noir: ["nuit", "charbon", "cendre"],
  dore: ["miel d'or", "lumiere", "tresor"],
};
// Voisines à essayer quand la couleur idéale est déjà prise.
const NEIGHBOURS = {
  rouge: ["bordeaux", "corail", "orange"], blanc: ["gris", "dore"], jaune: ["dore", "ambre", "orange"],
  rose: ["corail", "violet"], marron: ["ambre", "olive", "dore"], vert: ["olive", "turquoise"],
  bleu: ["turquoise", "indigo"], orange: ["ambre", "corail"], violet: ["indigo", "rose"],
  turquoise: ["bleu", "vert"], noir: ["gris", "indigo"], dore: ["ambre", "jaune"],
};

// Couleurs fixées par Abdel pour les miels existants.
const PRESETS = { "tan rouge": "rouge", "cannelle blanche": "blanc", "fleur jaune": "jaune", "baie rose": "rose" };

export function normalizeName(s) {
  return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
}

export function colorByKey(key) {
  return BY_KEY.get(key) || null;
}

/** Couleur « idéale » d'un nom, sans tenir compte des couleurs prises. */
export function idealColorKey(name) {
  const n = normalizeName(name);
  if (PRESETS[n]) return { key: PRESETS[n], reason: "couleur fixée" };
  const words = n.replace(/'/g, " ").split(" ");
  for (const w of words) if (COLOR_WORDS[w]) return { key: COLOR_WORDS[w], reason: `mot « ${w} »` };
  for (const [key, list] of Object.entries(THEMES)) {
    for (const t of list) {
      if (t.includes(" ") ? n.includes(t) : words.includes(t)) return { key, reason: `${t} -> ${key}` };
    }
  }
  return { key: null, reason: "aucun indice dans le nom" };
}

/**
 * Couleur à attribuer : idéale si libre, sinon une voisine, sinon la première
 * couleur libre. `taken` = clés déjà utilisées par les autres variétés.
 * @returns {{key:string, code:string, label:string, hex:string, reason:string}}
 */
export function suggestColor(name, taken = []) {
  const used = new Set(taken);
  const { key, reason } = idealColorKey(name);
  const candidates = key ? [key, ...(NEIGHBOURS[key] || [])] : [];
  for (const k of candidates) {
    if (!used.has(k)) return { ...BY_KEY.get(k), reason: k === key ? reason : `${reason} (déjà prise : ${k})` };
  }
  const free = COLORS.find((c) => !used.has(c.key));
  if (free) return { ...free, reason: key ? `${reason} ; couleurs voisines prises` : reason };
  // Plus de couleur libre : on réutilise (cas extrême, > 18 variétés).
  const fallback = COLORS[used.size % COLORS.length];
  return { ...fallback, reason: "toutes les couleurs sont prises" };
}

const STOP = new Set(["miel", "miels", "de", "du", "des", "la", "le", "les", "l", "d", "et", "a", "au", "aux", "essence"]);

/** Code variété automatique : initiales des deux premiers mots utiles (Fleur Rouge -> FR). */
export function autoVarietyCode(name, takenCodes = []) {
  const used = new Set(takenCodes.map((c) => String(c).toUpperCase()));
  const words = normalizeName(name).replace(/'/g, " ").split(" ").filter((w) => w && !STOP.has(w));
  const letters = words.join("").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!letters) return null;
  const tries = [];
  if (words.length >= 2) tries.push((words[0][0] + words[1][0]).toUpperCase());
  tries.push(letters.slice(0, 2));
  for (let i = 1; i < letters.length; i += 1) tries.push((letters[0] + letters[i]).toUpperCase());
  for (const t of tries) if (t.length === 2 && !used.has(t)) return t;
  for (let d = 2; d < 100; d += 1) {
    const t = `${letters.slice(0, 2)}${d}`;
    if (!used.has(t)) return t;
  }
  return null;
}
