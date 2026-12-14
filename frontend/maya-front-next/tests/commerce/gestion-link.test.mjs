// V9-03 — liaison GESTION → SUIVI DE PRODUCTION, testée à travers les VRAIS parcours de la Gestion
// (récolte, fiches, publication, modification, suppression). Dossiers temporaires, données fictives.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const tmp = mkdtempSync(join(tmpdir(), "maya-v903-"));
process.env.GESTION_DATA_DIR = join(tmp, "data");
process.env.GESTION_DOCS_DIR = join(tmp, "docs");
process.env.GESTION_CODE_SECRET = "test-secret";
delete process.env.COMMERCE_DB_PATH; // même dossier de données que la Gestion, comme en production

const svc = await import("../../src/lib/gestion/service.mjs");
const gstore = await import("../../src/lib/gestion/store.mjs");
const { openCommerceDb, commerceDbPath } = await import("../../src/lib/commerce/db.mjs");
const link = await import("../../src/lib/commerce/gestionLink.mjs");
const { correctStock, recordLoss, committedJars, listStock, checkInvariants } = await import("../../src/lib/commerce/stock.mjs");
const { createClient, reserve, cancelReservation, createShipment, advanceShipment, recordReturn, decideReturn, addPrereservation, convertPrereservation } = await import("../../src/lib/commerce/orders.mjs");
const { sellDirectCash } = await import("../../src/lib/commerce/payments.mjs");

const ADMIN = { role: "admin", id: "admin-test" };
const run = (a, p) => svc.runAction("real", "test", a, p);
const exec = promisify(execFile);
const harvest = (a, b) => ({ year: 2026, number: 1, total: a + b, unitWeightG: 50, varieties: [{ name: "Miel A (fictif)", quantity: a }, { name: "Miel B (fictif)", quantity: b }] });

let db, lineA, lineB, ficheA, ficheB, coffret, collection;

test("création et publication dans la Gestion → lots synchronisés ; synchronisation idempotente", async () => {
  const r = await run("generateFiches", harvest(60, 40));
  ficheA = r.fiches[0].id; ficheB = r.fiches[1].id;
  await run("publishFiches", { ids: [ficheA] });
  db = openCommerceDb();
  assert.equal(commerceDbPath(), join(process.env.GESTION_DATA_DIR, "commerce.sqlite"));
  const s1 = await link.autoSyncFromGestion({ force: true });
  assert.equal(s1.created, 2);
  const rec = link.reconciliation(db);
  const a = rec.lots.find((l) => l.varietyName === "Miel A (fictif)");
  const b = rec.lots.find((l) => l.varietyName === "Miel B (fictif)");
  lineA = a.lineId; lineB = b.lineId;
  assert.equal(a.jarsProduced, 60); assert.equal(a.status, "actif");
  assert.equal(b.status, "non_publie", "fiche non envoyée : pas encore commercialisable");
  const s2 = await link.autoSyncFromGestion({ force: true });
  assert.deepEqual([s2.created, s2.updated, s2.retired], [0, 0, 0], "rejouer ne change rien");
  assert.equal(await link.autoSyncFromGestion(), null, "fichier inchangé : aucune synchronisation automatique");
  assert.equal(db.prepare("SELECT COUNT(*) n FROM gestion_lots").get().n, 2, "aucune duplication");
});

