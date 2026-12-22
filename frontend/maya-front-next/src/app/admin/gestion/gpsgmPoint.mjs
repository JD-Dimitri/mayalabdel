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

// Demande du 22/12 : le point GPS et la synthèse du rucher s'enregistrent séparément.
/** Champs de la fiche rucher saisis avec le point GPS (jamais dans la synthèse). */
export const APIARY_IN_POINT = ["displayName", "commune", "sector", "place"];
const GPS_KEYS = ["name", "address", "lat", "lon", "altitudeM", "note", "terrain"];
const inPoint = (o) => Object.fromEntries(APIARY_IN_POINT.map((k) => [k, blank(o?.[k])]));
const outOfPoint = (o) => Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(([k]) => !APIARY_IN_POINT.includes(k)));

/** Partie « point GPS » d'un point ouvert. */
export function gpsPart(p) {
  return { ...Object.fromEntries(GPS_KEYS.map((k) => [k, p?.[k] ?? ""])), apiary: inPoint(p?.apiary) };
}
/** Partie « synthèse » : relief saisi, fiche rucher, publication. */
export function synthesisPart(p) {
  return { geo: { ...(isObj(p?.geo) ? p.geo : {}) }, apiary: outOfPoint(p?.apiary) };
}
/** Réunit le point GPS de `a` et la synthèse de `b` (l'autre partie n'est jamais perdue ni enregistrée). */
export function joinParts(a, b) {
  const g = gpsPart(a), s = synthesisPart(b);
  return { ...a, ...g, geo: s.geo, apiary: { ...s.apiary, ...g.apiary } };
}
export const samePart = (part, a, b) => JSON.stringify(part(a)) === JSON.stringify(part(b));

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

// Île de La Réunion : la recherche de point de récolte est limitée à l'île.
export const REUNION_BOUNDS = { south: -21.4, north: -20.86, west: 55.2, east: 55.85 };
export const inReunion = (lat, lon) => Number.isFinite(Number(lat)) && Number.isFinite(Number(lon))
  && Number(lat) >= REUNION_BOUNDS.south && Number(lat) <= REUNION_BOUNDS.north && Number(lon) >= REUNION_BOUNDS.west && Number(lon) <= REUNION_BOUNDS.east;
const STOP_WORDS = new Set(["de", "du", "des", "la", "le", "les", "l", "d", "a", "au", "aux", "et", "en", "sur", "sous", "pres", "vers", "chez"]);

/**
 * Points GPSGM enregistrés correspondant à la recherche (accents ignorés), mot par mot :
 * « ruche saint pierre » trouve « Rucher de Saint-Pierre », « Ruches de Saint-Leu »…
 * Un mot correspond s'il commence un mot du point (ruche -> rucher). Les points qui
 * contiennent le plus de mots passent en premier ; seuls les points de La Réunion sont proposés.
 */
export function searchSites(sites, q, max = 8) {
  const all = fold(q);
  if (all.length < 2) return [];
  const words = all.split(" ").filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  if (!words.length) return [];
  return (Array.isArray(sites) ? sites : [])
    .filter((s) => s && ![s.lat, s.lon].some((v) => v === null || v === undefined || v === "") && inReunion(s.lat, s.lon))
    .map((s) => {
      const hay = fold([s.name, s.apiary?.displayName, s.apiary?.commune, s.apiary?.city, s.apiary?.place, s.address].filter(Boolean).join(" "));
      const hayWords = hay.split(" ");
      const hits = words.filter((w) => hayWords.some((h) => h.startsWith(w))).length;
      return { s, hits, whole: hay.includes(all) };
    })
    // Un seul mot : il suffit ; plusieurs mots : au moins deux doivent correspondre (sinon « saint » ramène tous les Saint-…).
    .filter((x) => x.whole || x.hits >= Math.min(2, words.length))
    .sort((x, y) => Number(y.whole) - Number(x.whole) || y.hits - x.hits)
    .slice(0, max)
    .map(({ s, hits }) => ({ kind: "point", siteId: s.id, lat: Number(s.lat), lon: Number(s.lon), hits, label: [s.name, s.apiary?.commune, s.apiary?.place].filter(Boolean).join(" — ") }));
}

// ── Captage automatique après le clic sur la carte (11/12) ──────────────────
// Altitude et relief (rayon 1 km), climat 12 mois, météo du moment, adresse.
// Règle : seuls les champs ENCORE VIDES sont remplis — rien de ce que
// l'administrateur a déjà saisi (même pendant le captage) n'est écrasé.
const isEmpty = (v) => v === null || v === undefined || String(v).trim() === "";
const DIR_FR = { N: "nord", NE: "nord-est", E: "est", SE: "sud-est", S: "sud", SO: "sud-ouest", O: "ouest", NO: "nord-ouest" };

