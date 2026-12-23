// Non-régression du correctif GPSGM V5.4.34.8 — `node --test tests/gestion/gpsgm.test.mjs`
// Données isolées : dossier temporaire, jeu « demo » uniquement ; aucune donnée réelle n'est lue ni écrite.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const tmp = mkdtempSync(join(tmpdir(), "gpsgm-"));
process.env.GESTION_DATA_DIR = join(tmp, "data");
process.env.GESTION_DOCS_DIR = join(tmp, "docs");
process.env.GESTION_CODE_SECRET = "test-secret";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const GESTION = join(ROOT, "src", "app", "admin", "gestion");
const svc = await import("../../src/lib/gestion/service.mjs");
const store = await import("../../src/lib/gestion/store.mjs");
const pt = await import("../../src/app/admin/gestion/gpsgmPoint.mjs");
const D = "demo";
const r = (a, p) => svc.runAction(D, "test", a, p);
const src = (f) => readFileSync(join(GESTION, f), "utf8");

test("MAYA-BUG-015 : aucun composant JSX ni identifiant non défini dans le module Gestion (Field is not defined)", async () => {
  const { ESLint } = await import("eslint");
  const eslint = new ESLint({ cwd: ROOT });
  const files = ["TerrainTab.jsx", "HarvestFlow.jsx", "EditMode.jsx", "Deletion.jsx", "GestionModule.jsx", "PointCapture.jsx"].map((f) => join(GESTION, f));
  const results = await eslint.lintFiles(files);
  const undef = results.flatMap((x) => x.messages.filter((m) => m.ruleId === "react/jsx-no-undef" || m.ruleId === "no-undef").map((m) => `${x.filePath}:${m.line} ${m.message}`));
  assert.deepEqual(undef, []);
});

test("MAYA-BUG-016/017 : une seule carte GPSGM et un seul formulaire dans l'onglet Données terrestres", () => {
  const t = src("TerrainTab.jsx");
  assert.doesNotMatch(t, /ManualGpsForm|StaticMapImage/, "formulaire et carte en double retirés");
  assert.doesNotMatch(t, /<iframe/, "aucune seconde carte intégrée");
  assert.equal(t.match(/<GpsgmMap\b/g).length, 1);
  assert.equal(t.match(/<GpsgmPointForm\b/g).length, 1);
  // Enregistrement directement sous la carte : la barre d'actions suit immédiatement la carte, avant le formulaire.
  const iMap = t.indexOf("<GpsgmMap"), iBar = t.indexOf("<ModeBar", iMap), iForm = t.indexOf("<GpsgmPointForm");
  assert.ok(iMap < iBar && iBar < iForm, "carte -> Enregistrer -> formulaire");
  // Conservation Google + Windy, opacité et zoom dans la carte unique.
  const h = src("HarvestFlow.jsx");
  assert.match(h, /maps\.google\.com\/maps/); assert.match(h, /embed\.windy\.com/);
  assert.match(h, /opacity: windy \/ 100/); assert.match(h, /WINDY_MAX_Z/);
});

test("MAYA-BUG-018/019 : coordonnées nulles, vides, égales à zéro, virgule décimale", () => {
  assert.equal(pt.parseCoord("0"), 0);
  assert.equal(pt.parseCoord(0), 0);
  assert.equal(pt.parseCoord("-21,1234"), -21.1234);
  assert.equal(pt.parseCoord(""), null);
  assert.equal(pt.parseCoord(null), null);
  assert.ok(Number.isNaN(pt.parseCoord("21.1.2")));
  assert.equal(pt.checkPoint({ lat: "0", lon: "0", altitudeM: "0" }), "", "0 / 0 est un point valide");
  assert.match(pt.checkPoint({ lat: "", lon: "55" }), /obligatoires/);
  assert.match(pt.checkPoint({ lat: "95", lon: "55" }), /Latitude invalide/);
  assert.match(pt.checkPoint({ lat: "-21", lon: "abc" }), /Longitude invalide/);
  assert.match(pt.checkPoint({ lat: "-21", lon: "55", altitudeM: "12.5" }), /Altitude/);
  // Clic sur la carte -> nouveau point aux coordonnées du clic.
  const p = pt.emptyPoint({ lat: -21.2, lon: 0 });
  assert.equal(p.lat, "-21.2"); assert.equal(p.lon, "0"); assert.equal(p.geo.publish, "approx");
});

