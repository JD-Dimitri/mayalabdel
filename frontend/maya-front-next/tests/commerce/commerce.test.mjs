// V9 — moteur commercial : stock, réservations, paiements, devises, expéditions, permissions.
// Base SQLite TEMPORAIRE et isolée par test (jamais data/commerce.sqlite). Données fictives.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { openCommerceDb, closeCommerceDb, setSetting, SCHEMA_VERSION } from "../../src/lib/commerce/db.mjs";
import { createStockItem, recordLoss, correctStock, listStock, movements, checkInvariants, getItem, snapshot } from "../../src/lib/commerce/stock.mjs";
import { createActor, createClient, reserve, cancelReservation, addPrereservation, addWaitlist, convertPrereservation, createShipment, advanceShipment, recordReturn, decideReturn, orderDetail } from "../../src/lib/commerce/orders.mjs";
import { refreshRates, getRate, usableRate, recordManualRate } from "../../src/lib/commerce/fx.mjs";
import { saveBankConfig, selectBankConfig, ibanValid } from "../../src/lib/commerce/bank.mjs";
import { generateInstructions, declareTransfer, recordPayment, confirmPayment, quote, sellDirectCash } from "../../src/lib/commerce/payments.mjs";
import { boxCounts, dashboard, byCountry, forecast } from "../../src/lib/commerce/stats.mjs";
import { toMinor, formatMinor, convertMinor, invertRate } from "../../src/lib/commerce/money.mjs";
import { INITIAL_CURRENCIES } from "../../src/lib/commerce/currencies.mjs";

const ADMIN = { role: "admin", id: "admin-test" };
const run = promisify(execFile);

function fresh() {
  const dir = mkdtempSync(join(tmpdir(), "maya-commerce-"));
  const path = join(dir, "commerce.sqlite");
  const db = openCommerceDb(path);
  return { db, path, done: () => { closeCommerceDb(path); rmSync(dir, { recursive: true, force: true }); } };
}

// Taux fictifs de démonstration (format du fournisseur), JAMAIS utilisés hors des tests.
const FAKE = { EUR: "1", GBP: "0.834975", USD: "1.07884", CNY: "7.210742", JPY: "174.128209", KRW: "1431.268274", SAR: "4.045707", AED: "3.962096", SGD: "1.398859", HKD: "8.448016", OMR: "0.414817", KWD: "0.336671", QAR: "3.927033", CHF: "0.930294" };
function fakeFetch(date = new Date()) {
  return async () => ({ ok: true, json: async () => ({ result: "success", base_code: "EUR", time_last_update_utc: date.toUTCString(), rates: FAKE }) });
}

function setupSales(db) {
  const item = createStockItem(db, ADMIN, { varietyKey: "fleur-de-volcan", varietyLabel: "FLEUR DE VOLCAN (fictif)", vintage: "2026", total: 120, unitPriceMinor: 25000 });
  const client = createClient(db, ADMIN, { category: "direct", lastName: "Exemple", firstName: "Client", email: "client.exemple@example.test", country: "JP" });
  return { item, client };
}

test("schéma : migrations versionnées appliquées, 14 devises initiales", () => {
  const t = fresh();
  try {
    assert.equal(t.db.prepare("PRAGMA user_version").get().user_version, SCHEMA_VERSION);
    assert.equal(t.db.prepare("SELECT COUNT(*) n FROM currencies").get().n, 14);
    assert.deepEqual(t.db.prepare("SELECT code FROM currencies ORDER BY code").all().map((r) => r.code), INITIAL_CURRENCIES.map((c) => c.code).sort());
  } finally { t.done(); }
});

test("§044 — invariants exacts de l'exemple 120 = réservés + vendus + disponibles", async () => {
  const t = fresh();
  const { db } = t;
  try {
    const { item, client } = setupSales(db);
    // État initial : 45 réservés, 35 vendus, 40 disponibles.
    const r45 = reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 45 }] });
    const s35 = reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 35 }] });
    db.prepare("UPDATE orders SET status = 'payee' WHERE id = ?").run(s35); // préparation de l'état initial
    db.prepare("UPDATE stock_items SET reserved = reserved - 35, sold = sold + 35 WHERE id = ?").run(item);
    const st = () => { const s = snapshot(getItem(db, item)); return [s.total, s.reserved, s.sold, s.available]; };
    assert.deepEqual(st(), [120, 45, 35, 40]);
    // Nouvelle réservation de 5.
    const r5 = reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 5 }] });
    assert.deepEqual(st(), [120, 50, 35, 35]);
    // Paiement confirmé de ces 5 réservations : RÉSERVÉS → VENDUS, disponible inchangé.
    await setRates(db);
    bank(db);
    generateInstructions(db, ADMIN, r5, "EUR");
    const p = recordPayment(db, ADMIN, { method: "virement", orderId: r5, receivedMinor: 125000, receivedAt: "2026-12-14" });
    confirmPayment(db, ADMIN, p.id);
    assert.deepEqual(st(), [120, 45, 40, 35]);
    // Nouvelle vente directe payée de 10.
    sellDirectCash(db, ADMIN, { reserveFn: () => reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 10 }] }), payment: { currency: "EUR", refRate: "1", refRateDate: "2026-12-14", receivedMinor: 250000, receivedAt: "2026-12-14" } });
    assert.deepEqual(st(), [120, 45, 50, 25]);
    // Annulation validée de 5 réservations (une réservation de 5 sur les 45).
    const r5b = reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 5 }] });
    assert.deepEqual(st(), [120, 50, 50, 20]);
    cancelReservation(db, ADMIN, r5b, "Annulation validée (test)");
    assert.deepEqual(st(), [120, 45, 50, 25]);
    void r45;
    assert.deepEqual(checkInvariants(db), []);
  } finally { t.done(); }
});