const KIND_FR = { plat: "Terrain plat", vallonne: "Terrain vallonné", montagneux: "Terrain montagneux", pentu: "Terrain pentu", escarpe: "Terrain escarpé" };
/** Description courte (quelques mots) proposée dans « Description du relief ». */
export function reliefShort(r) {
  if (!isObj(r)) return "";
  const p = [];
  if (KIND_FR[r.kind]) p.push(KIND_FR[r.kind]);
  if (DIR_FR[r.exposure]) p.push(`versant ${DIR_FR[r.exposure]}`);
  if (Number.isFinite(r.slopePct)) p.push(`pente ${r.slopePct} %`);
  if (Number.isFinite(r.altitudeM)) p.push(`${Math.round(r.altitudeM)} m d'altitude`);
  return p.length ? `${p.join(", ")}.` : "";
}

// Secteur (micro-régions de La Réunion) d'après la commune captée.
const SECTOR_OF = { nord: ["saint denis", "sainte marie", "sainte suzanne"],
  est: ["saint andre", "bras panon", "saint benoit", "la plaine des palmistes", "sainte rose", "salazie"],
  ouest: ["le port", "la possession", "saint paul", "trois bassins", "saint leu"],
  sud: ["saint pierre", "le tampon", "entre deux", "saint joseph", "saint philippe", "petite ile", "saint louis", "cilaos", "l etang sale", "les avirons"] };
export function sectorOfCommune(c) {
  const f = fold(c);
  if (!f) return "";
  for (const [k, list] of Object.entries(SECTOR_OF)) if (list.some((n) => f === n || f.startsWith(`${n} `))) return k;
  return "";
}

// Trait de côte simplifié de La Réunion (sens horaire depuis Saint-Denis) : distance à la mer à ±2 km environ.
const COAST = [[-20.878, 55.448], [-20.888, 55.515], [-20.903, 55.607], [-20.945, 55.665], [-20.965, 55.695], [-21.035, 55.725], [-21.128, 55.793], [-21.2, 55.822],
  [-21.25, 55.835], [-21.32, 55.82], [-21.36, 55.765], [-21.375, 55.72], [-21.38, 55.67], [-21.385, 55.62], [-21.38, 55.585], [-21.372, 55.55], [-21.345, 55.475],
  [-21.32, 55.43], [-21.29, 55.37], [-21.265, 55.33], [-21.215, 55.3], [-21.17, 55.288], [-21.1, 55.24], [-21.055, 55.222], [-21.03, 55.225], [-21.005, 55.27],
  [-20.935, 55.29], [-20.925, 55.33], [-20.895, 55.38], [-20.878, 55.448]];
export function seaDistanceKm(lat, lon) {
  const la = Number(lat), lo = Number(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo) || la < -21.42 || la > -20.84 || lo < 55.19 || lo > 55.87) return null;
  const kx = 111.32 * Math.cos((la * Math.PI) / 180), ky = 110.57;
  let best = Infinity;
  for (let i = 0; i < COAST.length - 1; i++) {
    const ax = (COAST[i][1] - lo) * kx, ay = (COAST[i][0] - la) * ky, bx = (COAST[i + 1][1] - lo) * kx, by = (COAST[i + 1][0] - la) * ky;
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return Math.round(best * 10) / 10;
}

/** Texte de relief détaillé (bloc « données captées »). */
export function reliefSummary(r) {
  if (!isObj(r) || !Number.isFinite(r.altitudeM)) return "";
  const parts = [`Altitude ${r.altitudeM} m`];
  if (Number.isFinite(r.minM) && Number.isFinite(r.maxM)) parts.push(`de ${r.minM} à ${r.maxM} m dans un rayon de ${Math.round((r.radiusM || 1000) / 1000)} km (dénivelé ${r.dropM} m)`);
  if (Number.isFinite(r.slopePct)) parts.push(`pente moyenne ${r.slopePct} %`);
  if (r.exposure && DIR_FR[r.exposure]) parts.push(`versant orienté ${DIR_FR[r.exposure]}`);
  return `${parts.join(", ")}. Mesure automatique (modèle de terrain Copernicus 90 m, Open-Meteo).`;
}

/** Météo du captage en une ligne. */
export function weatherSummary(w) {
  if (!isObj(w)) return "";
  const p = [];
  if (w.conditions) p.push(w.conditions);
  if (Number.isFinite(w.temperatureC)) p.push(`${w.temperatureC} °C`);
  if (Number.isFinite(w.humidityPct)) p.push(`humidité ${w.humidityPct} %`);
  if (Number.isFinite(w.rainMm)) p.push(`pluie ${w.rainMm} mm`);
  if (Number.isFinite(w.cloudPct)) p.push(`nuages ${w.cloudPct} %`);
  if (Number.isFinite(w.windKmh)) p.push(`vent ${w.windKmh} km/h${w.windDir ? ` ${w.windDir}` : ""}${Number.isFinite(w.gustKmh) ? ` (rafales ${w.gustKmh} km/h)` : ""}`);
  return p.join(" · ");
}