test("MAYA-BUG-020 : données imbriquées du rucher (null, absentes, copiées sans partage)", () => {
  const saved = { id: "x", name: null, lat: 0, lon: -0.5, altitudeM: 0, note: null, geo: null, apiary: null };
  const e = pt.editablePoint(saved);
  assert.equal(e.lat, "0"); assert.equal(e.altitudeM, "0"); assert.equal(e.name, ""); assert.equal(e.note, "");
  assert.deepEqual(e.apiary, {}); assert.equal(e.geo.publish, "approx");
  const ap = { commune: "Saint-Paul" };
  const e2 = pt.editablePoint({ apiary: ap, geo: { publish: "bogus", unesco: true } });
  e2.apiary.commune = "modifiée";
  assert.equal(ap.commune, "Saint-Paul", "l'objet enregistré n'est pas muté par la saisie");
  assert.equal(e2.geo.publish, "approx"); assert.equal(e2.geo.unesco, true);
});

test("MAYA-BUG-021 : publication exacte seulement après confirmation explicite (écran et serveur)", async () => {
  assert.equal(pt.needsExactConfirm({ geo: { publish: "approx" } }), "");
  assert.equal(pt.needsExactConfirm({ geo: { publish: "exact" } }), "missing");
  assert.equal(pt.needsExactConfirm({ geo: { publish: "exact", publishExactConfirmed: true } }, null), "confirm");
  assert.equal(pt.needsExactConfirm({ geo: { publish: "exact", publishExactConfirmed: true } }, { geo: { publish: "exact", publishExactConfirmed: true } }), "");
  const a = await r("saveHarvestSite", { name: "GPSGM essai exact", lat: "-21.123456", lon: "55.5", geo: { publish: "exact" } });
  assert.equal(a.geo.publish, "approx", "sans validation : point approché");
  const b = await r("saveHarvestSite", { id: a.id, name: a.name, lat: a.lat, lon: a.lon, geo: { publish: "exact", publishExactConfirmed: true } });
  assert.equal(b.geo.publish, "exact"); assert.equal(b.geo.publishExactConfirmed, true);
});

test("MAYA-BUG-022 : enregistrement, réouverture et modification d'un point (zéro, imbriqué, erreurs API)", async () => {
  const s = await r("saveHarvestSite", { name: "GPSGM essai zéro", lat: "0", lon: "0", altitudeM: "0", apiary: { commune: "Essai", displayName: "Rucher essai" }, geo: { publish: "approx" } });
  assert.equal(s.lat, 0); assert.equal(s.lon, 0); assert.equal(s.altitudeM, 0);
  const reopened = pt.editablePoint(store.readStore(D).harvestSites.find((x) => x.id === s.id));
  assert.equal(reopened.lat, "0"); assert.equal(reopened.apiary.commune, "Essai");
  const m = await r("saveHarvestSite", { ...reopened, lat: "-21,5", lon: "55,25" });
  assert.equal(m.lat, -21.5); assert.equal(m.lon, 55.25); assert.equal(m.apiary.displayName, "Rucher essai");
  await assert.rejects(r("saveHarvestSite", { name: "GPSGM essai", lat: "", lon: "55" }), /Point GPS requis/);
  await assert.rejects(r("saveHarvestSite", { name: "GPSGM essai", lat: "200", lon: "55" }), /entre -90 et 90/);
  await assert.rejects(r("saveHarvestSite", { id: "inconnu", name: "x", lat: 1, lon: 1 }), /introuvable|Lieu de récolte/);
});

test("MAYA-BUG-023 : suppression contrôlée — la météo figée d'une récolte protège le point", async () => {
  const s = await r("saveHarvestSite", { name: "GPSGM essai dépendance", lat: -21.3, lon: 55.4 });
  const libre = await r("saveHarvestSite", { name: "GPSGM essai libre", lat: -21.31, lon: 55.41 });
  // Récolte qui conserve une météo figée pour ce point, sans autre rattachement.
  await store.withStore(D, (st) => { st.harvests.push({ id: "h-gpsgm-test", number: 99, yearId: null, gpsgmWeather: { [s.id]: { conditions: "Ensoleillé" } } }); });
  const plan = svc.planDeletion(D, { kind: "site", id: s.id });
  assert.ok(plan.blockers.length >= 1, "bloqué par la météo figée");
  await assert.rejects(r("deleteItem", { kind: "site", id: s.id }), /refusée/);
  await assert.rejects(r("deleteHarvestSite", { id: s.id }), /refusée/, "l'ancienne action applique le même contrôle");
  await r("deleteHarvestSite", { id: libre.id });
  assert.ok(!store.readStore(D).harvestSites.some((x) => x.id === libre.id));
  await store.withStore(D, (st) => { st.harvests = st.harvests.filter((h) => h.id !== "h-gpsgm-test"); });
});

