// V9 §042-§045 — moteur de stock commun (Admin, collaborateurs, partenaires, clients).
//
// Invariant d'un article (variété × millésime × récolte × lot) :
//   total commercialisable = réservés (non payés) + vendus (payés) + disponibles
//   expédiés ⊂ vendus, livrés ⊂ expédiés  (jamais additionnés comme des ensembles indépendants, §034)
//   à expédier = vendus − expédiés ; en cours de livraison = expédiés − livrés
//
// Stock physique ≠ disponibilité commerciale (§042) : une pièce vendue non expédiée est encore
// physiquement présente (physique = total − expédiés + quarantaine).
//
// Chaque modification passe par `move()` : contrôle, mise à jour, journal (état précédent et
// résultant). Les contraintes CHECK de la base interdisent tout état incohérent.

import { randomUUID } from "node:crypto";
import { tx, nowIso, audit, CommerceError } from "./db.mjs";
import { assertAdmin } from "./permissions.mjs";

const FIELDS = ["total", "reserved", "sold", "shipped", "delivered", "lost", "quarantine", "produced"];

export function snapshot(row) {
  const s = Object.fromEntries(FIELDS.map((f) => [f, row[f]]));
  return {
    ...s,
    available: row.total - row.reserved - row.sold,
    toShip: row.sold - row.shipped,
    inTransit: row.shipped - row.delivered,
    physical: row.total - row.shipped + row.quarantine,
  };
}

export function getItem(db, id) {
  const row = db.prepare("SELECT * FROM stock_items WHERE id = ?").get(id);
  if (!row) throw new CommerceError("ARTICLE_INCONNU", "Article de stock inconnu.", 404);
  return row;
}

/**
 * Mouvement atomique. `deltas` : variations des compteurs ({ reserved: +5 } …).
 * Refuse (sans rien écrire) tout résultat qui violerait les invariants.
 */