function setRates(db, date) {
  return refreshRates(db, "exchangerate-api-open", { fetchImpl: fakeFetch(date) });
}
function bank(db, extra = {}) {
  return saveBankConfig(db, ADMIN, { label: "Compte fictif multidevise", holder: "TITULAIRE FICTIF", bankName: "BANQUE FICTIVE", bankCountry: "FR", iban: "FR7630006000011234567890189", bic: "AGRIFRPP", currencies: INITIAL_CURRENCIES.map((c) => c.code), countries: [], status: "actif", ...extra });
}

test("§044 — stock jamais négatif, double réservation refusée, rien d'écrit en cas d'échec", () => {
  const t = fresh();
  const { db } = t;
  try {
    const { item, client } = setupSales(db);
    reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 118 }] });
    const before = db.prepare("SELECT COUNT(*) n FROM orders").get().n;
    assert.throws(() => reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 3 }] }), { code: "STOCK_INSUFFISANT" });
    assert.equal(db.prepare("SELECT COUNT(*) n FROM orders").get().n, before, "commande annulée avec la transaction");
    assert.equal(snapshot(getItem(db, item)).available, 2);
    // La base refuse d'elle-même un état incohérent, même par une requête directe.
    assert.throws(() => db.prepare("UPDATE stock_items SET reserved = 500 WHERE id = ?").run(item), /CHECK constraint failed/);
  } finally { t.done(); }
});

test("§044 / §093 — réservation concurrente du dernier coffret ENTRE PROCESSUS : une seule réussit", async () => {
  const t = fresh();
  const { db, path } = t;
  try {
    const item = createStockItem(db, ADMIN, { varietyKey: "v", varietyLabel: "V (fictif)", total: 1, unitPriceMinor: 100 });
    const client = createClient(db, ADMIN, { category: "direct", lastName: "Concurrence", email: "c@example.test" });
    const child = new URL("./reserve-child.mjs", import.meta.url);
    const results = await Promise.all(Array.from({ length: 6 }, () => run(process.execPath, ["--no-warnings", child.pathname.replace(/^\/([A-Z]:)/, "$1"), path, client, item]).then((r) => r.stdout)));
    assert.equal(results.filter((r) => r === "OK").length, 1, JSON.stringify(results));
    assert.equal(results.filter((r) => r === "STOCK_INSUFFISANT").length, 5, JSON.stringify(results));
    const s = snapshot(getItem(db, item));
    assert.equal(s.reserved, 1);
    assert.equal(s.available, 0);
  } finally { t.done(); }
});

test("§067 — double confirmation sans double mouvement ; paiement incomplet jamais confirmé sans motif", async () => {
  const t = fresh();
  const { db } = t;
  try {
    const { item, client } = setupSales(db);
    await setRates(db); bank(db);
    const o = reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 2 }] });
    const ins = generateInstructions(db, ADMIN, o, "JPY");
    // 2 × 250,00 € × 174.128209 = 87 064,1045 → 87 064 JPY (0 décimale).
    assert.equal(ins.payAmountMinor, 87064);
    const partial = recordPayment(db, ADMIN, { method: "virement", orderId: o, receivedMinor: 80000, receivedAt: "2026-12-14" });
    assert.equal(partial.complete, false);
    assert.throws(() => confirmPayment(db, ADMIN, partial.id), { code: "PAIEMENT_INCOMPLET" });
    assert.equal(snapshot(getItem(db, item)).sold, 0);
    const full = recordPayment(db, ADMIN, { method: "virement", orderId: o, receivedMinor: 87064, feesMinor: 0, receivedAt: "2026-12-15" });
    assert.equal(full.complete, true);
    const m0 = movements(db, item).length;
    assert.equal(confirmPayment(db, ADMIN, full.id).already, false);
    assert.equal(confirmPayment(db, ADMIN, full.id).already, true);
    assert.equal(confirmPayment(db, ADMIN, partial.id).already, true, "commande déjà payée : aucun effet");
    assert.equal(movements(db, item).length, m0 + 1, "un seul mouvement de vente");
    assert.deepEqual([snapshot(getItem(db, item)).reserved, snapshot(getItem(db, item)).sold], [0, 2]);
    // Confirmation motivée d'un paiement incomplet : possible, historisée.
    const o2 = reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 1 }] });
    generateInstructions(db, ADMIN, o2, "EUR");
    const low = recordPayment(db, ADMIN, { method: "virement", orderId: o2, receivedMinor: 24950, receivedAt: "2026-12-15" });
    assert.equal(low.gapMinor, -50n);
    confirmPayment(db, ADMIN, low.id, { overrideReason: "Frais bancaires du client acceptés (test)" });
    assert.ok(db.prepare("SELECT override_reason FROM payments WHERE id = ?").get(low.id).override_reason);
  } finally { t.done(); }
});