test("GPSGM-RECHERCHE : coordonnées GPS saisies dans la barre de recherche", () => {
  assert.deepEqual(pt.parseGpsQuery("-21.1386, 55.6297"), { lat: -21.1386, lon: 55.6297 });
  assert.deepEqual(pt.parseGpsQuery("-21,1386; 55,6297"), { lat: -21.1386, lon: 55.6297 }, "virgule décimale et point-virgule");
  assert.deepEqual(pt.parseGpsQuery("0 0"), { lat: 0, lon: 0 }, "zéro accepté");
  assert.equal(pt.parseGpsQuery("95, 10"), null, "latitude hors limites");
  assert.equal(pt.parseGpsQuery("Saint-Joseph"), null, "texte : recherche de lieu, pas de GPS");
  assert.equal(pt.parseGpsQuery(""), null);
});

test("GPSGM-RECHERCHE : points enregistrés trouvés par nom, rucher, commune ou lieu-dit (accents, tirets, casse)", () => {
  const sites = [
    { id: "a", name: "Rucher des Hauts", lat: -21.13, lon: 55.62, apiary: { commune: "La Plaine-des-Palmistes", place: "Petite Plaine", displayName: "Rucher Él" } },
    { id: "b", name: "Vincendo", lat: "-21.36", lon: "55.68", apiary: { commune: "Saint-Joseph" } },
    { id: "z", name: "Point zéro", lat: 0, lon: 0 },
    { id: "n", name: "Point sans GPS", lat: null, lon: null },
    null,
  ];
  const ids = (q) => pt.searchSites(sites, q).map((x) => x.siteId);
  assert.deepEqual(ids("plaine des palmistes"), ["a"]);
  assert.deepEqual(ids("SAINT JOSEPH"), ["b"]);
  assert.deepEqual(ids("petite-plaine"), ["a"]);
  assert.deepEqual(ids("rucher el"), ["a"], "accents ignorés");
  assert.deepEqual(ids("point"), [], "11/12 : un point hors de La Réunion (0, 0) et un point sans GPS sont exclus");
  assert.deepEqual(ids("x"), [], "au moins 2 caractères");
  assert.deepEqual(pt.searchSites(undefined, "abc"), []);
  const [first] = pt.searchSites(sites, "vincendo");
  assert.equal(typeof first.lat, "number", "coordonnées converties en nombres");
});

test("GPSGM-RECHERCHE : barre « Rechercher un point de récolte » au-dessus de la carte, recentrage prêt au clic", () => {
  const hf = src("HarvestFlow.jsx");
  const map = hf.slice(hf.indexOf("export function GpsgmMap"), hf.indexOf("export function GpsgmPointForm"));
  assert.match(map, /Rechercher un point de récolte/);
  assert.ok(map.indexOf('className="hf-search"') < map.indexOf('className="hf-map-tools"'), "la barre est au-dessus des outils et de la carte");
  assert.match(map, /parseGpsQuery\(text\)/, "coordonnées GPS : sans appel réseau");
  assert.match(map, /searchSites\(sites, text\)/, "points enregistrés");
  assert.match(map, /mode: "search"/, "adresse : recherche existante du serveur");
  assert.match(map, /setCapture\(true\)/, "le captage est activé : un clic place le point");
});

test("POLICE : une seule police (celle du site) dans l'espace Gestion, majuscules conservées", () => {
  for (const f of ["GestionModule.jsx", "TerrainTab.jsx", "HarvestFlow.jsx"]) {
    assert.doesNotMatch(src(f), /monospace/, `${f} : plus de police à chasse fixe`);
  }
  const gm = src("GestionModule.jsx");
  assert.match(gm, /\.gm-root, \.gm-root :is\(input, select, textarea, button[^)]*\) \{ font-family:var\(--font-cormorant\)/);
  assert.match(gm, /\.pcms-panel-title|text-transform:uppercase/, "les majuscules existantes restent");
});

test("SINCE 2007 : écrit comme le texte du site (sans majuscules forcées) sur la page Remise internationale", () => {
  const page = readFileSync(join(ROOT, "src", "app", "[locale]", "remise-internationale", "page.js"), "utf8");
  const rule = page.slice(page.indexOf(".wg-since {"), page.indexOf("}", page.indexOf(".wg-since {")));
  assert.doesNotMatch(rule, /text-transform:\s*uppercase/);
  assert.match(rule, /font-style:\s*italic/);
  assert.match(rule, /font-size:\s*clamp\(14px, 3\.2vw, 18px\)/, "même taille que la signature");
});

