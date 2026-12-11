// État métier d'un point GPSGM côté écran (V5.4.34.8).
// Fonctions pures, sans React : partagées par TerrainTab et testées par
// tests/gestion/gpsgm.test.mjs. La validation définitive reste celle du
// serveur (saveHarvestSite / cleanGeo dans src/lib/gestion/service.mjs).

const blank = (v) => (v === null || v === undefined ? "" : String(v));
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** Coordonnée saisie (« -21,12 », « 0 », 0) -> nombre ; null si vide ; NaN si illisible. */
export function parseCoord(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim().replace(",", ".");
  if (s === "") return null;
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
}

/** Nouveau point, éventuellement placé par un clic sur la carte ({ lat, lon }). */
export function emptyPoint(pt = {}) {
  return { name: "", lat: blank(pt.lat), lon: blank(pt.lon), altitudeM: "", note: "", geo: { publish: "approx" }, apiary: {} };
}

/** Point enregistré -> état modifiable : valeurs nulles en "", 0 conservé, objets imbriqués copiés. */
export function editablePoint(s) {
  const src = isObj(s) ? s : {};
  const geo = isObj(src.geo) ? src.geo : {};
  return {
    ...src,
    name: blank(src.name),
    lat: blank(src.lat),
    lon: blank(src.lon),
    altitudeM: blank(src.altitudeM),
    note: blank(src.note),
    geo: { ...geo, publish:["approx", "exact", "none"].includes(geo.publish) ? geo.publish : "approx" },
    apiary: isObj(src.apiary) ? { ...src.apiary } : {},
  };
}

/** Contrôle avant envoi : message d'erreur en français, ou "" si le point est enregistrable. */
export function checkPoint(p) {
  if (!isObj(p)) return "Aucun point ouvert.";
  const lat = parseCoord(p.lat), lon = parseCoord(p.lon);
  if (lat === null || lon === null) return "Latitude et longitude obligatoires (ex. -21.1234 et 55.5678) : cliquez sur la carte ou saisissez-les.";
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) return "Latitude invalide : nombre entre -90 et 90 (virgule ou point acceptés).";
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) return "Longitude invalide : nombre entre -180 et 180 (virgule ou point acceptés).";
  const alt = blank(p.altitudeM).trim();
  if (alt !== "" && (!/^-?\d+$/.test(alt) || Number(alt) < -100 || Number(alt) > 4000)) return "Altitude invalide : nombre entier de mètres entre -100 et 4000.";
  return "";
}

/**
 * Publication du point exact au client :
 *  - "missing" : « exact » choisi sans cocher la validation (le serveur le ramènerait au point approché) ;
 *  - "confirm" : validation cochée et nouvelle par rapport au point enregistré -> confirmation explicite ;
 *  - ""        : rien à demander.
 */
export function needsExactConfirm(p, saved) {
  const g = isObj(p?.geo) ? p.geo : {};
  if (g.publish !== "exact") return "";
  if (g.publishExactConfirmed !== true) return "missing";
  const before = isObj(saved?.geo) ? saved.geo : {};
  return before.publish === "exact" && before.publishExactConfirmed === true ? "" : "confirm";
}
