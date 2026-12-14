// V9 §035-§041, §048-§051 — acteurs, clients, demandes futures, pré-réservations, réservations,
// expéditions, livraisons, retours et annulations.
//
// Statuts commerciaux exacts (§034) :
//   RÉSERVÉS (NON PAYÉS)   = commandes `reservee`
//   COMMANDÉS (PAYÉS)      = commandes `payee`
//   À EXPÉDIER (PAYÉS)     ⊂ payés, non encore expédiés
//   EXPÉDIÉS               ⊂ payés ; EN COURS DE LIVRAISON et LIVRÉS ⊂ expédiés
// Une pré-réservation ou une demande future n'a AUCUN effet sur le stock (§039-§040).

import { randomUUID } from "node:crypto";
import { tx, nowIso, audit, nextCounter, varietyKeyOf, CommerceError } from "./db.mjs";
import { move, getItem } from "./stock.mjs";
import { assertAdmin, assertWho, assertClientAccess, assertOrderAccess, isActorRole } from "./permissions.mjs";
import { isCountryCode } from "./currencies.mjs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LANGS = ["fr", "en", "ar", "zh", "ja", "ko"];
const clean = (v, max = 300) => String(v ?? "").trim().slice(0, max);

function normCountry(v) {
  const c = clean(v, 2).toUpperCase();
  if (c && !isCountryCode(c)) throw new CommerceError("PAYS_INVALIDE", "Code pays ISO 3166-1 attendu (ex. JP).");
  return c || null;
}

function normEmail(v) {
  const e = clean(v, 200).toLowerCase();
  if (e && !EMAIL_RE.test(e)) throw new CommerceError("EMAIL_INVALIDE", "Adresse e-mail invalide.");
  return e || null;
}

function isUniqueError(e) {
  return /UNIQUE constraint failed/i.test(String(e?.message));
}

// ── Acteurs (collaborateurs et partenaires) ─────────────────────────────────────────────