test("GPSGM-CAPTAGE : le clic remplit altitude, relief, commune, climat et météo sans écraser la saisie", () => {
  const a = { lat: -21.1386, lon: 55.6297, address: "Chemin X, La Plaine-des-Palmistes", addressParts: { commune: "La Plaine-des-Palmistes", city: "La Plaine-des-Palmistes", place: "Petite Plaine" },
    relief: { altitudeM: 1052, minM: 980, maxM: 1130, dropM: 150, slopePct: 12.4, exposure: "E", kind: "vallonne", radiusM: 1000 }, climate: { annualMeanC: 16.2 },
    weather: { time: "2026-12-11T16:45", conditions: "Couvert", temperatureC: 17.3, humidityPct: 88, rainMm: 0, cloudPct: 100, windKmh: 9.4, windDir: "E", gustKmh: 21, source: "Open-Meteo" }, analysedAt: "2026-12-11T12:45:00Z" };
  const vide = pt.emptyPoint({ lat: -21.1386, lon: 55.6297 });
  const { point: p, filled } = pt.applyCapture(vide, a);
  assert.equal(p.altitudeM, "1052");
  assert.deepEqual([p.geo.terrainKind, p.geo.slopePct, p.geo.exposure], ["vallonne", "12.4", "E"]);
  assert.equal(p.geo.reliefNotes, "Terrain vallonné, versant est, pente 12.4 %, 1052 m d'altitude.");
  assert.equal(p.apiary.sector, "est", "secteur d'après la commune");
  assert.ok(Number(p.geo.seaDistanceKm) > 10 && Number(p.geo.seaDistanceKm) < 20, `distance à la mer ${p.geo.seaDistanceKm}`);
  assert.equal(pt.seaDistanceKm(48.85, 2.35), null, "hors de La Réunion : pas de distance inventée");
  assert.equal(pt.sectorOfCommune("L'Étang-Salé"), "sud");
  assert.deepEqual([p.name, p.apiary.commune, p.apiary.place, p.address], ["Petite Plaine", "La Plaine-des-Palmistes", "Petite Plaine", "Chemin X, La Plaine-des-Palmistes"]);
  assert.equal(p.terrain.weather.temperatureC, 17.3);
  assert.ok(filled.includes("météo du moment") && filled.includes("altitude"));
  assert.equal(p.geo.publish, "approx", "la publication reste au point approché");
  // Saisie faite pendant le captage : jamais écrasée.
  const saisi = { ...vide, name: "Mon rucher", altitudeM: "0", apiary: { commune: "Saisie manuelle" }, geo: { publish: "approx", reliefNotes: "Mes notes" } };
  const r2 = pt.applyCapture(saisi, a).point;
  assert.deepEqual([r2.name, r2.altitudeM, r2.apiary.commune, r2.geo.reliefNotes], ["Mon rucher", "0", "Saisie manuelle", "Mes notes"], "0 est une valeur saisie");
  assert.equal(r2.apiary.place, "Petite Plaine", "les champs vides sont tout de même remplis");
  // Captage d'un ancien clic : ignoré.
  assert.equal(pt.samePlace({ lat: "-21.2", lon: "55.6" }, a), false);
  assert.equal(pt.samePlace({ lat: "-21,1386", lon: "55.6297" }, a), true);
  assert.deepEqual(pt.applyCapture(null, a).filled, []);
  // Observation préremplie depuis la météo du captage.
  const o = pt.observationFromWeather("s1", a.weather);
  assert.deepEqual([o.date, o.time, o.period, o.intensity, o.windDir, o.season, o.temperatureC], ["2026-12-11", "16:45", "Après-midi", "Faible", "E", "Saison des pluies (été austral)", "17.3"]);
  assert.equal(pt.observationFromWeather("s1", null), null);
});