test("§034 — statuts exacts sans double comptage (45 = 13 + 32 ; 32 = 12 + 20 ; 20 = 5 + 15)", async () => {
  const t = fresh();
  const { db } = t;
  try {
    const item = createStockItem(db, ADMIN, { varietyKey: "v", varietyLabel: "V (fictif)", total: 100, unitPriceMinor: 100 });
    const actor = createActor(db, ADMIN, { kind: "collaborateur", lastName: "Collab", country: "JP" });
    const client = createClient(db, ADMIN, { category: "collaborateur", ownerActorId: actor, lastName: "Client", email: "s@example.test", country: "JP" });
    await setRates(db); bank(db);
    reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 13 }] });
    const paid = reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 32 }] });
    generateInstructions(db, ADMIN, paid, "EUR");
    confirmPayment(db, ADMIN, recordPayment(db, ADMIN, { method: "virement", orderId: paid, receivedMinor: 3200, receivedAt: "2026-12-14" }).id);
    const line = orderDetail(db, ADMIN, paid).lines[0].id;
    const shipA = createShipment(db, ADMIN, { mode: "groupe", recipientActorId: actor, lines: [{ orderLineId: line, qty: 15 }] });
    const shipB = createShipment(db, ADMIN, { mode: "direct", recipientClientId: client, lines: [{ orderLineId: line, qty: 5 }] });
    advanceShipment(db, ADMIN, shipA, "expedie");
    advanceShipment(db, ADMIN, shipB, "expedie");
    advanceShipment(db, ADMIN, shipB, "en_cours");
    advanceShipment(db, ADMIN, shipA, "livre");
    assert.deepEqual(boxCounts(db, ADMIN), { reserved: 13, paid: 32, toShip: 12, shipped: 20, inTransit: 5, delivered: 15, requested: 45 });
    // Expédition partielle et quantités : impossible d'expédier plus que le reliquat.
    assert.throws(() => createShipment(db, ADMIN, { mode: "direct", recipientClientId: client, lines: [{ orderLineId: line, qty: 13 }] }), { code: "QUANTITE_INVALIDE" });
    // Livré n'est pas expédié deux fois ; transition illégale refusée.
    assert.throws(() => advanceShipment(db, ADMIN, shipA, "en_cours"), { code: "TRANSITION_INVALIDE" });
    assert.equal(advanceShipment(db, ADMIN, shipA, "livre").already, true);
    const country = byCountry(db, ADMIN).find((c) => c.country === "JP");
    assert.equal(country.clients, 1);
    assert.equal(country.collaborators, 1);
    assert.equal(country.boxes.toShip, 12);
    assert.deepEqual(checkInvariants(db), []);
  } finally { t.done(); }
});

test("§048 — expédition groupée : uniquement des clients du portefeuille du destinataire ; commande non payée refusée", () => {
  const t = fresh();
  const { db } = t;
  try {
    const item = createStockItem(db, ADMIN, { varietyKey: "v", varietyLabel: "V", total: 10, unitPriceMinor: 100 });
    const a1 = createActor(db, ADMIN, { kind: "collaborateur", lastName: "A1" });
    const a2 = createActor(db, ADMIN, { kind: "partenaire", lastName: "A2" });
    const c2 = createClient(db, ADMIN, { category: "partenaire", ownerActorId: a2, lastName: "C2" });
    const o = reserve(db, ADMIN, { clientId: c2, lines: [{ stockItemId: item, qty: 2 }] });
    const line = orderDetail(db, ADMIN, o).lines[0].id;
    assert.throws(() => createShipment(db, ADMIN, { mode: "groupe", recipientActorId: a2, lines: [{ orderLineId: line, qty: 1 }] }), { code: "NON_PAYEE" });
    db.prepare("UPDATE orders SET status = 'payee' WHERE id = ?").run(o);
    db.prepare("UPDATE stock_items SET reserved = reserved - 2, sold = sold + 2 WHERE id = ?").run(item);
    assert.throws(() => createShipment(db, ADMIN, { mode: "groupe", recipientActorId: a1, lines: [{ orderLineId: line, qty: 1 }] }), { code: "DESTINATAIRE_INCOHERENT" });
    assert.ok(createShipment(db, ADMIN, { mode: "groupe", recipientActorId: a2, lines: [{ orderLineId: line, qty: 1 }] }));
  } finally { t.done(); }
});

