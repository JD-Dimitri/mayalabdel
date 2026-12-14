// V9 §033, §041, §046-§047, §068 — indicateurs du Suivi de production, sans double comptage.
//
// Coffrets : RÉSERVÉS (non payés) et COMMANDÉS (payés) sont disjoints ; À EXPÉDIER, EXPÉDIÉS,
// EN COURS DE LIVRAISON et LIVRÉS sont des sous-ensembles des payés (jamais additionnés à eux).
// Montants : jamais additionnés entre devises différentes ; totaux EUR uniquement à partir des
// équivalents EUR figés à l'enregistrement (méthode : taux du jour de la génération des
// instructions, ou taux de référence saisi pour les espèces).

import { clientScope, assertAdmin } from "./permissions.mjs";
import { varietyKeyOf, varietyLabelOf } from "./db.mjs";

/** Quantités par statut, sur le portefeuille visible par `who`, éventuellement filtrées par pays. */
export function boxCounts(db, who, { country } = {}) {
  const s = clientScope(who);
  const where = `${s.where}${country ? " AND IFNULL(o.destination_country, c.country) = ?" : ""}`;
  const params = [...s.params, ...(country ? [country] : [])];
  const row = db.prepare(`
    SELECT
      IFNULL(SUM(CASE WHEN o.status = 'reservee' THEN l.qty ELSE 0 END), 0) AS reserved,
      IFNULL(SUM(CASE WHEN o.status = 'payee' THEN l.qty - l.returned_qty ELSE 0 END), 0) AS paid,
      IFNULL(SUM(CASE WHEN o.status = 'payee' THEN l.shipped_qty - IFNULL((SELECT SUM(r.qty) FROM returns r WHERE r.order_line_id = l.id AND r.kind = 'retour'), 0) ELSE 0 END), 0) AS shipped,
      IFNULL(SUM(CASE WHEN o.status = 'payee' THEN l.delivered_qty - IFNULL((SELECT SUM(r.qty) FROM returns r WHERE r.order_line_id = l.id AND r.kind = 'retour'), 0) ELSE 0 END), 0) AS delivered
    FROM order_lines l JOIN orders o ON o.id = l.order_id JOIN clients c ON c.id = o.client_id
    WHERE ${where}`).get(...params);
  const inTransit = row.shipped - row.delivered;
  return {
    reserved: row.reserved,        // RÉSERVÉS (NON PAYÉS)
    paid: row.paid,                // COMMANDÉS (PAYÉS)
    toShip: row.paid - row.shipped, // À EXPÉDIER (PAYÉS) ⊂ payés
    shipped: row.shipped,          // EXPÉDIÉS ⊂ payés (inclut les livrés)
    inTransit,                     // EN COURS DE LIVRAISON ⊂ expédiés
    delivered: row.delivered,      // LIVRÉS ⊂ expédiés
    requested: row.reserved + row.paid,
  };
}

export function dashboard(db, who) {
  assertAdmin(who);
  const one = (sql, ...p) => db.prepare(sql).get(...p).n;
  const stock = db.prepare("SELECT IFNULL(SUM(total - reserved - sold), 0) available FROM stock_items WHERE status = 'actif'").get();
  return {
    collaborators: one("SELECT COUNT(*) n FROM actors WHERE kind = 'collaborateur' AND status = 'actif'"),
    partners: one("SELECT COUNT(*) n FROM actors WHERE kind = 'partenaire' AND status = 'actif'"),
    clients: one("SELECT COUNT(*) n FROM clients"),
    countries: one("SELECT COUNT(DISTINCT country) n FROM clients WHERE country IS NOT NULL"),
    waiting: one("SELECT COUNT(*) n FROM waitlist WHERE status = 'ouvert'"),
    prereservations: one("SELECT IFNULL(SUM(qty), 0) n FROM prereservations WHERE status = 'ouverte'"),
    available: stock.available,
    boxes: boxCounts(db, who),
    amounts: amountsByCurrency(db, who),
  };
}

