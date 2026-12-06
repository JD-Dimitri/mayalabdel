// Calculs métier du module de gestion des récoltes — fonctions PURES
// (aucun accès disque, aucune dépendance Next) : testées par
// tests/gestion/*.test.mjs et réutilisées côté serveur comme côté interface.
//
// Règles :
//  - les pourcentages ne sont JAMAIS stockés : toujours recalculés ;
//  - division par zéro => 0 (jamais NaN ni Infinity à l'écran) ;
//  - un champ non renseigné reste null : on ne devine rien.

/** "08:30" | "8h30" | "08h30" -> minutes depuis minuit, ou null. */
export function parseTime(value) {
  if (typeof value !== "string") return null;
  const m = value.trim().match(/^(\d{1,2})\s*[:hH]\s*(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/**
 * Durée entre deux horaires réellement saisis.
 * Fin antérieure au début : null (pas de supposition de récolte de nuit).
 */
export function durationMinutes(start, end) {
  const s = parseTime(start);
  const e = parseTime(end);
  if (s === null || e === null || e < s) return null;
  return e - s;
}

/** 188 -> "3 h 08" ; null -> "" */
export function formatDuration(minutes) {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h} h ${String(m).padStart(2, "0")}`;
}

/** Division sûre : 0 si le dénominateur est nul ou invalide. */
export function safeRatio(part, total) {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0) return 0;
  return part / total;
}

/** 25.797… -> "25,8 %" (une décimale, virgule française). */
export function formatPercent(value, decimals = 1) {
  const v = Number.isFinite(value) ? value : 0;
  return `${v.toFixed(decimals).replace(".", ",")} %`;
}

/** 17250 (g) -> "17,25 kg" */
export function formatKg(grams) {
  const g = Number.isFinite(grams) ? grams : 0;
  return `${(g / 1000).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg`;
}

function num(value) {
  const n = typeof value === "string" ? Number(value.replace(",", ".")) : Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

/**
 * Statistiques de production à partir des lignes de production
 * (une ligne = variété × type de produit × poids unitaire).
 *
 * @param {Array<{varietyId:string, quantity:number, unitWeightG:number}>} lines
 * @param {Array<{id:string, code:string, name:string, color?:string}>} varieties
 * @returns {{ totalCount:number, totalMassG:number, empty:boolean,
 *            rows:Array<{varietyId,code,name,color,count,massG,pctCount,pctMass}> }}
 *
 * Deux pourcentages distincts : en nombre de produits et en masse — ils
 * diffèrent dès que les conditionnements ne sont pas identiques.
 */
export function productionStats(lines, varieties) {
  const byVariety = new Map();
  for (const line of lines || []) {
    const qty = Math.floor(num(line.quantity));
    const mass = qty * num(line.unitWeightG);
    const prev = byVariety.get(line.varietyId) || { count: 0, massG: 0 };
    byVariety.set(line.varietyId, { count: prev.count + qty, massG: prev.massG + mass });
  }
  let totalCount = 0;
  let totalMassG = 0;
  for (const v of byVariety.values()) {
    totalCount += v.count;
    totalMassG += v.massG;
  }
  // Ordre stable : celui du référentiel des variétés (la couleur suit
  // l'entité, jamais son rang), puis variétés inconnues éventuelles.
  const order = (varieties || []).map((v) => v.id);
  const ids = [...byVariety.keys()].sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia === -1 ? 1e9 : ia) - (ib === -1 ? 1e9 : ib);
  });
  const rows = ids.map((id) => {
    const v = (varieties || []).find((x) => x.id === id) || { code: "?", name: "Variété inconnue", color: "#9c9c9c" };
    const { count, massG } = byVariety.get(id);
    return {
      varietyId: id,
      code: v.code,
      scientificName: v.scientificName || "",
      colorCode: v.colorCode || "",
      name: v.name,
      color: v.color || "#9c9c9c",
      count,
      massG,
      pctCount: safeRatio(count, totalCount) * 100,
      pctMass: safeRatio(massG, totalMassG) * 100,
    };
  });
  return { totalCount, totalMassG, empty: totalCount === 0, rows };
}

/** Somme des quantités d'une récolte (sert au segment GGG des références). */
export function harvestTotal(lines) {
  return (lines || []).reduce((sum, l) => sum + Math.floor(num(l.quantity)), 0);
}

/** Somme des quantités d'une variété dans une récolte (segment TTT). */
export function varietyTotal(lines, varietyId) {
  return harvestTotal((lines || []).filter((l) => l.varietyId === varietyId));
}

/** Suffixe ordinal français : 1 -> "1re", 2 -> "2e". */
export function ordinalFr(n) {
  if (!Number.isFinite(n) || n < 1) return "";
  return n === 1 ? "1re" : `${n}e`;
}
