// V9 §035-§038, §078 — espaces individuels : ce qu'un collaborateur, un partenaire ou un client peut
// consulter et demander. Chaque lecture est limitée au portefeuille de `who` (session serveur) ;
// chaque écriture passe par les services communs, qui revérifient les droits.
//
// Jamais exposés : lieu exact des ruchers, production interne, pertes, quarantaine, coordonnées
// bancaires hors instructions de la commande, clients ou commandes d'un autre portefeuille.

import { CommerceError, varietyLabelOf } from "../commerce/db.mjs";
import { isActorRole, clientScope, assertOrderAccess } from "../commerce/permissions.mjs";
import { createClient, addWaitlist, addPrereservation, reserve } from "../commerce/orders.mjs";
import { generateInstructions, instructionView, declareTransfer, acceptedCurrencies } from "../commerce/payments.mjs";
import { toMinor } from "../commerce/money.mjs";
import { operationsOpen } from "../commerce/service.mjs";

const ORDERS_LIMIT = 300;
const qty = (v) => (/^\d{1,6}$/.test(String(v ?? "").trim()) ? Number(v) : NaN);
const text = (v, max) => String(v ?? "").slice(0, max);

/** Récoltes publiées dans la Gestion : informations autorisées seulement. */
function harvests(db) {
  return db.prepare("SELECT variety_id, variety_name, scientific_name, year, harvest_number, unit_weight_g FROM gestion_lots WHERE status = 'actif' ORDER BY year DESC, harvest_number DESC, variety_name").all()
    .map((l) => ({ varietyKey: l.variety_id, variety: l.variety_name, scientificName: l.scientific_name, year: l.year, harvest: l.harvest_number, unitWeightG: l.unit_weight_g }));
}

/** Disponibilités commerciales : jamais les compteurs internes (réservés, vendus, pertes…). */
function availability(db) {
  const comp = db.prepare("SELECT c.stock_item_id, c.jars_per_unit, g.variety_name, g.year FROM stock_compositions c JOIN gestion_lots g ON g.line_id = c.line_id").all();
  return db.prepare("SELECT * FROM stock_items WHERE status = 'actif' AND source = 'gestion' ORDER BY variety_label, vintage").all().map((s) => ({
    id: s.id, label: s.variety_label, collection: s.collection, vintage: s.vintage, unit: s.unit,
    available: s.total - s.reserved - s.sold, priceMinor: s.unit_price_minor, currency: s.price_currency,
    composition: comp.filter((c) => c.stock_item_id === s.id).map((c) => ({ jars: c.jars_per_unit, variety: c.variety_name, year: c.year })),
  }));
}

function clients(db, who) {
  const s = clientScope(who);
  return db.prepare(`SELECT c.id, c.last_name, c.first_name, c.email, c.phone, c.country, c.city, c.shipping_address, c.lang, c.created_at FROM clients c WHERE ${s.where} ORDER BY c.last_name, c.first_name LIMIT 1000`).all(...s.params)
    .map((c) => ({ id: c.id, lastName: c.last_name, firstName: c.first_name, email: c.email, phone: c.phone, country: c.country, city: c.city, address: c.shipping_address, lang: c.lang, createdAt: c.created_at }));
}

function orders(db, who) {
  const s = clientScope(who);
  const list = db.prepare(`SELECT o.id, o.ref, o.status, o.total_ref_minor, o.created_at, o.paid_at, c.last_name, c.first_name FROM orders o JOIN clients c ON c.id = o.client_id WHERE ${s.where} ORDER BY o.created_at DESC LIMIT ${ORDERS_LIMIT}`).all(...s.params);
  const lines = db.prepare("SELECT l.qty, l.unit_price_minor, l.shipped_qty, l.delivered_qty, l.returned_qty, i.variety_label, i.vintage FROM order_lines l JOIN stock_items i ON i.id = l.stock_item_id WHERE l.order_id = ?");
  const ins = db.prepare("SELECT * FROM payment_instructions WHERE order_id = ? ORDER BY generated_at DESC LIMIT 1");
  const dec = db.prepare("SELECT COUNT(*) n FROM payment_declarations WHERE order_id = ?");
  const ship = db.prepare("SELECT DISTINCT s.status, s.carrier, s.tracking_ref, s.shipped_at, s.delivered_at FROM shipments s JOIN shipment_lines sl ON sl.shipment_id = s.id JOIN order_lines l ON l.id = sl.order_line_id WHERE l.order_id = ?");
  return list.map((o) => {
    const i = ins.get(o.id);
    return {
      id: o.id, ref: o.ref, status: o.status, totalMinor: o.total_ref_minor, currency: "EUR", createdAt: o.created_at, paidAt: o.paid_at,
      client: `${o.last_name} ${o.first_name}`.trim(),
      lines: lines.all(o.id).map((l) => ({ label: l.variety_label, vintage: l.vintage, qty: l.qty, priceMinor: l.unit_price_minor, shipped: l.shipped_qty, delivered: l.delivered_qty, returned: l.returned_qty })),
      instructions: i ? instructionView(i) : null,
      declared: dec.get(o.id).n > 0,
      shipments: ship.all(o.id).map((x) => ({ status: x.status, carrier: x.carrier, tracking: x.tracking_ref, shippedAt: x.shipped_at, deliveredAt: x.delivered_at })),
    };
  });
}