test("GPSGM-CAPTAGE : météo Open-Meteo, adresse décomposée, pannes partielles tolérées (serveur)", async () => {
  const terrain = await import("../../src/lib/gestion/terrain.mjs");
  const w = terrain.summarizeWeather({ current: { time: "2026-12-11T16:45", temperature_2m: 17.34, relative_humidity_2m: 88, precipitation: 0, cloud_cover: 100, weather_code: 3, wind_speed_10m: 9.4, wind_direction_10m: 95, wind_gusts_10m: 21 } });
  assert.deepEqual([w.conditions, w.temperatureC, w.windDir, w.rainMm], ["Couvert", 17.3, "E", 0]);
  assert.equal(terrain.summarizeWeather({}), null);
  assert.equal(terrain.windDir8(350), "N");
  assert.deepEqual(terrain.addressParts({ municipality: "Saint-Joseph", hamlet: "Vincendo" }), { commune: "Saint-Joseph", city: "Saint-Joseph", place: "Vincendo" });
  assert.deepEqual(terrain.addressParts(null), { commune: "", city: "", place: "" });
  // Relief indisponible : la météo et l'adresse arrivent quand même.
  const fake = async (url) => {
    const u = String(url);
    if (u.includes("/v1/elevation")) return { ok: false, status: 503, json: async () => ({}) };
    if (u.includes("nominatim")) return { ok: true, json: async () => ({ display_name: "Vincendo, Saint-Joseph", address: { municipality: "Saint-Joseph", hamlet: "Vincendo" } }) };
    if (u.includes("archive-api")) return { ok: false, status: 503, json: async () => ({}) };
    return { ok: true, json: async () => ({ current: { time: "2026-12-11T16:45", temperature_2m: 24, weather_code: 1, wind_speed_10m: 15, wind_direction_10m: 135 } }) };
  };
  const a = await terrain.analysePoint(-21.36, 55.68, fake);
  assert.equal(a.relief, null);
  assert.equal(a.weather.temperatureC, 24);
  assert.equal(a.addressParts.commune, "Saint-Joseph");
  // Tout indisponible : erreur claire (le formulaire reste utilisable côté écran).
  const down = async () => ({ ok: false, status: 503, json: async () => ({}) });
  await assert.rejects(terrain.analysePoint(-21.36, 55.68, down), /Captage impossible/);
});

test("GPSGM-CAPTAGE : la météo du captage est enregistrée avec le point et jamais transmise au client", async () => {
  const site = await r("saveHarvestSite", { name: "Captage test", lat: "-21.2", lon: "55.5", terrain: { relief: { altitudeM: 600, kind: "pentu" }, climate: null,
    weather: { time: "2026-12-11T16:45", temperatureC: 20.5, windDir: "XX", conditions: "Ensoleillé", source: "Open-Meteo", code: 1 }, address: "Adresse interne" } });
  const saved = store.readStore(D).harvestSites.find((x) => x.id === site.id);
  assert.equal(saved.terrain.weather.temperatureC, 20.5);
  assert.equal(saved.terrain.weather.windDir, "", "direction inconnue rejetée");
  const svcSrc = readFileSync(join(ROOT, "src", "lib", "gestion", "service.mjs"), "utf8");
  const pub = svcSrc.slice(svcSrc.indexOf("function publicTerrain"), svcSrc.indexOf("function harvestProduction"));
  assert.doesNotMatch(pub, /weather|address/, "publicTerrain ne copie ni météo du captage ni adresse");
  await r("deleteHarvestSite", { id: site.id });
});

test("GPSGM-CAPTAGE : le clic déclenche le captage sans bloquer le formulaire (écran)", () => {
  const tt = src("TerrainTab.jsx");
  const pick = tt.slice(tt.indexOf("const pickOnMap"), tt.indexOf("const openSite"));
  assert.match(pick, /capturePoint\(pt\.lat, pt\.lon\)/);
  assert.ok(pick.indexOf("setPoint(") < pick.indexOf("capturePoint("), "le formulaire s'ouvre avant le captage");
  assert.doesNotMatch(pick, /await capturePoint/, "le clic n'attend pas le captage");
  assert.match(tt, /setPoint\(\(p\) => \(samePlace\(p, j\.point\) \? applyCapture\(p, j\.point\)\.point : p\)\)/, "fusion dans l'état le plus récent");
  assert.match(tt, /seq !== captureSeq\.current/, "captage dépassé ignoré");
  assert.match(src("GestionModule.jsx"), /Chemins et accès détaillés \(internes\)</);
  // Pas de doublon : nom affiché, commune, secteur et lieu-dit ne figurent qu'une fois dans le formulaire du point.
  const hf = src("HarvestFlow.jsx");
  assert.deepEqual(pt.APIARY_IN_POINT, ["displayName", "commune", "sector", "place"]);
  assert.ok(hf.includes("omit={APIARY_IN_POINT} />"), "fiche rucher sans doublon dans le point");
  assert.match(src("GestionModule.jsx"), /function ApiarySheet\(\{ value, onChange, omit = \[\] \}\)/);
  assert.doesNotMatch(src("GestionModule.jsx"), /accès détaillés \(internes — jamais montrés au client\)/);
});