test("articles composés : un bocal n'est pas un coffret ; bocaux libres jamais dépassés", async () => {
  coffret = link.createItemFromGestion(db, ADMIN, { label: "Coffret A (fictif)", unit: "coffret", total: 50, compositions: [{ lineId: lineA, jarsPerUnit: 1 }] });
  assert.throws(() => link.createItemFromGestion(db, ADMIN, { label: "Collection (fictif)", total: 1, compositions: [{ lineId: lineA, jarsPerUnit: 2 }, { lineId: lineB, jarsPerUnit: 1 }] }), { code: "LOT_INDISPONIBLE" });
  await run("publishFiches", { ids: [ficheB] });
  await link.autoSyncFromGestion();
  assert.throws(() => link.createItemFromGestion(db, ADMIN, { label: "Collection (fictif)", total: 6, compositions: [{ lineId: lineA, jarsPerUnit: 2 }, { lineId: lineB, jarsPerUnit: 1 }] }), { code: "BOCAUX_INSUFFISANTS" });
  collection = link.createItemFromGestion(db, ADMIN, { label: "Collection (fictif)", unit: "collection", total: 5, compositions: [{ lineId: lineA, jarsPerUnit: 2 }, { lineId: lineB, jarsPerUnit: 1 }] });
  const c = committedJars(db);
  assert.equal(c.get(lineA), 60); assert.equal(c.get(lineB), 5);
  assert.throws(() => correctStock(db, ADMIN, coffret, 1, "test"), { code: "BOCAUX_INSUFFISANTS" });
  correctStock(db, ADMIN, coffret, -5, "Désassemblage (test)");
  assert.equal(committedJars(db).get(lineA), 55);
  correctStock(db, ADMIN, coffret, 5, "Réassemblage (test)");
  assert.throws(() => link.createItemFromGestion(db, ADMIN, { label: "Doublon", total: 1, compositions: [{ lineId: lineB, jarsPerUnit: 1 }, { lineId: lineB, jarsPerUnit: 2 }] }), { code: "COMPOSITION_DOUBLON" });
  assert.equal(listStock(db).find((i) => i.id === collection).composition.length, 2);
});

test("réservation, annulation, perte : les bocaux engagés ne bougent pas (pas de double comptage)", () => {
  const client = createClient(db, ADMIN, { category: "direct", lastName: "Lien (fictif)", email: "lien@example.test", country: "FR" });
  const before = committedJars(db).get(lineA);
  const order = reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: coffret, qty: 3 }] });
  cancelReservation(db, ADMIN, order, "Annulation (test)");
  recordLoss(db, ADMIN, coffret, 2, "Casse (test)");
  assert.equal(committedJars(db).get(lineA), before, "une perte ne rend aucun bocal à la Gestion");
});

test("paiement confirmé, livraison, retour puis décision : les bocaux engagés restent constants", () => {
  const client = createClient(db, ADMIN, { category: "direct", lastName: "Paiement (fictif)", email: "paiement@example.test", country: "FR" });
  const before = committedJars(db).get(lineA);
  db.prepare("UPDATE stock_items SET unit_price_minor = 25000 WHERE id = ?").run(coffret);
  const order = sellDirectCash(db, ADMIN, { reserveFn: () => reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: coffret, qty: 2 }] }), payment: { currency: "EUR", refRate: "1", refRateDate: "2026-12-14", receivedMinor: 50000, receivedAt: "2026-12-14" } });
  assert.ok(order);
  const line = db.prepare("SELECT l.id FROM order_lines l JOIN orders o ON o.id = l.order_id WHERE o.client_id = ? AND o.status = 'payee'").get(client).id;
  assert.equal(listStock(db).find((i) => i.id === coffret).sold, 2);
  assert.equal(committedJars(db).get(lineA), before, "vente");
  const ship = createShipment(db, ADMIN, { mode: "direct", recipientClientId: client, lines: [{ orderLineId: line, qty: 2 }] });
  advanceShipment(db, ADMIN, ship, "expedie");
  advanceShipment(db, ADMIN, ship, "livre");
  const r1 = recordReturn(db, ADMIN, { kind: "retour", orderLineId: line, qty: 1, reason: "Retour (test)" });
  const r2 = recordReturn(db, ADMIN, { kind: "retour", orderLineId: line, qty: 1, reason: "Retour abîmé (test)" });
  assert.equal(committedJars(db).get(lineA), before, "quarantaine");
  decideReturn(db, ADMIN, r1, true, "Intact (test)");
  decideReturn(db, ADMIN, r2, false, "Abîmé (test)");
  assert.equal(committedJars(db).get(lineA), before, "réintégré ou perdu : aucun bocal rendu à la Gestion");
  assert.deepEqual(checkInvariants(db), []);
});