test("§051 — retour et annulation : quarantaine, jamais de réintégration automatique", async () => {
  const t = fresh();
  const { db } = t;
  try {
    const { item, client } = setupSales(db);
    await setRates(db); bank(db);
    const o = reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 4 }] });
    generateInstructions(db, ADMIN, o, "EUR");
    confirmPayment(db, ADMIN, recordPayment(db, ADMIN, { method: "virement", orderId: o, receivedMinor: 100000, receivedAt: "2026-12-14" }).id);
    const line = orderDetail(db, ADMIN, o).lines[0].id;
    const sh = createShipment(db, ADMIN, { mode: "direct", recipientClientId: client, lines: [{ orderLineId: line, qty: 2 }] });
    advanceShipment(db, ADMIN, sh, "expedie");
    advanceShipment(db, ADMIN, sh, "livre");
    const ret = recordReturn(db, ADMIN, { kind: "retour", orderLineId: line, qty: 1, reason: "Bocal fêlé (test)" });
    const can = recordReturn(db, ADMIN, { kind: "annulation", orderLineId: line, qty: 2, reason: "Annulation client (test)" });
    let s = snapshot(getItem(db, item));
    assert.deepEqual([s.total, s.sold, s.shipped, s.delivered, s.quarantine, s.available], [117, 1, 1, 1, 3, 116]);
    assert.throws(() => recordReturn(db, ADMIN, { kind: "annulation", orderLineId: line, qty: 1, reason: "x" }), { code: "QUANTITE_INVALIDE" });
    decideReturn(db, ADMIN, ret, false, "Produit alimentaire ouvert : non réintégrable");
    decideReturn(db, ADMIN, can, true, "Coffrets jamais expédiés, intacts");
    assert.equal(decideReturn(db, ADMIN, can, true, "bis").already, true);
    s = snapshot(getItem(db, item));
    assert.deepEqual([s.total, s.quarantine, s.lost, s.available], [119, 0, 1, 118]);
    assert.deepEqual(checkInvariants(db), []);
  } finally { t.done(); }
});

test("§040-§041 — pré-réservation sans stock fictif ; conversion par Admin ; prévision sans double comptage", () => {
  const t = fresh();
  const { db } = t;
  try {
    const client = createClient(db, ADMIN, { category: "vip", lastName: "VIP", email: "vip@example.test", country: "SA" });
    const pre = addPrereservation(db, ADMIN, { clientId: client, varietyKey: "baies-roses", qty: 140 });
    addWaitlist(db, ADMIN, { clientId: client, varietyKey: "autre", qty: 5 });
    assert.equal(db.prepare("SELECT COUNT(*) n FROM stock_items").get().n, 0, "aucun stock créé");
    const item = createStockItem(db, ADMIN, { varietyKey: "baies-roses", varietyLabel: "Baies roses (fictif)", total: 85, unitPriceMinor: 100 });
    let f = forecast(db, ADMIN).find((x) => x.varietyKey === "baies-roses");
    assert.equal(f.unmet, 55, "140 demandés / 85 disponibles → 55");
    const orderId = convertPrereservation(db, ADMIN, pre, item, 85);
    assert.ok(orderId);
    assert.throws(() => convertPrereservation(db, ADMIN, pre, item, 1), { code: "DEJA_TRAITEE" });
    f = forecast(db, ADMIN).find((x) => x.varietyKey === "baies-roses");
    assert.equal(f, undefined, "pré-réservation convertie : plus comptée dans la demande ouverte");
  } finally { t.done(); }
});