test("ESPACE CLIENT (admin) : la section définit le contexte de suppression qu'elle transmet", () => {
  const gm = src("GestionModule.jsx");
  const sec = gm.slice(gm.indexOf("export function GestionAdminSection"), gm.indexOf("export function GestionAdminSection") + 6000);
  assert.match(sec, /del=\{del\}/, "la section transmet del");
  assert.match(sec, /const del = \{ dataset,/, "del défini dans la section (sinon « del is not defined » sur /admin/espace-client)");
});

test("GPSGM-RECHERCHE RÉUNION : combinaisons de mots, résultats limités à l'île", async () => {
  const terrain = await import("../../src/lib/gestion/terrain.mjs");
  assert.deepEqual(terrain.searchVariants("ruche saint pierre"), ["ruche saint pierre", "ruche saint", "saint pierre", "ruche pierre", "ruche", "saint", "pierre"]);
  assert.deepEqual(terrain.searchVariants("Rucher de la Plaine"), ["Rucher de la Plaine", "Rucher Plaine", "Rucher", "Plaine"], "mots vides ignorés dans les combinaisons");
  const calls = [];
  const fake = async (url) => {
    const u = new URL(String(url)); calls.push(u);
    const q = u.searchParams.get("q");
    if (q === "saint pierre") return { ok: true, json: async () => [{ lat: "-21.3393", lon: "55.4781", display_name: "Saint-Pierre, La Réunion" }, { lat: "46.78", lon: "-56.17", display_name: "Saint-Pierre, Saint-Pierre-et-Miquelon" }] };
    if (q === "ruche") return { ok: true, json: async () => [{ lat: "-21.3393", lon: "55.4781", display_name: "doublon" }, { lat: "-21.25", lon: "55.55", display_name: "Rucher, Le Tampon" }] };
    return { ok: true, json: async () => [] };
  };
  const r = await terrain.searchPlace("ruche saint pierre", fake, { pause: 0 });
  assert.deepEqual(r.map((x) => x.label), ["Saint-Pierre, La Réunion", "Rucher, Le Tampon"], "hors île écarté, doublon écarté");
  assert.equal(r[0].matched, "saint pierre");
  assert.ok(calls.every((u) => u.searchParams.get("bounded") === "1" && u.searchParams.get("viewbox") === "55.2,-20.86,55.85,-21.4"), "chaque requête est bornée à La Réunion");
  assert.deepEqual(calls.map((u) => u.searchParams.get("q")), terrain.searchVariants("ruche saint pierre"));
  await assert.rejects(terrain.searchPlace("48.85, 2.35", fake), /en dehors de l'île de La Réunion/);
  assert.equal(terrain.inReunion(-21.115, 55.536), true);
  // Points enregistrés : mot par mot (ruche -> Rucher), le plus de mots en premier, hors île exclus.
  const sites = [
    { id: "sp", name: "Rucher de Saint-Pierre", lat: -21.34, lon: 55.48, apiary: { commune: "Saint-Pierre" } },
    { id: "sl", name: "Ruches de Saint-Leu", lat: -21.17, lon: 55.29, apiary: { commune: "Saint-Leu" } },
    { id: "pa", name: "Rucher de Paris", lat: 48.85, lon: 2.35 },
  ];
  assert.deepEqual(pt.searchSites(sites, "ruche saint pierre").map((x) => x.siteId), ["sp", "sl"]);
  assert.match(src("HarvestFlow.jsx"), /!inReunion\(gps\.lat, gps\.lon\)/, "coordonnées saisies hors île refusées à l'écran");
});

test("ONGLET 1 : intitulé « Données GPS-géo-météorologiques du lieu de récolte »", () => {
  const gm = src("GestionModule.jsx");
  assert.match(gm, /\["terrestres", "1\. Données GPS-géo-météorologiques du lieu de récolte"\]/);
  assert.doesNotMatch(gm, /GPS géo météorologiques des récoltes/);
});

test("MENU V6.6 : ACCÈS PRIVÉ = correspondance privée ; l'espace client commercial n'y est plus intégré", async () => {
  const { navigation } = await import("../../src/data/navigation.js");
  const acc = navigation.find((x) => x.key === "accesPrivé");
  assert.equal(acc.href, "/correspondance-privee");
  // V9.2-A01 (décision du 15/12) : sous-menu Correspondance privée + Collaboration privée ; toujours aucun espace client.
  assert.deepEqual((acc.children || []).map((c) => c.key), ["correspondancePrivee", "collaborationPrivee"], "pas de sous-menu Espace client");
  assert.ok(!JSON.stringify(navigation).includes("/client/informations-gestion"), "la fiche du coffret reste la destination du parcours Eurofins");
  const { translations } = await import("../../src/data/translations.js");
  for (const l of ["fr", "en", "ar", "zh", "ja", "ko"]) assert.ok(translations[l].nav.accesPrivé && translations[l].nav.correspondancePrivee, l);
  assert.match(readFileSync(join(ROOT, "src", "components", "layout", "Header.jsx"), "utf8"), /index === translatedNav\.length - 1 \? "absolute right-0/);
});

test("HÉRITAGE : paragraphe « Au-delà… environnemental » en 6 lignes équilibrées (FR)", async () => {
  const { translations } = await import("../../src/data/translations.js");
  const b = translations.fr.heritage.bloc3;
  assert.equal(b.length, 6);
  assert.equal(b.join(" "), "Au-delà de la production de miels d'exception, Maya l'abdel® accompagne collectivités, institutions et gestionnaires de sites naturels dans le développement de projets apicoles responsables, alliant excellence, patrimoine vivant et engagement environnemental.", "texte inchangé");
  const n = b.map((l) => l.length);
  assert.ok(Math.max(...n) - Math.min(...n) <= 12, `longueurs ${n}`);
});

test("ONGLET 2 : intitulé « Descriptions des récoltes, fiches/codes produits »", () => {
  assert.match(src("GestionModule.jsx"), /\["descriptions", "2\. Descriptions des récoltes, fiches\/codes produits"\]/);
  assert.match(src("HarvestFlow.jsx"), />2\. Descriptions des récoltes, fiches\/codes produits</);
});

test("SÉPARATION 22/12 : le bouton du point n'enregistre que le point, celui du rucher n'y touche jamais", async () => {
  const get = (id) => store.readStore(D).harvestSites.find((x) => x.id === id);
  const s = await r("saveGpsPoint", { name: "Séparation", lat: "-21.2", lon: "55.5", altitudeM: "600", note: "n", geo: { slopePct: 40, publish: "none" }, apiary: { commune: "Cilaos", flora: "NE PAS ENREGISTRER" } });
  assert.equal(get(s.id).geo, undefined, "relief et publication ignorés, même envoyés");
  assert.equal(get(s.id).apiary.flora, ""); assert.equal(get(s.id).apiary.commune, "Cilaos");
  await r("saveSiteSynthesis", { id: s.id, name: "PIRATE", lat: "0", lon: "0", altitudeM: "1", geo: { slopePct: 12, publish: "none" }, apiary: { flora: "Tan rouge", commune: "PIRATE", access: { walkMinutes: 45 } } });
  let x = get(s.id);
  assert.deepEqual([x.name, x.lat, x.lon, x.altitudeM, x.apiary.commune], ["Séparation", -21.2, 55.5, 600, "Cilaos"], "point GPS intact");
  assert.deepEqual([x.geo.slopePct, x.geo.publish, x.apiary.flora, x.apiary.access.walkMinutes], [12, "none", "Tan rouge", 45]);
  await r("saveGpsPoint", { id: s.id, name: "Séparation 2", lat: "-21.21", lon: "55.51", apiary: { commune: "Salazie" } });
  x = get(s.id);
  assert.deepEqual([x.name, x.lat, x.apiary.commune], ["Séparation 2", -21.21, "Salazie"]);
  assert.deepEqual([x.geo.slopePct, x.geo.publish, x.apiary.flora, x.apiary.access.walkMinutes], [12, "none", "Tan rouge", 45], "synthèse intacte");
  await assert.rejects(r("saveSiteSynthesis", { id: "inconnu", geo: {} }));
  await r("deleteHarvestSite", { id: s.id });
});

test("SÉPARATION 22/12 : à l'écran, une partie modifiée n'est ni perdue ni enregistrée avec l'autre", () => {
  const a = { ...pt.emptyPoint({ lat: 1, lon: 2 }), name: "A", apiary: { commune: "X", flora: "f" }, geo: { publish: "none" } };
  const b = { ...a, name: "B", apiary: { commune: "Y", flora: "g" }, geo: { publish: "approx" } };
  const j = pt.joinParts(a, b);
  assert.deepEqual([j.name, j.apiary.commune, j.apiary.flora, j.geo.publish], ["A", "X", "g", "approx"]);
  assert.ok(pt.samePart(pt.gpsPart, a, j)); assert.ok(pt.samePart(pt.synthesisPart, b, j));
  const tt = src("TerrainTab.jsx");
  const order = ["I. Captage", "A. Point GPSGM", "<GpsgmMap", "<GpsgmPointForm", "Points GPSGM (", "B. Captage des ruches", "<HivePanel", "II. Synthèse", "<GpsgmSynthesisForm", "Observations météo —", "Anciens relevés météo", "rucher-fin"].map((t) => tt.indexOf(t, tt.indexOf("return (\n    <section")));
  assert.ok(order.every((n, i) => n > 0 && (i === 0 || n > order[i - 1])), `ordre des parties : ${order}`);
  assert.match(tt, /"Enregistrer la localisation globale du rucher \(point GPSGM\)"/);
  assert.match(tt, /"Enregistrer les informations relatives au rucher"/);
  assert.equal(tt.match(/SAVE_INFO/g).length, 2, "un seul bouton, à la fin du formulaire");
  assert.ok(tt.indexOf("onClick={cancelSynthesis}") > tt.indexOf("rucher-fin"));
});

test("RÉCOLTE 22/12 : « Enregistrer la récolte » suit le bilan de répartition des bocaux", () => {
  const hf = src("HarvestFlow.jsx");
  assert.equal(hf.match(/saveLabel="Enregistrer la récolte \(brouillon\)"/g).length, 1);
  assert.ok(hf.indexOf("{hMode.isView && harvestBar}") < hf.indexOf("Répartition exacte ✓"));
  assert.ok(hf.indexOf("Répartition exacte ✓") < hf.indexOf("{!hMode.isView && harvestBar}"));
  assert.ok(hf.indexOf("{!hMode.isView && harvestBar}") < hf.indexOf("3. Fiches de miel"));
});

test("LISIBILITÉ 22/12 : aucun texte blanc atténué dans la Gestion, les rapports et le suivi de production", () => {
  for (const f of ["GestionModule.jsx", "HarvestFlow.jsx", "Supervision.jsx", "Uploads.jsx", "Deletion.jsx", "../suivi-production/ui.jsx", "../../../cms/components/ProductForm/formStyles.ts"])
    assert.doesNotMatch(src(f), /(?<![-\w])color: ?["']?rgba\(255, ?255, ?255, ?0?\.\d/, f);
});

test("RÉCOLTE 22/12 : point GPSGM et météo se choisissent dans l'onglet 1, plus dans la page des récoltes", async () => {
  const hf = src("HarvestFlow.jsx"), tt = src("TerrainTab.jsx");
  assert.doesNotMatch(hf, /Point GPSGM et météo de la récolte|HarvestHives|linkObservation/);
  assert.match(tt, /value=\{CAPTAGE\}>Au captage du point/);
  assert.match(tt, /Observation météo de la récolte/); assert.match(tt, /<HarvestHives/);
  const a = await r("saveGpsPoint", { name: "Météo A", lat: "-21.1", lon: "55.4" }), b = await r("saveGpsPoint", { name: "Météo B", lat: "-21.3", lon: "55.6" });
  const oa = await r("saveObservation", { siteId: a.id, date: "2026-12-01", conditions: "Ensoleillé" }), ob = await r("saveObservation", { siteId: b.id, date: "2026-12-02", conditions: "Pluie" });
  const g = await r("generateFiches", { year: "2026", number: "88", total: "10", siteId: a.id, varieties: [{ name: "Miel météo un", quantity: "4" }, { name: "Miel météo deux", quantity: "6", siteId: b.id }] });
  const h = () => store.readStore(D).harvests.find((x) => x.id === g.harvestId);
  const sitesOf = () => store.readStore(D).fiches.filter((f) => f.harvestId === g.harvestId).map((f) => f.siteId);
  await r("setHarvestWeather", { harvestId: g.harvestId, siteId: b.id, observationId: ob.id });
  assert.equal(h().siteId, a.id, "point propre à une variété : celui de la récolte ne change pas"); assert.equal(h().gpsgmWeather[b.id].conditions, "Pluie");
  await r("setHarvestWeather", { harvestId: g.harvestId, siteId: a.id, observationId: oa.id });
  assert.equal(h().gpsgmWeather[a.id].conditions, "Ensoleillé"); assert.equal(h().form.weatherObs[a.id], oa.id);
  await assert.rejects(r("setHarvestWeather", { harvestId: g.harvestId, siteId: a.id, observationId: ob.id }), /autre point/);
  const c = await r("saveGpsPoint", { name: "Météo C", lat: "-21.4", lon: "55.7" });
  await r("setHarvestWeather", { harvestId: g.harvestId, siteId: c.id, observationId: "" });
  assert.deepEqual([h().siteId, h().form.siteId], [c.id, c.id]); assert.deepEqual(sitesOf().sort(), [b.id, c.id].sort(), "la fiche au point propre ne bouge pas");
  assert.equal(h().gpsgmWeather[a.id].conditions, "Ensoleillé", "météo déjà figée conservée");
});