export function move(db, who, itemId, type, qty, deltas, { reference = "", reason = "" } = {}) {
  if (!Number.isInteger(qty) || qty <= 0) throw new CommerceError("QUANTITE_INVALIDE", "La quantité doit être un entier positif.");
  return tx(db, () => {
    const before = getItem(db, itemId);
    const after = { ...before };
    for (const [k, v] of Object.entries(deltas)) {
      if (!FIELDS.includes(k)) throw new Error(`Compteur inconnu : ${k}`);
      after[k] = before[k] + v;
    }
    const s = snapshot(after);
    if (s.available < 0) throw new CommerceError("STOCK_INSUFFISANT", `Disponibilité insuffisante (${snapshot(before).available} disponible(s)).`, 409);
    if (after.reserved < 0 || after.sold < 0 || after.total < 0 || after.lost < 0 || after.quarantine < 0) throw new CommerceError("ETAT_INCOHERENT", "Opération incohérente avec l'état du stock.", 409);
    if (after.shipped > after.sold || after.shipped < 0) throw new CommerceError("EXPEDITION_INCOHERENTE", "Expédition supérieure aux ventes payées.", 409);
    if (after.delivered > after.shipped || after.delivered < 0) throw new CommerceError("LIVRAISON_INCOHERENTE", "Livraison supérieure aux expéditions.", 409);
    const sets = Object.keys(deltas).map((k) => `${k} = ${k} + ?`).join(", ");
    db.prepare(`UPDATE stock_items SET ${sets} WHERE id = ?`).run(...Object.values(deltas), itemId);
    db.prepare("INSERT INTO stock_movements (at, actor, type, stock_item_id, qty, unit, reference, reason, before_json, after_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(nowIso(), who.id, type, itemId, qty, before.unit, String(reference), String(reason).slice(0, 500), JSON.stringify(snapshot(before)), JSON.stringify(s));
    return s;
  });
}

/** Création d'un article commercialisable (Admin). Production réelle lue dans la Gestion : `produced`. */
export function createStockItem(db, who, input) {
  assertAdmin(who);
  const total = Number(input.total);
  if (!Number.isInteger(total) || total < 0) throw new CommerceError("QUANTITE_INVALIDE", "Quantité commercialisable invalide.");
  if (!String(input.varietyKey || "").trim() || !String(input.varietyLabel || "").trim()) throw new CommerceError("CHAMP_OBLIGATOIRE", "Variété obligatoire.");
  const price = input.unitPriceMinor == null || input.unitPriceMinor === "" ? null : Number(input.unitPriceMinor);
  if (price != null && (!Number.isSafeInteger(price) || price < 0)) throw new CommerceError("PRIX_INVALIDE", "Prix invalide.");
  const id = randomUUID();
  return tx(db, () => {
    db.prepare(`INSERT INTO stock_items (id, variety_key, variety_label, vintage, harvest_ref, lot_ref, collection, unit, produced, total, unit_price_minor, price_currency, created_at, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'EUR', ?, ?)`)
      .run(id, String(input.varietyKey).trim(), String(input.varietyLabel).trim(), String(input.vintage || ""), String(input.harvestRef || ""), String(input.lotRef || ""), String(input.collection || ""), String(input.unit || "coffret"), Number(input.produced) || total, price, nowIso(), who.id);
    if (total > 0) move(db, who, id, "conditionnement", total, { total }, { reason: "Mise en stock commercialisable" });
    audit(db, who.id, "stock.creer", "stock_item", id, { total });
    return id;
  });
}

/** Perte constatée (casse…) : retirée du disponible, jamais du réservé ni du vendu. */
export function recordLoss(db, who, itemId, qty, reason) {
  assertAdmin(who);
  if (!String(reason || "").trim()) throw new CommerceError("MOTIF_OBLIGATOIRE", "Motif obligatoire.");
  return move(db, who, itemId, "perte", qty, { total: -qty, lost: qty }, { reason });
}

/** Correction d'inventaire (Admin, motif obligatoire), à la hausse ou à la baisse du disponible. */
export function correctStock(db, who, itemId, delta, reason) {
  assertAdmin(who);
  if (!Number.isInteger(delta) || delta === 0) throw new CommerceError("QUANTITE_INVALIDE", "Correction invalide.");
  if (!String(reason || "").trim()) throw new CommerceError("MOTIF_OBLIGATOIRE", "Motif obligatoire.");
  return move(db, who, itemId, "correction", Math.abs(delta), { total: delta }, { reason });
}

export function listStock(db) {
  return db.prepare("SELECT * FROM stock_items WHERE status = 'actif' ORDER BY variety_label, vintage, lot_ref").all()
    .map((r) => ({ id: r.id, varietyKey: r.variety_key, varietyLabel: r.variety_label, vintage: r.vintage, harvestRef: r.harvest_ref, lotRef: r.lot_ref, collection: r.collection, unit: r.unit, unitPriceMinor: r.unit_price_minor, priceCurrency: r.price_currency, ...snapshot(r) }));
}

export function movements(db, itemId, limit = 200) {
  return db.prepare("SELECT * FROM stock_movements WHERE stock_item_id = ? ORDER BY id DESC LIMIT ?").all(itemId, limit)
    .map((m) => ({ ...m, before: JSON.parse(m.before_json), after: JSON.parse(m.after_json) }));
}

/** Contrôle global des invariants (utilisé par les tests et le tableau de bord). */
export function checkInvariants(db) {
  const problems = [];
  for (const r of db.prepare("SELECT * FROM stock_items").all()) {
    const s = snapshot(r);
    if (s.available < 0 || s.toShip < 0 || s.inTransit < 0) problems.push({ id: r.id, s });
    const lines = db.prepare(`SELECT o.status, SUM(l.qty - l.returned_qty) q, SUM(l.shipped_qty) sh, SUM(l.delivered_qty) dl FROM order_lines l JOIN orders o ON o.id = l.order_id WHERE l.stock_item_id = ? GROUP BY o.status`).all(r.id);
    const by = Object.fromEntries(lines.map((l) => [l.status, l]));
    const reserved = by.reservee?.q || 0;
    const sold = by.payee?.q || 0;
    if (reserved !== r.reserved || sold !== r.sold) problems.push({ id: r.id, reserved: [reserved, r.reserved], sold: [sold, r.sold] });
  }
  return problems;
}