test("Gestion : diminution sous les bocaux engagés et suppression refusées, rien n'est écrit", async () => {
  await assert.rejects(run("generateFiches", harvest(59, 41)), (e) => e.status === 409 && /ne peut pas descendre sous 60/.test(e.message));
  const st = gstore.readStore("real");
  assert.equal(st.lines.find((l) => l.id === lineA).quantity, 60, "fichier inchangé");
  await assert.rejects(run("deleteLine", { id: lineB }), (e) => e.status === 409 && /ne peut pas être supprimée/.test(e.message));
  await run("publishFiches", { ids: [ficheA, ficheB], value: false });
  const hId = st.lines.find((l) => l.id === lineA).harvestId;
  await assert.rejects(run("deleteItem", { kind: "harvest", id: hId }), (e) => e.status === 409);
  assert.equal(gstore.readStore("real").lines.length, 2, "récolte conservée");
  await run("publishFiches", { ids: [ficheA, ficheB] });
  // Augmentation autorisée et répercutée.
  await run("generateFiches", harvest(70, 30));
  const s = await link.autoSyncFromGestion();
  assert.equal(s.updated, 2);
  assert.equal(link.reconciliation(db).lots.find((l) => l.lineId === lineA).jarsProduced, 70);
  assert.equal(link.reconciliation(db).lots.find((l) => l.lineId === lineA).lineId, lineA, "identifiant stable après modification");
});

test("réconciliation : écart créé hors de l'application journalisé, puis résolu", async () => {
  const file = join(process.env.GESTION_DATA_DIR, "gestion-tracabilite.json");
  const original = readFileSync(file, "utf8");
  const edited = JSON.parse(original);
  edited.lines.find((l) => l.id === lineA).quantity = 10; // modification manuelle du fichier, sans garde-fou
  writeFileSync(file, JSON.stringify(edited));
  utimesSync(file, new Date(), new Date(Date.now() + 5000));
  const s = await link.autoSyncFromGestion();
  assert.equal(s.anomalies, 1);
  const rec = link.reconciliation(db);
  assert.equal(rec.anomalies[0].kind, "bocaux_insuffisants");
  assert.ok(link.openingChecks(db).checks.find((c) => c.key === "anomalies").ok === false);
  assert.ok(link.openingChecks(db).checks.find((c) => c.key === "bocaux").ok === false);
  assert.equal(listStock(db).find((i) => i.id === coffret).total, 47, "aucun article modifié en silence");
  writeFileSync(file, original);
  utimesSync(file, new Date(), new Date(Date.now() + 10000));
  const s2 = await link.autoSyncFromGestion();
  assert.equal(s2.openAnomalies, 0, "anomalie résolue");
});

test("création par l'API : la Gestion est relue avant d'engager des bocaux ; illisible = refus", async () => {
  const { action } = await import("../../src/lib/commerce/service.mjs");
  const freeB = () => link.reconciliation(db).lots.find((l) => l.lineId === lineB).jarsFree;
  assert.equal(freeB(), 25);
  await run("generateFiches", harvest(80, 20)); // B passe de 30 à 20, sans synchronisation explicite
  await assert.rejects(action("stock.createFromGestion", ADMIN, { label: "Périmé (fictif)", total: "25", compositions: [{ lineId: lineB, jarsPerUnit: "1" }] }), { code: "BOCAUX_INSUFFISANTS" });
  assert.equal(freeB(), 15);
  const file = join(process.env.GESTION_DATA_DIR, "gestion-tracabilite.json");
  const original = readFileSync(file, "utf8");
  writeFileSync(file, "{illisible");
  utimesSync(file, new Date(), new Date(Date.now() + 20000));
  await assert.rejects(action("stock.createFromGestion", ADMIN, { label: "Illisible (fictif)", total: "1", compositions: [{ lineId: lineB, jarsPerUnit: "1" }] }), (e) => e.code === "GESTION_INDISPONIBLE" && e.status === 503);
  assert.equal(link.reconciliation(db).lots.filter((l) => l.status === "retire").length, 0, "un fichier illisible ne retire aucune ligne");
  writeFileSync(file, original);
  utimesSync(file, new Date(), new Date(Date.now() + 30000));
});

