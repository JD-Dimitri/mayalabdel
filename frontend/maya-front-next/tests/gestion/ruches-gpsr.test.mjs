// V9.1-04 (§030-§041) — ruches GPSR : identifiants stables, historique, rattachement, confidentialité.
// Jeu de données de TEST dans un dossier temporaire.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.GESTION_DATA_DIR = mkdtempSync(join(tmpdir(), "maya-gpsr-"));
const S = await import("../../src/lib/gestion/service.mjs");
const H = await import("../../src/lib/gestion/hives.mjs");
const DS = "demo";
const run = (a, p) => S.runAction(DS, "test", a, p);

const site = await run("saveHarvestSite", { name: "Rucher test", lat: -21.1, lon: 55.5 });
const y = await run("createYear", { year: 2026 });
const harvest = await run("createHarvest", { yearId: y.id, number: 1, siteId: site.id });

test("création : identifiants GPSR-001, GPSR-002, jamais déduits des coordonnées (points identiques conservés)", async () => {
  const a = await run("saveHive", { siteId: site.id, name: "Ruche A", lat: "-21,100001", lon: "55.500001", accuracyM: 6.4, source: "telephone" });
  const b = await run("saveHive", { siteId: site.id, name: "Ruche B", lat: -21.100001, lon: 55.500001 });
  assert.equal(a.code, "GPSR-001");
  assert.equal(b.code, "GPSR-002");
  assert.equal(a.lat, -21.100001);
  assert.equal(a.accuracyM, 6);
  assert.equal(a.source, "telephone");
  assert.notEqual(a.id, b.id);
});

test("captage refusé sans coordonnées valides ou sans rucher", async () => {
  await assert.rejects(run("saveHive", { siteId: site.id, lat: "", lon: "55" }), /Point GPSR requis/);
  await assert.rejects(run("saveHive", { siteId: "inconnu", lat: -21, lon: 55 }), /Rucher/);
});

test("déplacement : même identifiant, ancienne position conservée, GPSGM inchangé", async () => {
  const list = (await run("saveHive", { siteId: site.id, name: "Ruche C", lat: -21.2, lon: 55.6 }));
  const moved = await run("saveHive", { id: list.id, siteId: site.id, lat: -21.21, lon: 55.61, accuracyM: 4 });
  assert.equal(moved.code, list.code);
  assert.equal(moved.positions.length, 1);
  assert.equal(moved.positions[0].lat, -21.2);
  assert.equal(moved.lat, -21.21);
  const again = await run("saveHive", { id: list.id, siteId: site.id, name: "Ruche C bis" });
  assert.equal(again.positions.length, 1, "un simple renommage n'ajoute pas de position");
});

test("récolte : ruches visitées et récoltées, une récoltée est forcément visitée, ruches inconnues ignorées", async () => {
  const hives = await run("saveHive", { siteId: site.id, name: "Ruche D", lat: -21.3, lon: 55.7 });
  const r = await run("setHarvestHives", { harvestId: harvest.id, visited: [], harvested: [hives.id, "inconnue"] });
  assert.deepEqual(r.harvested, [hives.id]);
  assert.deepEqual(r.visited, [hives.id]);
});

test("suppression : refusée si une récolte cite la ruche ; rucher protégé tant qu'il a des ruches", async () => {
  const d = (await run("saveHive", { siteId: site.id, name: "Ruche E", lat: -21.4, lon: 55.8 }));
  await run("setHarvestHives", { harvestId: harvest.id, visited: [d.id], harvested: [] });
  await assert.rejects(run("deleteHive", { id: d.id }), /récolte\(s\) citent/);
  await run("setHarvestHives", { harvestId: harvest.id, visited: [], harvested: [] });
  assert.deepEqual(await run("deleteHive", { id: d.id }), { ok: true });
  await assert.rejects(run("deleteHarvestSite", { id: site.id }), /ruche\(s\) GPSR/);
});

test("identifiant d'une ruche supprimée jamais réattribué", async () => {
  const f = await run("saveHive", { siteId: site.id, name: "Ruche F", lat: -21.5, lon: 55.9 });
  await run("deleteHive", { id: f.id });
  const g = await run("saveHive", { siteId: site.id, name: "Ruche G", lat: -21.5, lon: 55.9 });
  assert.notEqual(g.code, f.code);
});

test("confidentialité : aucune coordonnée GPSR dans l'aperçu client", () => {
  const out = JSON.stringify(S.clientSpacePreview(DS));
  assert.ok(!out.includes("-21.100001") && !out.includes("GPSR-"), "aucune ruche dans la réponse client");
  assert.equal(typeof H.siteHiveCount, "function");
});
