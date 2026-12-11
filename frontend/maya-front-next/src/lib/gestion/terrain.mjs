// Relief, climat et adresse d'un point GPS de récolte (06/12).
//
// - Relief : altitudes Open-Meteo (modèle numérique de terrain Copernicus, 90 m)
//   en grille dans un RAYON DE 1 KM autour du point : centre + 4 anneaux
//   (250, 500, 750, 1000 m) × 8 directions = 33 points en un seul appel.
//   On en tire : altitude, minimum, maximum, dénivelé, pente moyenne autour
//   du point et exposition (direction de la plus forte descente).
// - Climat : archives Open-Meteo des 12 derniers mois au point (température
//   moyenne, mois le plus frais / le plus chaud, cumul de pluie, mois le plus
//   arrosé et le plus sec).
// - Adresse : OpenStreetMap Nominatim (recherche d'adresse et adresse
//   approximative d'un point), en-tête générique, une requête à la fois.
//
// Aucune clé n'est nécessaire. `fetchImpl` est injectable pour les tests.

const EARTH_M = 6371000;
const RINGS = [250, 500, 750, 1000];
const DIRS = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
const UA = "MayaGestion/1.0 (outil interne de tracabilite)";

const r1 = (n) => Math.round(n * 10) / 10;
const r6 = (n) => Math.round(Number(n) * 1e6) / 1e6;

export function checkPoint(lat, lon) {
  const la = Number(lat), lo = Number(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo) || la < -90 || la > 90 || lo < -180 || lo > 180) {
    const e = new Error("Point GPS invalide (latitude -90 à 90, longitude -180 à 180)."); e.status = 400; throw e;
  }
  return { lat: r6(la), lon: r6(lo) };
}

/** Point à `dist` mètres dans la direction `bearingDeg` (0 = nord, sens horaire). */
export function offsetPoint(lat, lon, dist, bearingDeg) {
  const b = (bearingDeg * Math.PI) / 180;
  const dLat = (dist * Math.cos(b)) / EARTH_M;
  const dLon = (dist * Math.sin(b)) / (EARTH_M * Math.cos((lat * Math.PI) / 180));
  return { lat: r6(lat + (dLat * 180) / Math.PI), lon: r6(lon + (dLon * 180) / Math.PI) };
}

/** Grille du rayon de 1 km : [centre, puis anneau par anneau, 8 directions]. */
export function reliefGrid(lat, lon) {
  const pts = [{ lat, lon, ring: 0, dir: null }];
  for (const d of RINGS) DIRS.forEach((dir, k) => pts.push({ ...offsetPoint(lat, lon, d, k * 45), ring: d, dir }));
  return pts;
}

