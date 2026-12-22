// V10-04 — rapports de GESTION : exactitude, filtres, étanchéité, lecture seule.
// Base et Gestion temporaires ; données fictives.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tmp = mkdtempSync(join(tmpdir(), "maya-v1004-"));
process.env.GESTION_DATA_DIR = join(tmp, "data");
process.env.GESTION_DOCS_DIR = join(tmp, "docs");
process.env.GESTION_CODE_SECRET = "test-secret";
delete process.env.COMMERCE_DB_PATH;

const svc = await import("../../src/lib/gestion/service.mjs");
const { readStore } = await import("../../src/lib/gestion/store.mjs");
const { openCommerceDb } = await import("../../src/lib/commerce/db.mjs");
const link = await import("../../src/lib/commerce/gestionLink.mjs");
const o = await import("../../src/lib/commerce/orders.mjs");
const { sellDirectCash } = await import("../../src/lib/commerce/payments.mjs");
const { boxCounts } = await import("../../src/lib/commerce/stats.mjs");
const { checkInvariants } = await import("../../src/lib/commerce/stock.mjs");
const { view } = await import("../../src/lib/commerce/service.mjs");
const r = await import("../../src/lib/commerce/reports.mjs");

const ADMIN = { role: "admin", id: "admin-test" };
const run = (a, p) => svc.runAction("real", "test", a, p);
const gen = await run("generateFiches", { year: 2026, number: 1, total: 100, unitWeightG: 50, rawHoneyKg: "7,5", varieties: [{ name: "Miel A (fictif)", quantity: 60 }, { name: "Miel B (fictif)", quantity: 40 }] });
await run("publishFiches", { ids: gen.fiches.map((f) => f.id) });
await link.autoSyncFromGestion({ force: true });
const db = openCommerceDb();
const lots = link.reconciliation(db).lots;
const A = lots.find((l) => l.varietyName.startsWith("Miel A"));
const B = lots.find((l) => l.varietyName.startsWith("Miel B"));
const coffret = link.createItemFromGestion(db, ADMIN, { label: "Coffret A (fictif)", unit: "coffret", collection: "Volcan", total: 30, compositions: [{ lineId: A.lineId, jarsPerUnit: 1 }] });
const duo = link.createItemFromGestion(db, ADMIN, { label: "Duo (fictif)", unit: "collection", total: 10, compositions: [{ lineId: A.lineId, jarsPerUnit: 1 }, { lineId: B.lineId, jarsPerUnit: 1 }] });
db.prepare("UPDATE stock_items SET unit_price_minor = 10000").run();

const collab = o.createActor(db, ADMIN, { kind: "collaborateur", lastName: "Collab", country: "JP" });
const partner = o.createActor(db, ADMIN, { kind: "partenaire", lastName: "Parten", country: "KR" });
const client = (lastName, category, ownerActorId, country) => o.createClient(db, ADMIN, { category, ownerActorId, lastName, country, email: `${lastName.toLowerCase()}@example.test` });
const cJP = client("ClientJP", "collaborateur", collab, "JP");
const cKR = client("ClientKR", "partenaire", partner, "KR");
const cFR = client("ClientFR", "direct", null, "FR");

o.addWaitlist(db, ADMIN, { clientId: cJP, varietyKey: "Miel B (fictif)", qty: 4 });
o.addPrereservation(db, ADMIN, { clientId: cKR, varietyKey: "Miel A (fictif)", vintage: "2027", qty: 6 });
o.reserve(db, ADMIN, { clientId: cJP, lines: [{ stockItemId: coffret, qty: 3 }, { stockItemId: duo, qty: 2 }] });
o.cancelReservation(db, ADMIN, o.reserve(db, ADMIN, { clientId: cFR, lines: [{ stockItemId: coffret, qty: 1 }] }), "Test");
sellDirectCash(db, ADMIN, { reserveFn: () => o.reserve(db, ADMIN, { clientId: cKR, lines: [{ stockItemId: coffret, qty: 8 }] }), payment: { currency: "EUR", refRate: "1", refRateDate: "2026-12-14", receivedMinor: 80000, receivedAt: "2026-12-14" } });
const sold = db.prepare("SELECT l.id FROM order_lines l JOIN orders x ON x.id = l.order_id WHERE x.status = 'payee'").get().id;
// 8 vendus : 5 expédiés dont 5 livrés, 1 retourné, 1 annulé, 1 en préparation, 1 à préparer.
const ship = o.createShipment(db, ADMIN, { mode: "direct", recipientClientId: cKR, lines: [{ orderLineId: sold, qty: 5 }] });
o.advanceShipment(db, ADMIN, ship, "expedie"); o.advanceShipment(db, ADMIN, ship, "livre");
o.recordReturn(db, ADMIN, { kind: "retour", orderLineId: sold, qty: 1, reason: "Test" });
o.recordReturn(db, ADMIN, { kind: "annulation", orderLineId: sold, qty: 1, reason: "Test" });
o.createShipment(db, ADMIN, { mode: "direct", recipientClientId: cKR, lines: [{ orderLineId: sold, qty: 1 }] });