/** Même point ? (le captage d'un ancien clic ne doit jamais remplir un autre point). */
export function samePlace(p, a, eps = 1e-6) {
  const la = parseCoord(p?.lat), lo = parseCoord(p?.lon);
  return Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la - Number(a?.lat)) <= eps && Math.abs(lo - Number(a?.lon)) <= eps;
}

/**
 * Applique le résultat du captage (`/api/admin/gestion/terrain`, mode « analyse ») au point ouvert.
 * @returns {{ point: object, filled: string[] }} point complété et liste des champs remplis.
 */
export function applyCapture(p, a) {
  if (!isObj(p) || !isObj(a)) return { point: p, filled: [] };
  const out = { ...p, geo: { ...(isObj(p.geo) ? p.geo : {}) }, apiary: { ...(isObj(p.apiary) ? p.apiary : {}) } };
  const filled = [];
  const set = (obj, k, v, label) => { if (isEmpty(v)) return; if (isEmpty(obj[k])) { obj[k] = v; filled.push(label); } };
  const r = isObj(a.relief) ? a.relief : null;
  if (r) {
    if (Number.isFinite(r.altitudeM)) set(out, "altitudeM", String(Math.round(r.altitudeM)), "altitude");
    if (["plat", "vallonne", "montagneux", "pentu", "escarpe"].includes(r.kind)) set(out.geo, "terrainKind", r.kind, "type de terrain");
    if (Number.isFinite(r.slopePct)) set(out.geo, "slopePct", String(r.slopePct), "pente");
    if (DIR_FR[r.exposure]) set(out.geo, "exposure", r.exposure, "versant");
    set(out.geo, "reliefNotes", reliefShort(r), "description du relief");
  }
  set(out, "address", typeof a.address === "string" ? a.address : "", "adresse");
  const parts = isObj(a.addressParts) ? a.addressParts : {};
  set(out, "name", parts.place || parts.commune || "", "nom du lieu");
  set(out.apiary, "commune", parts.commune, "commune");
  set(out.apiary, "sector", sectorOfCommune(parts.commune || parts.city), "secteur");
  const sea = seaDistanceKm(a.lat, a.lon);
  if (sea !== null) set(out.geo, "seaDistanceKm", String(sea), "distance à la mer");
  set(out.apiary, "city", parts.city, "ville");
  set(out.apiary, "place", parts.place, "lieu-dit");
  set(out.apiary, "territory", parts.commune ? "La Réunion" : "", "territoire");
  // Données de captage conservées avec le point (relief, climat, météo) : remplacées à chaque nouveau captage.
  out.terrain = { relief: r, climate: isObj(a.climate) ? a.climate : null, weather: isObj(a.weather) ? a.weather : null, address: typeof a.address === "string" ? a.address : "", analysedAt: a.analysedAt || "" };
  if (out.terrain.climate) filled.push("climat sur 12 mois");
  if (out.terrain.weather) filled.push("météo du moment");
  return { point: out, filled };
}

/** Observation météo préremplie à partir de la météo du captage (à vérifier puis enregistrer par l'administrateur). */
export function observationFromWeather(siteId, w) {
  if (!isObj(w)) return null;
  const [date = "", time = ""] = String(w.time || "").split("T");
  const h = Number(time.slice(0, 2));
  const period = !Number.isFinite(h) || time === "" ? "" : h < 5 ? "Nuit" : h < 11 ? "Matin" : h < 14 ? "Midi" : h < 18 ? "Après-midi" : h < 22 ? "Soir" : "Nuit";
  const k = Number(w.windKmh);
  const intensity = !Number.isFinite(k) || w.windKmh === null ? "" : k < 2 ? "Calme" : k < 20 ? "Faible" : k < 39 ? "Modéré" : k < 62 ? "Fort" : "Très fort";
  const m = Number(date.slice(5, 7));
  const season = !m ? "" : m >= 5 && m <= 10 ? "Saison sèche (hiver austral)" : "Saison des pluies (été austral)";
  const n = (v) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? "" : String(v));
  return {
    siteId, date, time: time.slice(0, 5), period, conditions: blank(w.conditions), temperatureC: n(w.temperatureC), humidityPct: n(w.humidityPct), rainMm: n(w.rainMm),
    sunshine: Number.isFinite(Number(w.cloudPct)) && w.cloudPct !== null ? (w.cloudPct <= 20 ? "plein soleil" : w.cloudPct <= 60 ? "éclaircies" : "ciel couvert") : "",
    windKmh: n(w.windKmh), windDir: blank(w.windDir), intensity, season,
    description: `Relevé automatique au captage du point — ${blank(w.source) || "Open-Meteo"}.`, notes: Number.isFinite(Number(w.gustKmh)) && w.gustKmh !== null ? `Rafales ${w.gustKmh} km/h.` : "",
  };
}