/** Montants attendus (réservations avec instructions actives) et reçus (paiements confirmés), PAR DEVISE. */
export function amountsByCurrency(db, who, { country } = {}) {
  assertAdmin(who);
  const cf = country ? " AND IFNULL(o.destination_country, c.country) = ?" : "";
  const p = country ? [country] : [];
  const expected = db.prepare(`SELECT i.pay_currency currency, SUM(i.pay_amount_minor) minor FROM payment_instructions i JOIN orders o ON o.id = i.order_id JOIN clients c ON c.id = o.client_id
    WHERE i.status = 'active' AND o.status = 'reservee'${cf} GROUP BY i.pay_currency`).all(...p);
  const received = db.prepare(`SELECT y.received_currency currency, y.method, SUM(y.net_minor) net, SUM(y.fees_minor) fees, SUM(y.gap_minor) gap, SUM(y.eur_equivalent_minor) eur, COUNT(*) n
    FROM payments y JOIN orders o ON o.id = y.order_id JOIN clients c ON c.id = o.client_id WHERE y.status = 'confirme'${cf} GROUP BY y.received_currency, y.method`).all(...p);
  const eurTotal = db.prepare(`SELECT IFNULL(SUM(y.eur_equivalent_minor), 0) eur, SUM(CASE WHEN y.eur_equivalent_minor IS NULL THEN 1 ELSE 0 END) missing
    FROM payments y JOIN orders o ON o.id = y.order_id JOIN clients c ON c.id = o.client_id WHERE y.status = 'confirme'${cf}`).get(...p);
  return { expected, received, eurEquivalent: { minor: eurTotal.eur, missing: eurTotal.missing || 0 } };
}

/** Statistiques par pays (pays de destination de la commande, à défaut pays de résidence). */
export function byCountry(db, who) {
  assertAdmin(who);
  const countries = db.prepare(`SELECT DISTINCT x FROM (SELECT country x FROM clients UNION SELECT destination_country x FROM orders UNION SELECT country x FROM actors) WHERE x IS NOT NULL ORDER BY x`).all().map((r) => r.x);
  return countries.map((country) => ({
    country,
    clients: db.prepare("SELECT COUNT(*) n FROM clients WHERE country = ?").get(country).n,
    collaborators: db.prepare("SELECT COUNT(*) n FROM actors WHERE kind = 'collaborateur' AND country = ?").get(country).n,
    partners: db.prepare("SELECT COUNT(*) n FROM actors WHERE kind = 'partenaire' AND country = ?").get(country).n,
    waiting: db.prepare("SELECT COUNT(*) n FROM waitlist WHERE status = 'ouvert' AND country = ?").get(country).n,
    prereservations: db.prepare("SELECT IFNULL(SUM(p.qty),0) n FROM prereservations p JOIN clients c ON c.id = p.client_id WHERE p.status = 'ouverte' AND c.country = ?").get(country).n,
    boxes: boxCounts(db, who, { country }),
    amounts: amountsByCurrency(db, who, { country }),
  }));
}

/**
 * Prévisions (§041) : demande non satisfaite = max(0, demande ouverte − disponible), par variété,
 * sans compensation entre variétés. Les demandes déjà converties en réservation ne sont plus
 * comptées (statut « convertie »). Une prévision n'est jamais une récolte garantie.
 */
export function forecast(db, who) {
  assertAdmin(who);
  const rows = db.prepare(`SELECT variety_key, SUM(qty) q FROM (
      SELECT variety_key, qty FROM prereservations WHERE status = 'ouverte'
      UNION ALL SELECT variety_key, qty FROM waitlist WHERE status = 'ouvert' AND variety_key <> ''
    ) GROUP BY variety_key`).all();
  // Même variété saisie par son nom (Admin) ou par son identifiant (espaces) : une seule ligne.
  const byKey = new Map();
  for (const d of rows) { const key = varietyKeyOf(db, d.variety_key); byKey.set(key, (byKey.get(key) || 0) + d.q); }
  const demand = [...byKey].map(([variety_key, q]) => ({ variety_key, q }));
  const stock = Object.fromEntries(db.prepare("SELECT variety_key, SUM(total - reserved - sold) a, SUM(reserved + sold) assigned FROM stock_items WHERE status = 'actif' GROUP BY variety_key").all().map((r) => [r.variety_key, r]));
  return demand.map((d) => {
    const s = stock[d.variety_key] || { a: 0, assigned: 0 };
    return { varietyKey: d.variety_key, varietyLabel: varietyLabelOf(db, d.variety_key), demand: d.q, available: s.a, assigned: s.assigned, unmet: Math.max(0, d.q - s.a) };
  });
}