test("§078 / §095 — permissions serveur : portefeuilles isolés, IDOR refusé, fonctions Admin interdites", () => {
  const t = fresh();
  const { db } = t;
  try {
    const item = createStockItem(db, ADMIN, { varietyKey: "v", varietyLabel: "V", total: 10, unitPriceMinor: 100 });
    const a1 = createActor(db, ADMIN, { kind: "collaborateur", lastName: "A1" });
    const a2 = createActor(db, ADMIN, { kind: "partenaire", lastName: "A2" });
    const W1 = { role: "collaborateur", id: a1 };
    const W2 = { role: "partenaire", id: a2 };
    // Un collaborateur crée un client : rattaché d'office à SON portefeuille, quoi que dise la requête.
    const c1 = createClient(db, W1, { category: "direct", ownerActorId: a2, lastName: "Du collaborateur", email: "c1@example.test" });
    const row = db.prepare("SELECT category, owner_actor_id FROM clients WHERE id = ?").get(c1);
    assert.deepEqual([row.category, row.owner_actor_id], ["collaborateur", a1]);
    const c2 = createClient(db, W2, { lastName: "Du partenaire", email: "c2@example.test" });
    // Réservation pour son client : permise ; pour le client d'un autre : refusée (même message qu'inexistant).
    const o1 = reserve(db, W1, { clientId: c1, lines: [{ stockItemId: item, qty: 1 }] });
    assert.throws(() => reserve(db, W1, { clientId: c2, lines: [{ stockItemId: item, qty: 1 }] }), { code: "INTERDIT" });
    assert.throws(() => reserve(db, W1, { clientId: "inexistant", lines: [{ stockItemId: item, qty: 1 }] }), { code: "INTERDIT" });
    assert.throws(() => orderDetail(db, W2, o1), { code: "INTERDIT" });
    // Client : seulement ses propres commandes.
    assert.ok(orderDetail(db, { role: "client", id: c1 }, o1));
    assert.throws(() => orderDetail(db, { role: "client", id: c2 }, o1), { code: "INTERDIT" });
    // Fonctions réservées à l'Admin.
    assert.throws(() => createStockItem(db, W1, { varietyKey: "x", varietyLabel: "x", total: 5 }), { code: "INTERDIT" });
    assert.throws(() => correctStock(db, W1, item, 5, "x"), { code: "INTERDIT" });
    assert.throws(() => recordLoss(db, W2, item, 1, "x"), { code: "INTERDIT" });
    assert.throws(() => cancelReservation(db, W1, o1, "x"), { code: "INTERDIT" });
    assert.throws(() => bank(db) && saveBankConfig(db, W1, { label: "x" }), { code: "INTERDIT" });
    assert.throws(() => recordPayment(db, W1, { method: "virement", orderId: o1, receivedMinor: 1, receivedAt: "2026-12-14" }), { code: "INTERDIT" });
    assert.throws(() => confirmPayment(db, { role: "client", id: c1 }, "x"), { code: "INTERDIT" });
    assert.throws(() => createShipment(db, W1, { mode: "direct", recipientClientId: c1, lines: [] }), { code: "INTERDIT" });
    assert.throws(() => dashboard(db, W1), { code: "INTERDIT" });
    // Rôle forgé ou absent.
    assert.throws(() => reserve(db, { role: "superadmin", id: "x" }, { clientId: c1, lines: [] }), { code: "NON_AUTHENTIFIE" });
    // Statistiques limitées au portefeuille.
    assert.equal(boxCounts(db, W2).reserved, 0);
    assert.equal(boxCounts(db, W1).reserved, 1);
  } finally { t.done(); }
});

test("§037 — contrôle des doublons de clients", () => {
  const t = fresh();
  const { db } = t;
  try {
    createClient(db, ADMIN, { category: "direct", lastName: "Martin", firstName: "Lou", email: "lou@example.test", country: "CH" });
    assert.throws(() => createClient(db, ADMIN, { category: "direct", lastName: "MARTIN", firstName: "lou", country: "CH" }), { code: "DOUBLON_POSSIBLE" });
    assert.throws(() => createClient(db, ADMIN, { category: "direct", lastName: "Autre", email: "LOU@example.test" }), { code: "DOUBLON_POSSIBLE" });
    assert.ok(createClient(db, ADMIN, { category: "direct", lastName: "Martin", firstName: "Lou", country: "CH" }, { acceptDuplicate: true }), "homonyme confirmé par Admin");
    assert.throws(() => createClient(db, ADMIN, { category: "direct", lastName: "X", email: "lou@example.test" }, { acceptDuplicate: true }), { code: "CLIENT_EN_DOUBLE" });
  } finally { t.done(); }
});

test("§061 / §094 — précision : conversions des 14 devises, arrondis JPY, KRW, OMR, KWD", () => {
  assert.equal(formatMinor(convertMinor(toMinor("250.00", "EUR"), "EUR", FAKE.JPY, "JPY"), "JPY"), "43532");   // 43532.05225
  assert.equal(formatMinor(convertMinor(toMinor("250.00", "EUR"), "EUR", FAKE.KRW, "KRW"), "KRW"), "357817"); // 357817.0685
  assert.equal(formatMinor(convertMinor(toMinor("250.00", "EUR"), "EUR", FAKE.OMR, "OMR"), "OMR"), "103.704"); // 103.70425
  assert.equal(formatMinor(convertMinor(toMinor("250.00", "EUR"), "EUR", FAKE.KWD, "KWD"), "KWD"), "84.168");  // 84.16775 → demi-supérieur
  assert.equal(formatMinor(convertMinor(toMinor("0.10", "EUR"), "EUR", "3", "USD"), "USD"), "0.30", "aucune erreur de flottant (0,1 × 3)");
  assert.equal(formatMinor(convertMinor(toMinor("1.005", "OMR"), "OMR", "1", "OMR"), "OMR"), "1.005");
  assert.equal(formatMinor(convertMinor(5n, "EUR", "0.5", "EUR"), "EUR"), "0.03", "demi-supérieur : 0,025 → 0,03");
  assert.throws(() => toMinor("10.5", "JPY"), { code: "PRECISION_EXCESSIVE" });
  assert.throws(() => toMinor("1e3", "EUR"), { code: "DECIMAL_INVALIDE" });
  assert.equal(invertRate("4"), "0.25");
  for (const c of INITIAL_CURRENCIES) {
    const v = convertMinor(toMinor("1000", "EUR"), "EUR", FAKE[c.code], c.code);
    assert.ok(v > 0n, c.code);
    assert.match(formatMinor(v, c.code), c.decimals ? new RegExp(`^\\d+\\.\\d{${c.decimals}}$`) : /^\d+$/, c.code);
  }
});