const values = (p) => Object.fromEntries(r.commercialReport(db, ADMIN, p).indicators.map((i) => [i.key, i.value]));

test("§012 — indicateurs exacts et identiques au Suivi de production", () => {
  assert.deepEqual(checkInvariants(db), []);
  assert.deepEqual(values(), { demandes: 4, prereservations: 6, reservations: 5, "attente-paiement": 0, payees: 1, vendues: 6, "a-preparer": 1, "a-expedier": 2, expediees: 4, livrees: 4, annulations: 2, retours: 1 });
  const v = values();
  const b = boxCounts(db, ADMIN);
  assert.deepEqual([v.reservations, v.vendues, v["a-expedier"], v.expediees, v.livrees], [b.reserved, b.paid, b.toShip, b.shipped, b.delivered]);
  assert.equal(r.commercialReport(db, ADMIN).available.value, 28 - 3 - 6 + (10 - 2), "2 coffrets en quarantaine sortis du commercialisable");
});

test("§012 — chaque chiffre égale la somme de son détail", () => {
  for (const { key } of r.INDICATORS) {
    const d = r.commercialReport(db, ADMIN, { indicateur: key });
    const i = d.indicators.find((x) => x.key === key);
    assert.equal(d.rows.reduce((n, x) => n + x.measure, 0), i.units, key);
    if (i.unit === "commandes") assert.equal(new Set(d.rows.map((x) => x.orderId)).size, i.value, key);
  }
  assert.throws(() => r.commercialReport(db, ADMIN, { indicateur: "inconnu" }), { code: "INDICATEUR_INCONNU" });
});

test("§012 — filtres", () => {
  assert.equal(values({ pays: "JP" }).reservations, 5);
  assert.equal(values({ pays: "FR" }).reservations, 0);
  assert.equal(values({ variete: B.varietyId }).reservations, 2, "Miel B : seulement la composition");
  assert.equal(values({ variete: A.varietyId }).reservations, 5);
  assert.equal(values({ millesime: "2027" }).prereservations, 6);
  assert.equal(values({ collection: "Volcan" }).reservations, 3);
  assert.equal(values({ collaborateur: collab }).vendues, 0);
  assert.equal(values({ partenaire: partner }).vendues, 6);
  assert.equal(values({ collaborateur: partner }).vendues, 0, "un partenaire n'est jamais un collaborateur");
  assert.equal(values({ client: cFR }).annulations, 1);
  assert.equal(values({ statut: "payee" }).reservations, 0);
  assert.equal(values({ paiement: "especes" }).payees, 1);
  assert.equal(values({ paiement: "virement" }).payees, 0);
  assert.equal(values({ du: "2000-01-01", au: "2000-01-02" }).demandes, 0);
  assert.equal(values({ du: "2000-01-01" }).demandes, 4);
  assert.throws(() => values({ du: "hier" }), { code: "PERIODE_INVALIDE" });
});

test("variété et millésime portent sur le même miel d'une composition", () => {
  db.exec("BEGIN");
  try {
    db.prepare("UPDATE gestion_lots SET year = 2025 WHERE line_id = ?").run(B.lineId);
    assert.equal(values({ variete: B.varietyId, millesime: "2025" }).reservations, 2);
    assert.equal(values({ variete: B.varietyId, millesime: "2026" }).reservations, 0);
  } finally { db.exec("ROLLBACK"); }
});

