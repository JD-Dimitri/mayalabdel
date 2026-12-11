// V6.2 — Suppressions : sauvegarde vérifiée préalable, fichiers mis de côté, protections.
// Données FICTIVES dans un dossier temporaire isolé (jamais les données réelles).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tmp = mkdtempSync(join(tmpdir(), "gestion-v62-"));
process.env.GESTION_DATA_DIR = join(tmp, "data");
process.env.GESTION_DOCS_DIR = join(tmp, "docs");
process.env.GESTION_CODE_SECRET = "test-secret";

const svc = await import("../../src/lib/gestion/service.mjs");
const store = await import("../../src/lib/gestion/store.mjs");
const run = (a, p) => svc.runAction("demo", "test", a, p);
const backups = () => { const d = join(tmp, "data", "sauvegardes-gestion", "avant-suppression"); return existsSync(d) ? readdirSync(d) : []; };
const quarantine = (tag) => { const root = join(tmp, "data", "sauvegardes-gestion", "fichiers-supprimes"); if (!existsSync(root)) return []; return readdirSync(root).flatMap((day) => { const d = join(root, day, tag); return existsSync(d) ? readdirSync(d) : []; }); };
const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4580000000049454e44ae426082", "hex");

test("V6.2 — « Tout supprimer » : sauvegarde vérifiée identique à l'état d'avant, citée dans le journal", async () => {
  const v1 = await run("createVariety", { code: "XA", name: "Fictif A" });
  await run("createVariety", { code: "XB", name: "Fictif B" });
  const before = readFileSync(join(tmp, "data", "gestion-demo.json"));
  await assert.rejects(run("deleteAll", { kind: "variety", phrase: "oui" }), /je supprime tout/);
  assert.equal(backups().length, 0, "phrase refusée : aucune sauvegarde ni suppression");
  const r = await run("deleteAll", { kind: "variety", phrase: "je supprime tout" });
  assert.equal(r.deleted, 2);
  assert.ok(r.backup, "nom de la sauvegarde renvoyé");
  const saved = readFileSync(join(tmp, "data", "sauvegardes-gestion", "avant-suppression", r.backup));
  assert.ok(saved.equals(before), "la sauvegarde contient exactement l'état avant suppression");
  assert.ok(JSON.parse(saved).varieties.some((v) => v.id === v1.id));
  const last = store.readStore("demo").audit.at(-1);
  assert.equal(last.action, "suppression.totale");
  assert.match(last.details, /sauvegarde demo-/);
  assert.ok(svc.PASSWORD_ACTIONS.has("deleteAll"), "mot de passe toujours exigé par la route");
});

test("V6.2 — un PDF Eurofins supprimé n'est pas effacé : il est mis de côté", async () => {
  const doc = await svc.addDocument("demo", "test", { title: "Analyse fictive" }, Buffer.from("%PDF-1.4 fictif"), "fictif.pdf");
  const file = store.readStore("demo").documents.find((d) => d.id === doc.id).fileName;
  assert.ok(existsSync(join(tmp, "docs", file)));
  const r = await run("deleteItem", { kind: "document", id: doc.id });
  assert.ok(r.backup);
  assert.equal(existsSync(join(tmp, "docs", file)), false, "retiré du dossier actif");
  assert.ok(quarantine("eurofins").some((n) => n.endsWith(file)), "conservé dans fichiers-supprimes/eurofins");
});

test("V6.2 — image de variété supprimée : mise de côté, pas effacée", async () => {
  const v = await run("createVariety", { code: "XC", name: "Fictif C" });
  const img = await svc.addVarietyImage("demo", "test", v.id, png, "Pot fictif");
  const file = store.readStore("demo").varieties.find((x) => x.id === v.id).images.find((i) => i.id === img.id).file;
  await run("deleteMany", { kind: "variety", ids: [v.id] });
  assert.ok(quarantine("images").some((n) => n.endsWith(file)));
});

test("V6.2 — élément protégé (variété utilisée par une récolte) jamais supprimé par « Tout supprimer »", async () => {
  const y = await run("createYear", { year: 2031 });
  const h = await run("createHarvest", { yearId: y.id, number: 1 });
  const v = await run("createVariety", { code: "XD", name: "Fictif D" });
  await run("upsertLine", { harvestId: h.id, varietyId: v.id, quantity: 10, unitWeightG: 50 });
  const plan = svc.planDeletion("demo", { kind: "variety", all: true });
  assert.equal(plan.blocked.length, 1, "le périmètre affiche l'élément protégé");
  const r = await run("deleteAll", { kind: "variety", phrase: "je supprime tout" });
  assert.equal(r.deleted, 0);
  assert.equal(r.blocked.length, 1);
  assert.ok(store.readStore("demo").varieties.some((x) => x.id === v.id), "variété liée conservée");
});