test("§057-§058 / §069 — taux : couverture, jour ou dernier disponible, périmé, panne, aucun taux fictif", async () => {
  const t = fresh();
  const { db } = t;
  try {
    assert.equal(getRate(db, "JPY").status, "absent");
    assert.throws(() => usableRate(db, "JPY"), { code: "TAUX_INDISPONIBLE" });
    const friday = new Date("2026-12-11T00:05:00Z");
    const r = await setRates(db, friday);
    assert.equal(r.ok, true);
    assert.equal(r.saved.length, 14, "les 14 devises couvertes");
    assert.equal(getRate(db, "KWD", { now: new Date("2026-12-11T09:00:00Z") }).label, "TAUX DE CHANGE DU JOUR");
    const monday = getRate(db, "KWD", { now: new Date("2026-12-14T09:00:00Z") });
    assert.equal(monday.status, "dernier");
    assert.equal(monday.label, "DERNIER TAUX DISPONIBLE");
    assert.equal(monday.effectiveDate, "2026-12-11");
    assert.equal(getRate(db, "KWD", { now: new Date("2026-12-20T09:00:00Z") }).status, "perime");
    setSetting(db, "fx.maxAgeHours", 200, "test");
    assert.equal(getRate(db, "KWD", { now: new Date("2026-12-14T09:00:00Z") }).status, "dernier", "ancienneté maximale configurable");
    // Panne du fournisseur : dernier taux conservé, essai journalisé, aucun taux inventé.
    const ko = await refreshRates(db, "exchangerate-api-open", { fetchImpl: async () => { throw new Error("réseau indisponible"); } });
    assert.equal(ko.ok, false);
    assert.equal(db.prepare("SELECT COUNT(*) n FROM fx_fetches WHERE ok = 0").get().n, 1);
    assert.equal(getRate(db, "KWD", { now: new Date("2026-12-14T09:00:00Z") }).rate, FAKE.KWD);
    // Réponse incohérente (base ≠ EUR) : refusée.
    const bad = await refreshRates(db, "exchangerate-api-open", { fetchImpl: async () => ({ ok: true, json: async () => ({ result: "success", base_code: "USD", time_last_update_utc: new Date().toUTCString(), rates: FAKE }) }) });
    assert.equal(bad.ok, false);
    // Intervention Admin historisée, avec sa source ; refusée à un non-admin.
    assert.throws(() => recordManualRate(db, { role: "collaborateur", id: "x" }, { quote: "QAR", rate: "3.9", effectiveDate: "2026-12-14", source: "x" }), { code: "INTERDIT" });
    assert.throws(() => recordManualRate(db, ADMIN, { quote: "QAR", rate: "3.9", effectiveDate: "2026-12-14", source: "" }), { code: "SOURCE_OBLIGATOIRE" });
  } finally { t.done(); }
});

test("§063-§064 — coordonnées compatibles, aucune coordonnée fictive, taux figé, expiration et remplacement", async () => {
  const t = fresh();
  const { db } = t;
  try {
    const { item, client } = setupSales(db);
    await setRates(db);
    const o = reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 1 }] });
    assert.throws(() => generateInstructions(db, ADMIN, o, "JPY"), { code: "AUCUNE_COORDONNEE" });
    // Compte réservé à la Suisse en CHF : incompatible avec un client japonais payant en JPY.
    bank(db, { label: "CH", countries: ["CH"], currencies: ["CHF"] });
    assert.equal(selectBankConfig(db, "JP", "JPY"), null);
    const general = bank(db, { label: "Multidevise", currencies: ["EUR", "JPY", "USD"], countries: [], priority: 50 });
    const japan = bank(db, { label: "Japon", currencies: ["JPY"], countries: ["JP"], priority: 90, iban: null, accountNumber: "1234567", bic: null, localCode: "0005" });
    assert.equal(selectBankConfig(db, "JP", "JPY").id, japan, "le compte du pays passe avant le compte général");
    assert.equal(selectBankConfig(db, "US", "JPY").id, general);
    const now = new Date();
    const first = generateInstructions(db, ADMIN, o, "JPY", { now });
    assert.equal(first.rate, FAKE.JPY);
    assert.equal(first.bank.accountNumber, "1234567");
    assert.equal(first.bank.iban, null, "aucun IBAN imposé hors zone IBAN");
    // Le taux change ensuite : le montant déjà communiqué ne bouge pas.
    db.prepare("UPDATE fx_rates SET rate = '200' WHERE quote = 'JPY'").run();
    const row = db.prepare("SELECT pay_amount_minor, rate FROM payment_instructions WHERE id = ?").get(first.id);
    assert.deepEqual([row.pay_amount_minor, row.rate], [first.payAmountMinor, FAKE.JPY]);
    assert.equal(quote(db, 25000, "JPY").amountMinor, 50000n, "le catalogue suit le taux, pas les instructions");
    // Expiration (durée configurable) puis nouvelles instructions : historique conservé.
    setSetting(db, "payments.instructionValidityHours", 1, "test");
    const second = generateInstructions(db, ADMIN, o, "JPY", { now: new Date(now.getTime() + 2 * 3600e3) });
    assert.notEqual(second.transferRef, first.transferRef);
    assert.equal(db.prepare("SELECT status FROM payment_instructions WHERE id = ?").get(first.id).status, "remplacee");
    assert.match(second.transferRef, /^ML-\d{10}-[A-HJ-NP-Z2-9]{4}$/);
  } finally { t.done(); }
});