/** Synthèse du relief à partir des altitudes de la grille (même ordre que reliefGrid). */
export function summarizeRelief(grid, elevations) {
  const pts = grid.map((p, i) => ({ ...p, h: Number(elevations[i]) })).filter((p) => Number.isFinite(p.h));
  const c = pts.find((p) => p.ring === 0);
  if (!c || pts.length < 9) return null;
  const hs = pts.map((p) => p.h);
  const min = Math.min(...hs), max = Math.max(...hs);
  const mean = hs.reduce((a, b) => a + b, 0) / hs.length;
  // Pente autour du point : moyenne des pentes centre -> anneau de 250 m.
  const first = pts.filter((p) => p.ring === RINGS[0]);
  const slopes = first.map((p) => Math.abs(p.h - c.h) / RINGS[0]);
  const slope = slopes.length ? slopes.reduce((a, b) => a + b, 0) / slopes.length : 0;
  // Exposition : direction où le terrain descend le plus (versant).
  const lowest = first.reduce((a, b) => (b.h < a.h ? b : a), first[0]);
  const exposure = lowest && lowest.h < c.h - 2 ? lowest.dir : null;
  const pct = slope * 100;
  const kind = pct < 5 ? "plat" : pct < 15 ? "vallonne" : pct < 30 ? "pentu" : "escarpe";
  const profile = DIRS.map((dir) => ({ dir, h: RINGS.map((d) => pts.find((p) => p.ring === d && p.dir === dir)?.h ?? null) }));
  return {
    altitudeM: Math.round(c.h), minM: Math.round(min), maxM: Math.round(max), meanM: Math.round(mean),
    dropM: Math.round(max - min), slopePct: r1(pct), slopeDeg: r1((Math.atan(slope) * 180) / Math.PI),
    exposure, kind, radiusM: 1000, points: pts.length, profile,
  };
}

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
/** Synthèse climatique annuelle à partir des données journalières d'archive. */
export function summarizeClimate(daily) {
  const t = daily?.time || [];
  const tm = daily?.temperature_2m_mean || [], tx = daily?.temperature_2m_max || [], tn = daily?.temperature_2m_min || [];
  const pr = daily?.precipitation_sum || [];
  const by = Array.from({ length: 12 }, () => ({ t: [], tx: [], tn: [], p: 0, n: 0 }));
  t.forEach((d, i) => {
    const m = Number(String(d).slice(5, 7)) - 1; if (!(m >= 0 && m < 12)) return;
    const b = by[m];
    if (Number.isFinite(tm[i])) b.t.push(tm[i]);
    if (Number.isFinite(tx[i])) b.tx.push(tx[i]);
    if (Number.isFinite(tn[i])) b.tn.push(tn[i]);
    if (Number.isFinite(pr[i])) { b.p += pr[i]; b.n++; }
  });
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const months = by.map((b, i) => ({ month: i + 1, label: MONTHS[i], meanC: b.t.length ? r1(avg(b.t)) : null, maxC: b.tx.length ? r1(avg(b.tx)) : null, minC: b.tn.length ? r1(avg(b.tn)) : null, rainMm: b.n ? Math.round(b.p) : null }));
  const withT = months.filter((m) => m.meanC !== null), withP = months.filter((m) => m.rainMm !== null);
  if (!withT.length) return null;
  const all = by.flatMap((b) => b.t);
  const coolest = withT.reduce((a, b) => (b.meanC < a.meanC ? b : a));
  const warmest = withT.reduce((a, b) => (b.meanC > a.meanC ? b : a));
  const wettest = withP.length ? withP.reduce((a, b) => (b.rainMm > a.rainMm ? b : a)) : null;
  const driest = withP.length ? withP.reduce((a, b) => (b.rainMm < a.rainMm ? b : a)) : null;
  return {
    from: t[0] || "", to: t[t.length - 1] || "",
    annualMeanC: r1(avg(all)), coolestMonth: coolest.month, coolestC: coolest.meanC, warmestMonth: warmest.month, warmestC: warmest.meanC,
    annualRainMm: withP.length ? Math.round(withP.reduce((a, m) => a + m.rainMm, 0)) : null,
    wettestMonth: wettest?.month ?? null, wettestMm: wettest?.rainMm ?? null, driestMonth: driest?.month ?? null, driestMm: driest?.rainMm ?? null,
    months,
  };
}

async function getJson(fetchImpl, url, what) {
  const res = await fetchImpl(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) { const e = new Error(`${what} : service indisponible (${res.status}).`); e.status = 502; throw e; }
  return res.json();
}

export async function reliefAt(lat, lon, fetchImpl = fetch) {
  const grid = reliefGrid(lat, lon);
  const url = `https://api.open-meteo.com/v1/elevation?latitude=${grid.map((p) => p.lat).join(",")}&longitude=${grid.map((p) => p.lon).join(",")}`;
  const d = await getJson(fetchImpl, url, "Relief");
  return summarizeRelief(grid, d.elevation || []);
}