test("interruption puis reprise : exécution précédente close « interrompue », aucun double comptage", async () => {
  db.prepare("INSERT INTO sync_runs (started_at, status, actor) VALUES (?, 'en_cours', 'test')").run(new Date().toISOString());
  const s = await link.autoSyncFromGestion({ force: true });
  const runs = link.reconciliation(db).runs;
  assert.equal(runs[0].status, "reussie");
  assert.equal(runs[1].status, "interrompue");
  assert.deepEqual([s.created, s.updated], [0, 0]);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM gestion_lots").get().n, 2);
});

test("variété saisie par son nom ou par son identifiant : même variété, conversion et prévisions justes", async () => {
  const { forecast } = await import("../../src/lib/commerce/stats.mjs");
  const service = await import("../../src/lib/commerce/service.mjs");
  const key = db.prepare("SELECT variety_id v FROM gestion_lots WHERE line_id = ?").get(lineA).v;
  const client = createClient(db, ADMIN, { category: "direct", lastName: "Variété (fictif)", email: "variete@example.test", country: "FR" });
  const named = addPrereservation(db, ADMIN, { clientId: client, varietyKey: " miel a (FICTIF) ", qty: 1 });
  addPrereservation(db, ADMIN, { clientId: client, varietyKey: key, qty: 2 });
  db.prepare("INSERT INTO waitlist (id, client_id, variety_key, qty, created_at, created_by) VALUES ('ancienne', ?, 'Miel A (fictif)', 4, '2026-12-14', 'test')").run(client); // saisie avant correction
  addPrereservation(db, ADMIN, { clientId: client, varietyKey: "Variété future (fictive)", qty: 1 });
  const f = forecast(db, ADMIN);
  assert.deepEqual(f.filter((x) => x.varietyKey === key).map((x) => [x.varietyLabel, x.demand]), [["Miel A (fictif)", 7]]);
  assert.ok(f.some((x) => x.varietyLabel === "Variété future (fictive)"));
  assert.ok(service.view("prereservations", ADMIN).some((p) => p.id === named && p.variety_label === "Miel A (fictif)"));
  const order = convertPrereservation(db, ADMIN, named, coffret, 1);
  cancelReservation(db, ADMIN, order, "Fin du test");
});

test("taux manuel : réponse exploitable par la page", async () => {
  const service = await import("../../src/lib/commerce/service.mjs");
  assert.deepEqual(await service.action("fx.manual", ADMIN, { quote: "QAR", rate: "3.9", effectiveDate: "2026-12-14", source: "Test" }), { ok: true });
});

test("concurrence entre processus : les derniers bocaux libres ne sont attribués qu'une fois", async () => {
  const free = link.reconciliation(db).lots.find((l) => l.lineId === lineA).jarsFree;
  assert.ok(free >= 5);
  if (free > 5) link.createItemFromGestion(db, ADMIN, { label: "Remplissage (fictif)", total: free - 5, compositions: [{ lineId: lineA, jarsPerUnit: 1 }] });
  const child = new URL("./gestion-child.mjs", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1");
  const res = await Promise.all(Array.from({ length: 5 }, () => exec(process.execPath, ["--no-warnings", child, commerceDbPath(), lineA, "5"]).then((r) => r.stdout)));
  assert.equal(res.filter((r) => r === "OK").length, 1, JSON.stringify(res));
  assert.equal(res.filter((r) => r === "BOCAUX_INSUFFISANTS").length, 4, JSON.stringify(res));
  assert.equal(link.reconciliation(db).lots.find((l) => l.lineId === lineA).jarsFree, 0);
});

test("ouverture des opérations : conditions techniques obligatoires, le mot de passe ne suffit pas", () => {
  const oc = link.openingChecks(db);
  assert.equal(oc.ready, false);
  const byKey = Object.fromEntries(oc.checks.map((c) => [c.key, c.ok]));
  assert.equal(byKey.sync, true); assert.equal(byKey.anomalies, true); assert.equal(byKey.bocaux, true); assert.equal(byKey.invariants, true);
  assert.equal(byKey.banque, false, "aucune coordonnée bancaire réelle");
  assert.equal(byKey.conditions, false);
  assert.equal(byKey.comptes, false, "comptes individuels pas encore livrés");
});