test("§053 / §094 — déclaration ≠ paiement ; montant jamais pris du navigateur ; banque protégée", async () => {
  const t = fresh();
  const { db } = t;
  try {
    const item = createStockItem(db, ADMIN, { varietyKey: "v", varietyLabel: "V", total: 5, unitPriceMinor: 25000 });
    const a = createActor(db, ADMIN, { kind: "collaborateur", lastName: "A" });
    const c = createClient(db, { role: "collaborateur", id: a }, { lastName: "C", email: "c@example.test", country: "SG" });
    await setRates(db); bank(db);
    const W = { role: "collaborateur", id: a };
    // Un prix envoyé par le navigateur est ignoré : le prix vient de l'article.
    const o = reserve(db, W, { clientId: c, lines: [{ stockItemId: item, qty: 1, unitPriceMinor: 1 }] });
    assert.equal(orderDetail(db, W, o).total_ref_minor, 25000);
    const ins = generateInstructions(db, { role: "client", id: c }, o, "SGD");
    assert.equal(ins.payAmountMinor, 34971); // 250 × 1.398859 = 349.71475 → 349.71
    declareTransfer(db, { role: "client", id: c }, o, { amountMinor: 34971, currency: "SGD" });
    assert.equal(db.prepare("SELECT status FROM orders WHERE id = ?").get(o).status, "reservee", "la déclaration ne confirme rien");
    assert.equal(snapshot(getItem(db, item)).sold, 0);
    // Modification bancaire : réservée à l'Admin, IBAN contrôlé, journal masqué.
    assert.throws(() => saveBankConfig(db, W, { label: "pirate" }), { code: "INTERDIT" });
    assert.throws(() => bank(db, { iban: "FR7630006000011234567890188" }), { code: "IBAN_INVALIDE" });
    assert.ok(ibanValid("FR76 3000 6000 0112 3456 7890 189"));
    const log = db.prepare("SELECT detail_json FROM audit WHERE action LIKE 'banque.%'").all().map((r) => r.detail_json).join(" ");
    assert.ok(!log.includes("FR7630006000011234567890189"), "jamais l'IBAN complet dans le journal");
  } finally { t.done(); }
});

test("§054 / §068 — espèces : taux de référence figé, équivalent EUR, montants jamais additionnés entre devises", async () => {
  const t = fresh();
  const { db } = t;
  try {
    const { item, client } = setupSales(db);
    await setRates(db); bank(db);
    sellDirectCash(db, ADMIN, { reserveFn: () => reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 1 }] }), payment: { currency: "JPY", refRate: "174", refRateDate: "2026-12-14", receivedMinor: 43500, receivedAt: "2026-12-14", country: "JP", city: "Tokyo" } });
    sellDirectCash(db, ADMIN, { reserveFn: () => reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 1 }] }), payment: { currency: "EUR", refRate: "1", refRateDate: "2026-12-14", receivedMinor: 25000, receivedAt: "2026-12-14" } });
    const d = dashboard(db, ADMIN);
    const jpy = d.amounts.received.find((r) => r.currency === "JPY");
    const eur = d.amounts.received.find((r) => r.currency === "EUR");
    assert.equal(jpy.net, 43500);
    assert.equal(eur.net, 25000);
    assert.equal(d.amounts.eurEquivalent.minor, 25000 + 25000, "43 500 JPY / 174 = 250,00 € au taux figé");
    // Un taux futur ne réévalue pas l'historique.
    db.prepare("UPDATE fx_rates SET rate = '150' WHERE quote = 'JPY'").run();
    assert.equal(dashboard(db, ADMIN).amounts.eurEquivalent.minor, 50000);
  } finally { t.done(); }
});