const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
export async function climateAt(lat, lon, altitudeM = null, fetchImpl = fetch, nowMs = Date.now()) {
  // Archives consolidées avec quelques jours de retard : 12 mois se terminant il y a 7 jours.
  const end = nowMs - 7 * 86400000, start = end - 364 * 86400000;
  const elev = Number.isFinite(altitudeM) ? `&elevation=${altitudeM}` : "";
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}${elev}&start_date=${isoDay(start)}&end_date=${isoDay(end)}&daily=temperature_2m_mean,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=Indian%2FReunion`;
  const d = await getJson(fetchImpl, url, "Climat");
  return summarizeClimate(d.daily);
}

export async function reverseAddress(lat, lon, fetchImpl = fetch) {
  return (await reverseLookup(lat, lon, fetchImpl)).label;
}

/** Adresse approximative + décomposition (commune, ville, lieu-dit) pour préremplir la fiche rucher. */
export async function reverseLookup(lat, lon, fetchImpl = fetch) {
  const d = await getJson(fetchImpl, `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&addressdetails=1&accept-language=fr&lat=${lat}&lon=${lon}`, "Adresse");
  return { label: String(d?.display_name || "").slice(0, 300), parts: addressParts(d?.address) };
}
export function addressParts(a) {
  const x = a && typeof a === "object" ? a : {};
  const s = (v) => (typeof v === "string" ? v.trim().slice(0, 160) : "");
  const commune = s(x.municipality || x.city || x.town || x.village);
  const city = s(x.town || x.city || x.village || x.municipality);
  const place = s(x.hamlet || x.locality || x.suburb || x.neighbourhood || x.quarter || x.isolated_dwelling);
  return { commune, city, place: place && place !== commune ? place : "" };
}

// ── Météo au moment du captage (11/12) ─────────────────────────────────────
// Open-Meteo (sans clé) : mêmes modèles de prévision que le calque Windy (ECMWF, GFS…).
// Le calque Windy lui-même ne peut pas être lu par la page (iframe d'un autre domaine,
// API Windy payante) : la valeur enregistrée est celle d'Open-Meteo, source indiquée.
const WMO = [[0, "Ciel dégagé"], [1, "Ensoleillé"], [2, "Partiellement nuageux"], [3, "Couvert"], [45, "Brouillard"], [48, "Brouillard givrant"],
  [51, "Bruine"], [53, "Bruine"], [55, "Bruine forte"], [56, "Bruine verglaçante"], [57, "Bruine verglaçante"], [61, "Pluie faible"], [63, "Pluie"], [65, "Pluie forte"],
  [66, "Pluie verglaçante"], [67, "Pluie verglaçante"], [71, "Neige faible"], [73, "Neige"], [75, "Neige forte"], [77, "Grains de neige"], [80, "Averses"], [81, "Averses"],
  [82, "Averses violentes"], [85, "Averses de neige"], [86, "Averses de neige"], [95, "Orage"], [96, "Orage avec grêle"], [99, "Orage avec grêle"]];
export const weatherLabel = (code) => (WMO.find(([c]) => c === Number(code)) || [null, ""])[1];
export const windDir8 = (deg) => (Number.isFinite(Number(deg)) && deg !== null ? DIRS[Math.round((((Number(deg) % 360) + 360) % 360) / 45) % 8] : "");
export function summarizeWeather(d) {
  const c = d?.current;
  if (!c || typeof c !== "object") return null;
  const n = (v) => (Number.isFinite(Number(v)) && v !== null ? r1(Number(v)) : null);
  return {
    time: String(c.time || "").slice(0, 16), temperatureC: n(c.temperature_2m), humidityPct: n(c.relative_humidity_2m), rainMm: n(c.precipitation),
    cloudPct: n(c.cloud_cover), windKmh: n(c.wind_speed_10m), gustKmh: n(c.wind_gusts_10m), windDir: windDir8(c.wind_direction_10m),
    code: Number.isFinite(Number(c.weather_code)) ? Number(c.weather_code) : null, conditions: weatherLabel(c.weather_code),
    source: "Open-Meteo (modèles ECMWF / GFS, comme le calque Windy)",
  };
}
export async function weatherNowAt(lat, lon, fetchImpl = fetch) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation,cloud_cover,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=kmh&timezone=Indian%2FReunion`;
  return summarizeWeather(await getJson(fetchImpl, url, "Météo"));
}

// ── Recherche de point de récolte : circonscrite à l'île de La Réunion (11/12) ─────────
export const REUNION_BOUNDS = { south: -21.4, north: -20.86, west: 55.2, east: 55.85 };
export const inReunion = (lat, lon) => Number.isFinite(Number(lat)) && Number.isFinite(Number(lon))
  && Number(lat) >= REUNION_BOUNDS.south && Number(lat) <= REUNION_BOUNDS.north && Number(lon) >= REUNION_BOUNDS.west && Number(lon) <= REUNION_BOUNDS.east;
const STOP = new Set(["de", "du", "des", "la", "le", "les", "l", "d", "a", "à", "au", "aux", "et", "en", "sur", "sous", "pres", "près", "vers", "chez"]);
/**
 * Variantes d'une recherche : la phrase entière, puis chaque combinaison des mots dans l'ordre,
 * des plus longues aux plus courtes. « ruche saint pierre » -> ruche saint pierre, ruche saint,
 * ruche pierre, saint pierre, ruche, saint, pierre. Mots vides (de, la…) ignorés ; 7 variantes au plus.
 */
