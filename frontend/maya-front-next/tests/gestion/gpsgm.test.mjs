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
  assert.deepEqual(ids("point"), ["z"], "un point à 0, 0 est valide ; un point sans GPS est exclu");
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