test("§013-§014 — portefeuilles séparés", () => {
  const c = r.actorsReport(db, ADMIN, "collaborateur").actors;
  const p = r.actorsReport(db, ADMIN, "partenaire").actors;
  assert.deepEqual([c.length, c[0].clients, c[0].waitingClients, c[0].reservations, c[0].payees], [1, 1, 1, 5, 0]);
  assert.deepEqual([p.length, p[0].clients, p[0].waitingClients, p[0].prereservations, p[0].vendues], [1, 1, 0, 6, 6]);
  const f = r.actorReport(db, ADMIN, partner);
  assert.ok(f.history.every((x) => x.client.id === cKR));
  assert.equal(f.shipments.length, 2); assert.equal(f.payments.length, 1);
  assert.throws(() => r.actorsReport(db, ADMIN, "admin"), { code: "CATEGORIE_INVALIDE" });
  assert.throws(() => r.actorReport(db, ADMIN, "x"), { code: "ACTEUR_INCONNU" });
});

test("§015 — clients : catégories, attente, paiement, livraison", () => {
  const d = r.clientsReport(db, ADMIN);
  assert.deepEqual(d.counts, { direct: 1, vip: 0, collaborateur: 1, partenaire: 1, attente: 1, total: 3 });
  const kr = r.clientReport(db, ADMIN, cKR);
  assert.equal(kr.client.responsible.name, "Parten");
  const line = kr.history.find((x) => x.status === "payee");
  assert.deepEqual([line.label, line.vintage, line.qty, line.country, line.paymentConfirmed, line.shipped, line.delivered], ["Coffret A (fictif)", "2026", 8, "KR", true, 4, 4]);
  assert.ok(kr.history.every((x) => x.client.id === cKR));
});

test("§011 — kilogrammes, bocaux et coffrets séparés, composition comptée une fois, à venir", async () => {
  const d = r.harvestReport(db, ADMIN, readStore("real"));
  assert.deepEqual([d.totals.rawHoneyKg, d.totals.jars, d.totals.packagedG, d.totals.boxes, d.totals.collections], [7.5, 100, 5000, 28, 10]);
  assert.equal(d.totals.sellable, 38, "la composition de deux miels n'est pas comptée deux fois");
  const a = d.harvests[0].lines.find((l) => l.id === A.lineId);
  assert.deepEqual([a.jarsCommitted, a.jarsFree, a.articles.length, a.published], [40, 20, 2, true]);
  const store = readStore("real");
  const yearId = store.years[0].id;
  store.harvests.push({ id: "futur", yearId, number: 2, date: "2999-01-01", status: "planifiee" }, { id: "passe", yearId, number: 3, date: "2020-01-01", status: "planifiee" });
  const n = r.harvestReport(db, ADMIN, store);
  assert.deepEqual(n.upcoming.map((h) => h.id), ["futur"]);
  assert.ok(n.harvests.some((h) => h.id === "passe"), "une récolte passée n'est jamais « à venir »");
});

test("aucun lieu de récolte dans le rapport", () => {
  const store = readStore("real");
  store.harvests[0].siteId = "SITE-SECRET"; store.harvests[0].provenance = { place: "LIEU-SECRET" };
  assert.doesNotMatch(JSON.stringify(r.harvestReport(db, ADMIN, store)), /SECRET/);
});

test("réservé à Admin et lecture seule", () => {
  for (const who of [{ role: "collaborateur", id: collab }, { role: "partenaire", id: partner }, { role: "client", id: cFR }]) {
    for (const f of [() => r.commercialReport(db, who), () => r.actorsReport(db, who, "collaborateur"), () => r.actorReport(db, who, collab), () => r.clientsReport(db, who), () => r.clientReport(db, who, cFR), () => r.harvestReport(db, who, readStore("real"))]) assert.throws(f, { code: "INTERDIT" });
  }
  const before = db.prepare("SELECT total_changes() n").get().n;
  for (const [name, p] of [["rapport-recoltes"], ["rapport-commercial"], ["rapport-acteurs", { categorie: "partenaire" }], ["rapport-acteur", { id: collab }], ["rapport-clients"], ["rapport-client", { id: cFR }]]) assert.ok(view(name, ADMIN, p));
  assert.equal(db.prepare("SELECT total_changes() n").get().n, before, "aucune écriture");
  assert.doesNotMatch(readFileSync(new URL("../../src/lib/commerce/reports.mjs", import.meta.url), "utf8"), /\b(INSERT INTO|UPDATE \w+ SET|DELETE FROM)\b/);
});