export function searchVariants(q, max = 7) {
  const full = String(q || "").replace(/\s+/g, " ").trim();
  if (!full) return [];
  const words = full.split(/[\s,;]+/).filter((w) => w && !STOP.has(w.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")) ).slice(0, 6);
  const out = [full];
  const n = words.length;
  const subsets = [];
  for (let mask = 1; mask < 1 << n; mask++) {
    const idx = words.map((_, i) => i).filter((i) => mask & (1 << i));
    subsets.push({ pick: idx.map((i) => words[i]), gap: idx[idx.length - 1] - idx[0] + 1 - idx.length, first: idx[0] });
  }
  // Plus de mots d'abord ; à longueur égale, mots voisins avant mots éloignés, puis ordre de saisie.
  subsets.sort((x, y) => y.pick.length - x.pick.length || x.gap - y.gap || x.first - y.first);
  for (const { pick } of subsets) {
    const v = pick.join(" ");
    if (pick.length === 1 && pick[0].length < 3) continue;
    if (!out.some((o) => o.toLowerCase() === v.toLowerCase())) out.push(v);
    if (out.length >= max) break;
  }
  return out;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** « -21.1234, 55.5678 » ou texte -> points situés à La Réunion uniquement (8 au plus). */
export async function searchPlace(q, fetchImpl = fetch, { pause = 1100, max = 8 } = {}) {
  const s = String(q || "").trim().slice(0, 200);
  if (!s) { const e = new Error("Saisissez une adresse ou un point GPS."); e.status = 400; throw e; }
  const m = s.match(/^\s*(-?\d{1,2}(?:[.,]\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:[.,]\d+)?)\s*$/);
  if (m) {
    const p = checkPoint(m[1].replace(",", "."), m[2].replace(",", "."));
    if (!inReunion(p.lat, p.lon)) { const e = new Error("Ce point GPS est en dehors de l'île de La Réunion : la recherche est limitée à l'île."); e.status = 422; throw e; }
    return [{ ...p, label: `Point GPS ${p.lat}, ${p.lon}`, gps: true }];
  }
  const b = REUNION_BOUNDS;
  const results = [];
  const seen = new Set();
  const variants = searchVariants(s);
  for (let i = 0; i < variants.length && results.length < max; i++) {
    if (i > 0 && pause) await wait(pause); // règle Nominatim : une requête par seconde au plus
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=fr&bounded=1&viewbox=${b.west},${b.north},${b.east},${b.south}&q=${encodeURIComponent(variants[i])}`;
    let d;
    try { d = await getJson(fetchImpl, url, "Recherche d'adresse"); } catch (e) { if (i === 0) throw e; continue; }
    for (const x of Array.isArray(d) ? d : []) {
      const lat = r6(x.lat), lon = r6(x.lon);
      if (!inReunion(lat, lon)) continue; // double sécurité : rien hors de l'île
      const label = String(x.display_name || "").slice(0, 300);
      const key = `${lat.toFixed(4)},${lon.toFixed(4)}`;
      if (seen.has(key) || seen.has(label)) continue; // même lieu (coordonnées ou libellé identiques)
      seen.add(key); seen.add(label);
      results.push({ lat, lon, label, matched: variants[i] });
      if (results.length >= max) break;
    }
  }
  return results;
}

/** Analyse complète d'un point : relief 1 km, climat 12 mois, adresse approximative. */
export async function analysePoint(lat, lon, fetchImpl = fetch, nowMs = Date.now()) {
  const p = checkPoint(lat, lon);
  // Chaque source est indépendante : une panne n'empêche pas les autres données d'arriver.
  const [relief, place, weather] = await Promise.all([
    reliefAt(p.lat, p.lon, fetchImpl).catch(() => null),
    reverseLookup(p.lat, p.lon, fetchImpl).catch(() => ({ label: "", parts: { commune: "", city: "", place: "" } })),
    weatherNowAt(p.lat, p.lon, fetchImpl).catch(() => null),
  ]);
  const climate = await climateAt(p.lat, p.lon, relief?.altitudeM ?? null, fetchImpl, nowMs).catch(() => null);
  if (!relief && !climate && !weather && !place.label) { const e = new Error("Captage impossible : services de relief, de météo et d'adresse indisponibles."); e.status = 502; throw e; }
  return { ...p, address: place.label, addressParts: place.parts, relief, climate, weather, analysedAt: new Date(nowMs).toISOString() };
}

/** Liens utiles : itinéraire à pied jusqu'au point, vue relief Google Maps. */
export function walkingUrl(lat, lon) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=walking`;
}
