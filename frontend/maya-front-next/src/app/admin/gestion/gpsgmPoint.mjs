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

// ── Recherche d'un point de récolte (barre au-dessus de la carte GPSGM, 11/12) ──
const fold = (v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[-'’_.,;]+/g, " ").replace(/\s+/g, " ").trim();

/** « -21.1386, 55.6297 » (virgule, point-virgule ou espace) -> { lat, lon } ; null sinon ou hors limites. */
export function parseGpsQuery(q) {
  const m = String(q ?? "").trim().match(/^(-?\d{1,2}(?:[.,]\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:[.,]\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1].replace(",", ".")), lon = Number(m[2].replace(",", "."));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

/** Points GPSGM enregistrés dont le nom, le rucher, la commune, la ville ou le lieu-dit contient la recherche (accents ignorés). */
export function searchSites(sites, q, max = 8) {
  const needle = fold(q);
  if (needle.length < 2) return [];
  return (Array.isArray(sites) ? sites : [])
    .filter((s) => s && ![s.lat, s.lon].some((v) => v === null || v === undefined || v === "") && Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lon)))
    .filter((s) => fold([s.name, s.apiary?.displayName, s.apiary?.commune, s.apiary?.city, s.apiary?.place, s.address].filter(Boolean).join(" | ")).includes(needle))
    .slice(0, max)
    .map((s) => ({ kind: "point", siteId: s.id, lat: Number(s.lat), lon: Number(s.lon), label: [s.name, s.apiary?.commune, s.apiary?.place].filter(Boolean).join(" — ") }));
}