test("§066 — régression (recette 14/12) : montant saisi converti avec les décimales de la devise RÉELLEMENT reçue", async () => {
  const t = fresh();
  const { db } = t;
  try {
    const { item, client } = setupSales(db);
    await setRates(db); bank(db);
    const o = reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 5 }] });
    const ins = generateInstructions(db, ADMIN, o, "JPY");
    assert.equal(ins.payAmountMinor, 217660); // 1 250 € × 174.128209 = 217 660,26 → 217 660 JPY
    // Saisie « 217660 » sans devise : l'instruction dit JPY (0 décimale), pas EUR (2 décimales).
    const ok = recordPayment(db, ADMIN, { method: "virement", orderId: o, received: "217660", receivedAt: "2026-12-14" });
    assert.equal(ok.netMinor, 217660n);
    assert.equal(ok.gapMinor, 0n);
    const short = recordPayment(db, ADMIN, { method: "virement", orderId: o, received: "200000", fees: "1500", receivedAt: "2026-12-14" });
    assert.equal(short.gapMinor, -19160n);
    assert.equal(short.complete, false);
    // Une précision impossible pour la devise reçue est refusée (pas d'arrondi silencieux).
    assert.throws(() => recordPayment(db, ADMIN, { method: "virement", orderId: o, received: "217660.5", receivedAt: "2026-12-14" }), { code: "PRECISION_EXCESSIVE" });
    // Devise reçue différente : jamais d'écart calculé ni de confirmation automatique.
    const eur = recordPayment(db, ADMIN, { method: "virement", orderId: o, received: "1250.00", receivedCurrency: "EUR", receivedAt: "2026-12-14" });
    assert.equal(eur.gapMinor, null);
    assert.throws(() => confirmPayment(db, ADMIN, eur.id), { code: "PAIEMENT_INCOMPLET" });
  } finally { t.done(); }
});

test("§045 — journal des mouvements : type, quantité, auteur, état précédent et résultant", () => {
  const t = fresh();
  const { db } = t;
  try {
    const { item, client } = setupSales(db);
    reserve(db, ADMIN, { clientId: client, lines: [{ stockItemId: item, qty: 3 }] });
    recordLoss(db, ADMIN, item, 2, "Casse (test)");
    correctStock(db, ADMIN, item, -1, "Inventaire (test)");
    // V9-03 : un article sans composition Gestion ne peut plus être augmenté.
    assert.throws(() => correctStock(db, ADMIN, item, 1, "Inventaire (test)"), { code: "SANS_COMPOSITION" });
    assert.throws(() => recordLoss(db, ADMIN, item, 1, ""), { code: "MOTIF_OBLIGATOIRE" });
    const m = movements(db, item);
    assert.deepEqual(m.map((x) => x.type), ["correction", "perte", "reservation", "conditionnement"]);
    assert.equal(m[1].before.available, 117);
    assert.equal(m[1].after.available, 115);
    assert.equal(m[1].actor, "admin-test");
    assert.equal(listStock(db)[0].available, 114);
  } finally { t.done(); }
});

test("Déploiement V9 — verrou serveur : opérations commerciales fermées par défaut, ouverture explicite et journalisée", async () => {
  const dir = mkdtempSync(join(tmpdir(), "maya-commerce-lock-"));
  const path = join(dir, "commerce.sqlite");
  const previous = process.env.COMMERCE_DB_PATH;
  process.env.COMMERCE_DB_PATH = path;
  try {
    const { action, view, LOCKED_ACTIONS } = await import("../../src/lib/commerce/service.mjs");
    assert.equal(view("etat", ADMIN).operationsOpen, false, "fermé par défaut");
    await assert.rejects(action("order.reserve", ADMIN, { clientId: "x", lines: [] }), (e) => e.code === "OPERATIONS_FERMEES" && e.status === 423);
    for (const a of ["order.reserve", "payment.confirm", "shipment.create"]) assert.ok(LOCKED_ACTIONS.has(a), a);
    // V9-03 : saisie manuelle des quantités désactivée (aucune double saisie).
    await assert.rejects(action("stock.create", ADMIN, { varietyKey: "x", varietyLabel: "X (fictif)", total: "5" }), (e) => e.code === "SAISIE_MANUELLE_DESACTIVEE");
    // Les fonctions non liées au stock restent disponibles.
    const { id } = await action("client.create", ADMIN, { category: "direct", lastName: "Verrou", email: "verrou@example.test", country: "FR" });
    assert.ok(id);
    await assert.rejects(action("settings.set", ADMIN, { key: "commerce.operationsOuvertes", value: "oui" }), (e) => e.code === "PARAMETRE_INVALIDE");
    // V9-03 : le mot de passe (vérifié par la route) ne suffit pas, les conditions techniques manquent.
    await assert.rejects(action("settings.set", ADMIN, { key: "commerce.operationsOuvertes", value: true }), (e) => e.code === "CONDITIONS_NON_REMPLIES" && e.checks.some((c) => c.key === "comptes" && !c.ok));
    assert.equal(view("etat", ADMIN).operationsOpen, false, "toujours fermé");
    assert.equal(view("ouverture", ADMIN).ready, false);
    // La fermeture reste toujours possible et journalisée.
    await action("settings.set", ADMIN, { key: "commerce.operationsOuvertes", value: false });
    const journal = view("journal", ADMIN);
    assert.ok(journal.some((a) => a.action === "parametre.modifier" && a.entity_id === "commerce.operationsOuvertes"), "fermeture journalisée");
    await assert.rejects(action("stock.create", { role: "collaborateur", id: "c1" }, {}), "jamais pour un non-Admin");
  } finally {
    closeCommerceDb(path);
    if (previous === undefined) delete process.env.COMMERCE_DB_PATH; else process.env.COMMERCE_DB_PATH = previous;
    rmSync(dir, { recursive: true, force: true });
  }
});