function requests(db, who) {
  const s = clientScope(who);
  const name = (r) => `${r.last_name} ${r.first_name}`.trim();
  const label = (key) => varietyLabelOf(db, key);
  return [
    ...db.prepare(`SELECT w.*, c.last_name, c.first_name FROM waitlist w JOIN clients c ON c.id = w.client_id WHERE ${s.where}`).all(...s.params).map((r) => ({ kind: "demande", client: name(r), variety: label(r.variety_key), qty: r.qty, period: r.period, status: r.status, createdAt: r.created_at })),
    ...db.prepare(`SELECT p.*, c.last_name, c.first_name FROM prereservations p JOIN clients c ON c.id = p.client_id WHERE ${s.where}`).all(...s.params).map((r) => ({ kind: "prereservation", client: name(r), variety: label(r.variety_key), qty: r.qty, period: r.period, status: r.status, createdAt: r.created_at })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * V9.2 (demande de Dimitri, 16/12) : le client d'un collaborateur ou d'un partenaire ne consulte que
 * les fiches produits et leurs analyses (vue client publiée). Il n'a ni stocks, ni récoltes, ni opérations.
 */
export const isLimitedClient = (who, holder) => who.role === "client" && ["collaborateur", "partenaire"].includes(holder?.category);

/** Tout l'espace de `who`, en une lecture. */
export function portalView(db, session) {
  const { who, holder, email } = session;
  if (isLimitedClient(who, holder)) {
    return { role: who.role, limited: true, name: `${holder.first_name || ""} ${holder.last_name}`.trim(), email, vip: false, operationsOpen: false, currencies: [], decimals: {}, harvests: [], availability: [], orders: [], requests: [], clients: null };
  }
  return {
    role: who.role, name: `${holder.first_name || ""} ${holder.last_name}`.trim(), email, vip: holder.category === "vip",
    operationsOpen: operationsOpen(db), currencies: acceptedCurrencies(db),
    decimals: Object.fromEntries(db.prepare("SELECT code, decimals FROM currencies").all().map((c) => [c.code, c.decimals])),
    harvests: harvests(db), availability: availability(db), orders: orders(db, who), requests: requests(db, who),
    clients: isActorRole(who) ? clients(db, who) : null,
  };
}

/** Actions permises. Un client agit toujours pour lui-même : l'identifiant reçu est ignoré. */
export function portalAction(db, who, name, p = {}) {
  if (who.role === "client") {
    const c = db.prepare("SELECT category FROM clients WHERE id = ?").get(String(who.id));
    if (isLimitedClient(who, c)) throw new CommerceError("INTERDIT", "Accès refusé.", 403);
  }
  const clientId = who.role === "client" ? who.id : text(p.clientId, 80);
  const locked = () => { if (!operationsOpen(db)) throw new CommerceError("OPERATIONS_FERMEES", "Les réservations et paiements ne sont pas encore ouverts.", 423); };
  switch (name) {
    case "client.creer":
      if (!isActorRole(who)) throw new CommerceError("INTERDIT", "Accès refusé.", 403);
      return { id: createClient(db, who, { lastName: p.lastName, firstName: p.firstName, email: p.email, phone: p.phone, country: p.country, city: p.city, shippingAddress: p.address, lang: p.lang }) };
    case "demande": return { id: addWaitlist(db, who, { clientId, varietyKey: p.varietyKey, qty: qty(p.qty), period: p.period, notes: p.notes }) };
    case "prereservation": return { id: addPrereservation(db, who, { clientId, varietyKey: p.varietyKey, qty: qty(p.qty), period: p.period, notes: p.notes }) };
    case "reserver": locked(); return { id: reserve(db, who, { clientId, lines: [{ stockItemId: text(p.stockItemId, 80), qty: qty(p.qty) }], notes: p.notes }) };
    case "instructions": locked(); return generateInstructions(db, who, text(p.orderId, 80), text(p.currency, 3).toUpperCase());
    case "virement": {
      locked();
      assertOrderAccess(db, who, text(p.orderId, 80));
      const currency = p.currency ? text(p.currency, 3).toUpperCase() : undefined;
      return { id: declareTransfer(db, who, text(p.orderId, 80), { amountMinor: p.amount && currency ? Number(toMinor(p.amount, currency)) : null, currency, note: p.note }) };
    }
    default: throw new CommerceError("ACTION_INCONNUE", "Action inconnue.", 404);
  }
}