export function createActor(db, who, input) {
  assertAdmin(who);
  const kind = input.kind;
  if (!["collaborateur", "partenaire"].includes(kind)) throw new CommerceError("CATEGORIE_INVALIDE", "Catégorie : collaborateur ou partenaire.");
  if (!clean(input.lastName)) throw new CommerceError("CHAMP_OBLIGATOIRE", "Nom obligatoire.");
  const id = randomUUID();
  try {
    tx(db, () => {
      db.prepare(`INSERT INTO actors (id, kind, last_name, first_name, email, phone, country, city, shipping_address, lang, created_at, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(id, kind, clean(input.lastName), clean(input.firstName), normEmail(input.email), clean(input.phone, 40) || null, normCountry(input.country), clean(input.city) || null, clean(input.shippingAddress, 600) || null, LANGS.includes(input.lang) ? input.lang : "fr", nowIso(), who.id);
      audit(db, who.id, "acteur.creer", "actor", id, { kind });
    });
  } catch (e) {
    if (isUniqueError(e)) throw new CommerceError("ACTEUR_EN_DOUBLE", "Un acteur utilise déjà cette adresse e-mail.", 409);
    throw e;
  }
  return id;
}

// ── Clients ─────────────────────────────────────────────────────────────────────────────

/** Doublons probables (même e-mail, ou mêmes nom, prénom et pays) : contrôle avant création (§037). */
export function findDuplicates(db, { email, lastName, firstName, country }) {
  const e = normEmail(email);
  return db.prepare(`SELECT id, last_name, first_name, email, country FROM clients
    WHERE (? IS NOT NULL AND lower(email) = ?) OR (lower(last_name) = lower(?) AND lower(first_name) = lower(?) AND IFNULL(country,'') = IFNULL(?, ''))`)
    .all(e, e, clean(lastName), clean(firstName), normCountry(country));
}

export function createClient(db, who, input, { acceptDuplicate = false } = {}) {
  assertWho(who);
  let category = input.category;
  let owner = input.ownerActorId || null;
  if (isActorRole(who)) {
    // Un collaborateur ou un partenaire n'enregistre QUE dans son propre portefeuille.
    category = who.role;
    owner = who.id;
  } else if (who.role === "admin") {
    if (!["direct", "vip", "collaborateur", "partenaire"].includes(category)) throw new CommerceError("CATEGORIE_INVALIDE", "Catégorie de client invalide.");
    if (category === "direct" || category === "vip") owner = null;
    else {
      const a = db.prepare("SELECT kind FROM actors WHERE id = ?").get(String(owner || ""));
      if (!a || a.kind !== category) throw new CommerceError("ACTEUR_INVALIDE", `Le client doit être rattaché à un ${category} existant.`);
    }
  } else throw new CommerceError("INTERDIT", "Accès refusé.", 403);
  if (!clean(input.lastName)) throw new CommerceError("CHAMP_OBLIGATOIRE", "Nom obligatoire.");
  const dup = findDuplicates(db, input);
  if (dup.length && !acceptDuplicate) {
    // Un non-admin ne voit pas les fiches d'autrui : seulement le fait qu'un doublon existe.
    throw Object.assign(new CommerceError("DOUBLON_POSSIBLE", "Un client semblable existe déjà : vérifiez avant de créer.", 409), { duplicates: who.role === "admin" ? dup : dup.length });
  }
  const id = randomUUID();
  try {
    tx(db, () => {
      db.prepare(`INSERT INTO clients (id, category, owner_actor_id, last_name, first_name, email, phone, country, city, shipping_address, lang, notes, created_at, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(id, category, owner, clean(input.lastName), clean(input.firstName), normEmail(input.email), clean(input.phone, 40) || null, normCountry(input.country), clean(input.city) || null, clean(input.shippingAddress, 600) || null, LANGS.includes(input.lang) ? input.lang : "fr", clean(input.notes, 2000), nowIso(), who.id);
      audit(db, who.id, "client.creer", "client", id, { category });
    });
  } catch (e) {
    if (isUniqueError(e)) throw new CommerceError("CLIENT_EN_DOUBLE", "Cette adresse e-mail est déjà enregistrée.", 409);
    throw e;
  }
  return id;
}

// ── Demandes futures (clients en attente) et pré-réservations ──────────────────────────

export function addWaitlist(db, who, input) {
  const c = assertClientAccess(db, who, input.clientId);
  const qty = Number(input.qty);
  if (!Number.isInteger(qty) || qty <= 0) throw new CommerceError("QUANTITE_INVALIDE", "Quantité invalide.");
  const id = randomUUID();
  tx(db, () => {
    db.prepare(`INSERT INTO waitlist (id, client_id, country, variety_key, collection, qty, period, via_actor_id, notes, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, c.id, normCountry(input.country) || c.country, varietyKeyOf(db, clean(input.varietyKey)), clean(input.collection), qty, clean(input.period, 60), c.owner_actor_id, clean(input.notes, 2000), nowIso(), who.id);
    audit(db, who.id, "attente.creer", "waitlist", id, { qty });
  });
  return id;
}

export function addPrereservation(db, who, input) {
  const c = assertClientAccess(db, who, input.clientId);
  const qty = Number(input.qty);
  if (!Number.isInteger(qty) || qty <= 0) throw new CommerceError("QUANTITE_INVALIDE", "Quantité invalide.");
  if (!clean(input.varietyKey)) throw new CommerceError("CHAMP_OBLIGATOIRE", "Variété obligatoire.");
  const id = randomUUID();
  tx(db, () => {
    db.prepare(`INSERT INTO prereservations (id, client_id, variety_key, collection, vintage, qty, period, via_actor_id, notes, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, c.id, varietyKeyOf(db, clean(input.varietyKey)), clean(input.collection), clean(input.vintage, 20), qty, clean(input.period, 60), c.owner_actor_id, clean(input.notes, 2000), nowIso(), who.id);
    audit(db, who.id, "prereservation.creer", "prereservation", id, { qty });
  });
  return id;
}

/** Admin transforme une pré-réservation en réservation réelle quand la production existe (§040). */
export function convertPrereservation(db, who, prereservationId, stockItemId, qty) {
  assertAdmin(who);
  return tx(db, () => {
    const p = db.prepare("SELECT * FROM prereservations WHERE id = ?").get(String(prereservationId));
    if (!p) throw new CommerceError("INCONNU", "Pré-réservation inconnue.", 404);
    if (p.status !== "ouverte") throw new CommerceError("DEJA_TRAITEE", "Pré-réservation déjà convertie ou annulée.", 409);
    const n = Number(qty ?? p.qty);
    if (!Number.isInteger(n) || n <= 0 || n > p.qty) throw new CommerceError("QUANTITE_INVALIDE", "Quantité à convertir invalide.");
    const item = getItem(db, stockItemId);
    if (varietyKeyOf(db, item.variety_key) !== varietyKeyOf(db, p.variety_key)) throw new CommerceError("VARIETE_DIFFERENTE", "L'article de stock ne correspond pas à la variété demandée.");
    const orderId = reserve(db, who, { clientId: p.client_id, lines: [{ stockItemId, qty: n }], notes: `Issue de la pré-réservation ${p.id}` });
    db.prepare("UPDATE prereservations SET status = 'convertie', converted_order_id = ? WHERE id = ?").run(orderId, p.id);
    audit(db, who.id, "prereservation.convertir", "prereservation", p.id, { orderId, qty: n });
    return orderId;
  });
}

// ── Réservations et commandes ───────────────────────────────────────────────────────────

/** Réservation sur stock réel : décrémente le disponible, une seule fois, atomiquement (§044). */
export function reserve(db, who, { clientId, lines, destinationCountry, notes }) {
  const c = assertClientAccess(db, who, clientId);
  if (!Array.isArray(lines) || !lines.length || lines.length > 50) throw new CommerceError("LIGNES_INVALIDES", "Au moins une ligne est requise.");
  return tx(db, () => {
    const id = randomUUID();
    const ref = `CMD-${new Date().getUTCFullYear()}-${String(nextCounter(db, `orders-${new Date().getUTCFullYear()}`)).padStart(6, "0")}`;
    db.prepare(`INSERT INTO orders (id, ref, client_id, via_actor_id, status, destination_country, notes, created_at, created_by) VALUES (?, ?, ?, ?, 'reservee', ?, ?, ?, ?)`)
      .run(id, ref, c.id, c.owner_actor_id, normCountry(destinationCountry) || c.country, clean(notes, 2000), nowIso(), who.id);
    let total = 0n;
    let priced = true;
    for (const l of lines) {
      const qty = Number(l.qty);
      if (!Number.isInteger(qty) || qty <= 0) throw new CommerceError("QUANTITE_INVALIDE", "Quantité invalide.");
      const item = getItem(db, l.stockItemId);
      if (item.status !== "actif") throw new CommerceError("ARTICLE_INACTIF", "Article non commercialisé.");
      // Le prix vient TOUJOURS de la base, jamais du navigateur (§060).
      const price = item.unit_price_minor;
      if (price == null) priced = false; else total += BigInt(price) * BigInt(qty);
      db.prepare("INSERT INTO order_lines (id, order_id, stock_item_id, qty, unit_price_minor) VALUES (?, ?, ?, ?, ?)").run(randomUUID(), id, item.id, qty, price);
      move(db, who, item.id, "reservation", qty, { reserved: qty }, { reference: ref });
    }
    db.prepare("UPDATE orders SET total_ref_minor = ? WHERE id = ?").run(priced ? Number(total) : null, id);
    audit(db, who.id, "commande.reserver", "order", id, { ref, lines: lines.length });
    return id;
  });
}

/** Annulation validée d'une réservation NON payée : libère le stock (idempotente). */
export function cancelReservation(db, who, orderId, reason) {
  assertAdmin(who);
  if (!clean(reason)) throw new CommerceError("MOTIF_OBLIGATOIRE", "Motif obligatoire.");
  return tx(db, () => {
    const o = assertOrderAccess(db, who, orderId);
    if (o.status === "annulee") return { already: true };
    if (o.status !== "reservee") throw new CommerceError("DEJA_PAYEE", "Commande payée : utiliser le formulaire de retour ou d'annulation.", 409);
    const done = db.prepare("UPDATE orders SET status = 'annulee', cancelled_at = ? WHERE id = ? AND status = 'reservee'").run(nowIso(), o.id);
    if (done.changes !== 1) return { already: true };
    for (const l of db.prepare("SELECT * FROM order_lines WHERE order_id = ?").all(o.id)) {
      move(db, who, l.stock_item_id, "liberation", l.qty, { reserved: -l.qty }, { reference: o.ref, reason });
    }
    audit(db, who.id, "commande.annuler", "order", o.id, { reason: clean(reason) });
    return { already: false };
  });
}

export function orderDetail(db, who, orderId) {
  const o = assertOrderAccess(db, who, orderId);
  const lines = db.prepare(`SELECT l.*, s.variety_label, s.vintage, s.lot_ref FROM order_lines l JOIN stock_items s ON s.id = l.stock_item_id WHERE l.order_id = ?`).all(o.id);
  return { ...o, lines };
}

// ── Expéditions et livraisons (Admin uniquement, §048-§049) ─────────────────────────────

export function createShipment(db, who, input) {
  assertAdmin(who);
  const mode = input.mode;
  if (!["direct", "groupe"].includes(mode)) throw new CommerceError("MODE_INVALIDE", "Mode : direct ou groupé.");
  if (!Array.isArray(input.lines) || !input.lines.length) throw new CommerceError("LIGNES_INVALIDES", "Aucune ligne à expédier.");
  return tx(db, () => {
    let recipientClient = null;
    let recipientActor = null;
    if (mode === "direct") recipientClient = assertClientAccess(db, who, input.recipientClientId);
    else {
      recipientActor = db.prepare("SELECT * FROM actors WHERE id = ?").get(String(input.recipientActorId || ""));
      if (!recipientActor) throw new CommerceError("ACTEUR_INVALIDE", "Collaborateur ou partenaire inconnu.");
    }
    const id = randomUUID();
    db.prepare(`INSERT INTO shipments (id, mode, recipient_client_id, recipient_actor_id, country, address, carrier, tracking_ref, prepared_at, notes, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, mode, recipientClient?.id || null, recipientActor?.id || null, normCountry(input.country) || recipientClient?.country || recipientActor?.country || null,
        clean(input.address, 600) || recipientClient?.shipping_address || recipientActor?.shipping_address || null, clean(input.carrier, 120), clean(input.trackingRef, 120), nowIso(), clean(input.notes, 2000), nowIso(), who.id);
    for (const sl of input.lines) {
      const qty = Number(sl.qty);
      const line = db.prepare(`SELECT l.*, o.status, o.client_id, o.ref, c.owner_actor_id FROM order_lines l JOIN orders o ON o.id = l.order_id JOIN clients c ON c.id = o.client_id WHERE l.id = ?`).get(String(sl.orderLineId || ""));
      if (!line) throw new CommerceError("LIGNE_INCONNUE", "Ligne de commande inconnue.", 404);
      if (line.status !== "payee") throw new CommerceError("NON_PAYEE", `La commande ${line.ref} n'est pas payée : expédition impossible.`, 409);
      if (mode === "direct" && line.client_id !== recipientClient.id) throw new CommerceError("DESTINATAIRE_INCOHERENT", "Cette ligne appartient à un autre client.", 409);
      if (mode === "groupe" && line.owner_actor_id !== recipientActor.id) throw new CommerceError("DESTINATAIRE_INCOHERENT", "Ce client n'appartient pas au portefeuille du destinataire du colis.", 409);
      const pending = db.prepare("SELECT IFNULL(SUM(sl.qty),0) q FROM shipment_lines sl JOIN shipments s ON s.id = sl.shipment_id WHERE sl.order_line_id = ? AND s.status = 'preparation'").get(line.id).q;
      const cancelled = db.prepare("SELECT IFNULL(SUM(qty),0) q FROM returns WHERE order_line_id = ? AND kind = 'annulation'").get(line.id).q;
      if (!Number.isInteger(qty) || qty <= 0 || qty > line.qty - cancelled - line.shipped_qty - pending) throw new CommerceError("QUANTITE_INVALIDE", `Quantité à expédier invalide pour ${line.ref}.`);
      db.prepare("INSERT INTO shipment_lines (id, shipment_id, order_line_id, qty) VALUES (?, ?, ?, ?)").run(randomUUID(), id, line.id, qty);
    }
    audit(db, who.id, "expedition.preparer", "shipment", id, { mode });
    return id;
  });
}

const NEXT_STATUS = { expedie: ["preparation"], en_cours: ["expedie"], livre: ["expedie", "en_cours"] };

/** Avancement d'une expédition. EXPÉDIÉ n'est jamais LIVRÉ (§049) : deux étapes distinctes. */
export function advanceShipment(db, who, shipmentId, status, { carrier, trackingRef } = {}) {
  assertAdmin(who);
  if (!NEXT_STATUS[status]) throw new CommerceError("STATUT_INVALIDE", "Statut invalide.");
  return tx(db, () => {
    const s = db.prepare("SELECT * FROM shipments WHERE id = ?").get(String(shipmentId));
    if (!s) throw new CommerceError("INCONNU", "Expédition inconnue.", 404);
    if (s.status === status) return { already: true };
    if (!NEXT_STATUS[status].includes(s.status)) throw new CommerceError("TRANSITION_INVALIDE", `Passage de « ${s.status} » à « ${status} » impossible.`, 409);
    const lines = db.prepare(`SELECT sl.qty, l.id lid, l.stock_item_id, o.ref FROM shipment_lines sl JOIN order_lines l ON l.id = sl.order_line_id JOIN orders o ON o.id = l.order_id WHERE sl.shipment_id = ?`).all(s.id);
    const at = nowIso();
    if (status === "expedie") {
      for (const l of lines) {
        db.prepare("UPDATE order_lines SET shipped_qty = shipped_qty + ? WHERE id = ?").run(l.qty, l.lid);
        move(db, who, l.stock_item_id, "expedition", l.qty, { shipped: l.qty }, { reference: l.ref });
      }
      db.prepare("UPDATE shipments SET status = 'expedie', shipped_at = ?, carrier = COALESCE(NULLIF(?, ''), carrier), tracking_ref = COALESCE(NULLIF(?, ''), tracking_ref) WHERE id = ?").run(at, clean(carrier, 120), clean(trackingRef, 120), s.id);
    } else if (status === "en_cours") {
      db.prepare("UPDATE shipments SET status = 'en_cours' WHERE id = ?").run(s.id);
    } else {
      for (const l of lines) {
        db.prepare("UPDATE order_lines SET delivered_qty = delivered_qty + ? WHERE id = ?").run(l.qty, l.lid);
        move(db, who, l.stock_item_id, "livraison", l.qty, { delivered: l.qty }, { reference: l.ref });
      }
      db.prepare("UPDATE shipments SET status = 'livre', delivered_at = ? WHERE id = ?").run(at, s.id);
    }
    audit(db, who.id, `expedition.${status}`, "shipment", s.id, {});
    return { already: false };
  });
}

// ── Retours et annulations après paiement (formulaire simple, §051) ────────────────────

/**
 * Enregistre un retour (pièce expédiée revenue) ou une annulation (pièce payée non expédiée).
 * La pièce sort des ventes et passe en QUARANTAINE : jamais réintégrée automatiquement dans le
 * stock commercialisable. Admin décide ensuite (decideReturn).
 */
export function recordReturn(db, who, input) {
  assertAdmin(who);
  const kind = input.kind;
  if (!["retour", "annulation"].includes(kind)) throw new CommerceError("TYPE_INVALIDE", "Type : retour ou annulation.");
  if (!clean(input.reason)) throw new CommerceError("MOTIF_OBLIGATOIRE", "Motif obligatoire.");
  const qty = Number(input.qty);
  return tx(db, () => {
    const line = db.prepare("SELECT l.*, o.status, o.ref FROM order_lines l JOIN orders o ON o.id = l.order_id WHERE l.id = ?").get(String(input.orderLineId || ""));
    if (!line) throw new CommerceError("LIGNE_INCONNUE", "Ligne de commande inconnue.", 404);
    if (line.status !== "payee") throw new CommerceError("NON_PAYEE", "Commande non payée : annuler la réservation.", 409);
    const prior = db.prepare("SELECT kind, IFNULL(SUM(qty),0) q FROM returns WHERE order_line_id = ? GROUP BY kind").all(line.id);
    const priorRet = prior.find((p) => p.kind === "retour")?.q || 0;
    const priorCan = prior.find((p) => p.kind === "annulation")?.q || 0;
    // Règle simple : un RETOUR porte sur des pièces livrées ; une ANNULATION sur des pièces payées
    // jamais expédiées (ni en préparation dans un colis).
    const pending = db.prepare("SELECT IFNULL(SUM(sl.qty),0) q FROM shipment_lines sl JOIN shipments s ON s.id = sl.shipment_id WHERE sl.order_line_id = ? AND s.status = 'preparation'").get(line.id).q;
    const max = kind === "retour" ? line.delivered_qty - priorRet : line.qty - line.shipped_qty - priorCan - pending;
    if (!Number.isInteger(qty) || qty <= 0 || qty > max) throw new CommerceError("QUANTITE_INVALIDE", `Quantité invalide (au plus ${Math.max(0, max)}).`);
    const deltas = { sold: -qty, total: -qty, quarantine: qty };
    if (kind === "retour") { deltas.shipped = -qty; deltas.delivered = -qty; }
    const id = randomUUID();
    db.prepare("UPDATE order_lines SET returned_qty = returned_qty + ? WHERE id = ?").run(qty, line.id);
    db.prepare(`INSERT INTO returns (id, kind, order_line_id, qty, reason, product_state, refund_minor, refund_currency, notes, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, kind, line.id, qty, clean(input.reason, 600), clean(input.productState, 300), input.refundMinor == null ? null : Number(input.refundMinor), input.refundCurrency || null, clean(input.notes, 2000), nowIso(), who.id);
    move(db, who, line.stock_item_id, "retour", qty, deltas, { reference: line.ref, reason: input.reason });
    audit(db, who.id, `retour.${kind}`, "return", id, { qty });
    return id;
  });
}

/** Décision Admin sur une pièce en quarantaine : réintégrée au disponible, ou non (définitif). */
export function decideReturn(db, who, returnId, reintegrate, reason) {
  assertAdmin(who);
  if (!clean(reason)) throw new CommerceError("MOTIF_OBLIGATOIRE", "Motif obligatoire.");
  return tx(db, () => {
    const r = db.prepare("SELECT r.*, l.stock_item_id FROM returns r JOIN order_lines l ON l.id = r.order_line_id WHERE r.id = ?").get(String(returnId));
    if (!r) throw new CommerceError("INCONNU", "Retour inconnu.", 404);
    if (r.decision !== "en_attente") return { already: true };
    db.prepare("UPDATE returns SET decision = ?, decided_at = ?, decided_by = ? WHERE id = ? AND decision = 'en_attente'").run(reintegrate ? "reintegre" : "non_reintegre", nowIso(), who.id, r.id);
    move(db, who, r.stock_item_id, "correction", r.qty, reintegrate ? { quarantine: -r.qty, total: r.qty } : { quarantine: -r.qty, lost: r.qty }, { reason: `${reintegrate ? "Réintégration validée" : "Non réintégré"} : ${clean(reason)}` });
    return { already: false };
  });
}
