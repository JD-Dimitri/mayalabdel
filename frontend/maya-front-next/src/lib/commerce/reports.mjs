// V10-04 (§011-§016) — rapports d'Admin, consultés depuis GESTION. LECTURE SEULE : aucun ordre
// d'écriture dans ce fichier, aucune deuxième base. Les récoltes viennent de la Gestion (source de
// vérité des bocaux), les mouvements commerciaux du Suivi de production.
//
// Principe : chaque demande, pré-réservation et ligne de commande devient UNE ligne de rapport, et
// chaque indicateur est la somme d'une mesure de ces lignes. Un chiffre affiché est donc toujours
// égal au total du détail ouvert au clic. Les définitions sont celles de stats.mjs (boxCounts).

import { varietyKeyOf, varietyLabelOf, CommerceError } from "./db.mjs";
import { listStock, committedJars } from "./stock.mjs";
import { assertAdmin } from "./permissions.mjs";

const DETAIL_LIMIT = 500;
const fullName = (r) => `${r.last_name || ""} ${r.first_name || ""}`.trim();
const uniq = (list) => [...new Set(list.filter(Boolean))];
const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
const splitYears = (v) => String(v || "").split(",").map((x) => x.trim()).filter(Boolean);

/**
 * Indicateurs du § 012. `unit: "commandes"` compte des commandes distinctes, sinon des unités.
 * `within` : sous-ensemble d'un autre indicateur, à ne jamais lui additionner.
 */
export const INDICATORS = [
  { key: "demandes", label: "Demandes", hint: "récoltes futures, hors stock", measure: (r) => (r.type === "demande" && r.status === "ouvert" ? r.qty : 0) },
  { key: "prereservations", label: "Pré-réservations", hint: "production future, hors stock", measure: (r) => (r.type === "prereservation" && r.status === "ouverte" ? r.qty : 0) },
  { key: "reservations", label: "Réservations (non payées)", measure: (r) => (r.status === "reservee" ? r.qty : 0) },
  { key: "attente-paiement", label: "Commandes en attente de paiement", unit: "commandes", within: "reservations", hint: "réservations avec instructions envoyées ou virement signalé", measure: (r) => (r.status === "reservee" && r.paymentRequested ? r.qty : 0) },
  { key: "payees", label: "Commandes payées", unit: "commandes", measure: (r) => (r.status === "payee" ? r.qty : 0) },
  { key: "vendues", label: "Quantités vendues", hint: "payées, retours et annulations déduits", measure: (r) => (r.status === "payee" ? r.net : 0) },
  { key: "a-preparer", label: "À préparer", within: "vendues", hint: "pas encore dans un colis", measure: (r) => r.toPrepare || 0 },
  { key: "a-expedier", label: "À expédier", within: "vendues", hint: "colis en préparation compris", measure: (r) => r.toShip || 0 },
  { key: "expediees", label: "Expédiées", within: "vendues", hint: "livrées comprises", measure: (r) => r.shipped || 0 },
  { key: "livrees", label: "Livrées", within: "expediees", measure: (r) => r.delivered || 0 },
  { key: "annulations", label: "Annulations", measure: (r) => (r.status === "annulee" ? r.qty : r.cancelled || 0) },
  { key: "retours", label: "Retours", measure: (r) => r.returned || 0 },
];

/** Miels (variété + millésime) d'un article : ceux de sa composition, à défaut ceux de sa fiche. */
function honeysByItem(db) {
  const comp = db.prepare(`SELECT c.stock_item_id id, g.variety_id, g.variety_name, g.year
    FROM stock_compositions c JOIN gestion_lots g ON g.line_id = c.line_id`).all();
  const map = new Map();
  for (const s of db.prepare("SELECT id, variety_key, variety_label, vintage FROM stock_items").all()) {
    const own = comp.filter((c) => c.id === s.id).map((c) => ({ key: c.variety_id, label: c.variety_name, vintage: c.year == null ? "" : String(c.year) }));
    const years = splitYears(s.vintage);
    map.set(s.id, own.length ? own : (years.length ? years : [""]).map((y) => ({ key: varietyKeyOf(db, s.variety_key), label: s.variety_label, vintage: y })));
  }
  return map;
}

const party = (r) => ({
  client: { id: r.client_id, name: fullName(r), category: r.category },
  responsible: r.actor_id ? { id: r.actor_id, name: `${r.actor_last || ""} ${r.actor_first || ""}`.trim(), kind: r.actor_kind } : null,
});
const PARTY_SQL = "c.last_name, c.first_name, c.category, c.country client_country, a.id actor_id, a.last_name actor_last, a.first_name actor_first, a.kind actor_kind";

/** Toutes les lignes commerciales, non filtrées, les plus récentes d'abord. */
export function commercialRows(db) {
  const rows = [];
  const future = (type, table) => {
    for (const r of db.prepare(`SELECT x.*, ${PARTY_SQL} FROM ${table} x JOIN clients c ON c.id = x.client_id LEFT JOIN actors a ON a.id = x.via_actor_id`).all()) {
      const label = r.variety_key ? varietyLabelOf(db, r.variety_key) : "";
      rows.push({
        id: `${type}:${r.id}`, type, status: r.status, at: r.created_at, ref: "", orderId: null, ...party(r),
        country: (type === "demande" && r.country) || r.client_country || "", label, vintage: r.vintage || "", collection: r.collection, period: r.period, unit: "unité",
        honeys: (splitYears(r.vintage).length ? splitYears(r.vintage) : [""]).map((y) => ({ key: r.variety_key ? varietyKeyOf(db, r.variety_key) : "", label, vintage: y })),
        qty: r.qty, methods: [],
      });
    }
  };
  future("demande", "waitlist");
  future("prereservation", "prereservations");

  const honeys = honeysByItem(db);
  const group = (sql) => {
    const m = new Map();
    for (const r of db.prepare(sql).all()) m.set(r.id, [...(m.get(r.id) || []), r]);
    return m;
  };
  const back = group("SELECT order_line_id id, kind, SUM(qty) q FROM returns GROUP BY order_line_id, kind");
  const packing = group("SELECT sl.order_line_id id, SUM(sl.qty) q FROM shipment_lines sl JOIN shipments s ON s.id = sl.shipment_id WHERE s.status = 'preparation' GROUP BY sl.order_line_id");
  const pays = group("SELECT order_id id, method, status FROM payments WHERE status <> 'rejete'");
  const asked = new Set(db.prepare("SELECT order_id id FROM payment_instructions WHERE status = 'active' UNION SELECT order_id FROM payment_declarations").all().map((r) => r.id));
  const transfer = new Set(db.prepare("SELECT order_id id FROM payment_instructions UNION SELECT order_id FROM payment_declarations").all().map((r) => r.id));

  for (const r of db.prepare(`SELECT l.id line_id, l.qty, l.shipped_qty, l.delivered_qty, l.returned_qty, l.stock_item_id, o.id order_id, o.ref, o.status, o.created_at, o.paid_at, o.client_id,
      o.destination_country, s.variety_label, s.vintage, s.collection, s.unit, ${PARTY_SQL}
    FROM order_lines l JOIN orders o ON o.id = l.order_id JOIN stock_items s ON s.id = l.stock_item_id JOIN clients c ON c.id = o.client_id LEFT JOIN actors a ON a.id = o.via_actor_id`).all()) {
    const of = (kind) => (back.get(r.line_id) || []).find((b) => b.kind === kind)?.q || 0;
    const paid = r.status === "payee";
    const returned = of("retour");
    const cancelled = of("annulation");
    const toShip = paid ? r.qty - cancelled - r.shipped_qty : 0;
    const payments = pays.get(r.order_id) || [];
    rows.push({
      id: `ligne:${r.line_id}`, type: "commande", status: r.status, at: r.created_at, paidAt: r.paid_at, ref: r.ref, orderId: r.order_id, ...party(r),
      country: r.destination_country || r.client_country || "", label: r.variety_label, vintage: r.vintage, collection: r.collection, period: "", unit: r.unit,
      honeys: honeys.get(r.stock_item_id) || [],
      qty: r.qty, net: r.qty - r.returned_qty, returned, cancelled,
      shipped: r.shipped_qty - returned, delivered: r.delivered_qty - returned, toShip, toPrepare: toShip - (packing.get(r.line_id)?.[0].q || 0),
      paymentRequested: asked.has(r.order_id),
      paymentConfirmed: payments.some((p) => p.status === "confirme"),
      methods: uniq([...payments.map((p) => p.method), transfer.has(r.order_id) && !payments.length ? "virement" : ""]),
    });
  }
  return rows.sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id));
}

const text = (v) => String(v ?? "").trim().slice(0, 200);
const instant = (v) => {
  if (!text(v)) return "";
  const t = Date.parse(text(v));
  if (Number.isNaN(t)) throw new CommerceError("PERIODE_INVALIDE", "Période invalide.");
  return new Date(t).toISOString();
};

/** Filtres du § 012 ; `du` (inclus) et `au` (exclu) sont des instants ISO calculés par l'écran. */
export function readFilters(p = {}) {
  return {
    from: instant(p.du), to: instant(p.au), country: text(p.pays), variety: text(p.variete), vintage: text(p.millesime), collection: text(p.collection),
    collaborator: text(p.collaborateur), partner: text(p.partenaire), client: text(p.client), status: text(p.statut), method: text(p.paiement),
  };
}

// La variété et le millésime doivent désigner LE MÊME miel d'une composition (A 2025 + B 2026
// ne répond pas à « A 2026 »).
const matchHoney = (honeys, f) => (!f.variety && !f.vintage) || honeys.some((h) => (!f.variety || h.key === f.variety) && (!f.vintage || h.vintage === f.vintage));

function matches(r, f) {
  const by = (kind, id) => !id || (r.responsible?.kind === kind && r.responsible.id === id);
  return (!f.from || r.at >= f.from) && (!f.to || r.at < f.to) && (!f.country || r.country === f.country) && matchHoney(r.honeys, f)
    && (!f.collection || r.collection === f.collection) && by("collaborateur", f.collaborator) && by("partenaire", f.partner)
    && (!f.client || r.client.id === f.client) && (!f.status || (r.type === "commande" ? r.status : r.type) === f.status)
    && (!f.method || r.methods.includes(f.method));
}

function indicators(rows) {
  return INDICATORS.map(({ measure, ...i }) => {
    const hits = rows.filter((r) => measure(r) > 0);
    const units = sum(hits, measure);
    const orders = new Set(hits.map((r) => r.orderId).filter(Boolean)).size;
    return { ...i, value: i.unit === "commandes" ? orders : units, units, orders };
  });
}
const valueOf = (list, key) => list.find((i) => i.key === key).value;

/** § 012 — compte rendu commercial global, filtrable ; `indicateur` ouvre le détail d'un chiffre. */
export function commercialReport(db, who, params = {}) {
  assertAdmin(who);
  const f = readFilters(params);
  const all = commercialRows(db);
  const rows = all.filter((r) => matches(r, f));
  const items = listStock(db);
  const honeys = honeysByItem(db);
  // Le stock n'appartient à aucun client ni pays : seuls les filtres sur le miel s'y appliquent.
  const stock = items.filter((s) => matchHoney(honeys.get(s.id) || [], f) && (!f.collection || s.collection === f.collection));
  const key = text(params.indicateur);
  const chosen = INDICATORS.find((i) => i.key === key);
  if (key && !chosen && key !== "disponibles") throw new CommerceError("INDICATEUR_INCONNU", "Indicateur inconnu.", 404);
  const detail = key === "disponibles" ? [] : chosen ? rows.filter((r) => chosen.measure(r) > 0).map((r) => ({ ...r, measure: chosen.measure(r) })) : rows.map((r) => ({ ...r, measure: r.qty }));

  const options = (list) => [...new Map(list.filter(([k]) => k)).entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1]), "fr"));
  const everyHoney = [...all.flatMap((r) => r.honeys), ...items.flatMap((s) => honeys.get(s.id) || [])];
  const actors = db.prepare("SELECT id, kind, last_name, first_name FROM actors").all();
  return {
    indicators: indicators(rows),
    available: { value: sum(stock, (s) => s.available), items: stock.map((s) => ({ id: s.id, label: s.varietyLabel, vintage: s.vintage, collection: s.collection, unit: s.unit, total: s.total, reserved: s.reserved, sold: s.sold, available: s.available })) },
    rows: detail.slice(0, DETAIL_LIMIT), totalRows: detail.length, limit: DETAIL_LIMIT,
    options: {
      countries: options(all.map((r) => [r.country, r.country])), varieties: options(everyHoney.map((h) => [h.key, h.label])),
      vintages: options(everyHoney.map((h) => [h.vintage, h.vintage])).reverse(), collections: options([...all, ...items].map((r) => [r.collection, r.collection])),
      collaborators: options(actors.filter((a) => a.kind === "collaborateur").map((a) => [a.id, fullName(a)])),
      partners: options(actors.filter((a) => a.kind === "partenaire").map((a) => [a.id, fullName(a)])),
      clients: options(db.prepare("SELECT id, last_name, first_name FROM clients").all().map((c) => [c.id, fullName(c)])),
    },
  };
}

/** Quantités par miel ou composition : un coffret de deux miels reste UNE unité. */
function byHoney(rows) {
  const m = new Map();
  for (const r of rows) {
    const k = [r.label, r.vintage, r.unit].join("|");
    const g = m.get(k) || { label: r.label, vintage: r.vintage, unit: r.unit, future: 0, reserved: 0, sold: 0 };
    if (r.type !== "commande") g.future += ["ouvert", "ouverte"].includes(r.status) ? r.qty : 0;
    else if (r.status === "reservee") g.reserved += r.qty;
    else if (r.status === "payee") g.sold += r.net;
    m.set(k, g);
  }
  return [...m.values()].filter((g) => g.future || g.reserved || g.sold).sort((a, b) => a.label.localeCompare(b.label, "fr"));
}

const summary = (rows) => {
  const list = indicators(rows);
  return Object.fromEntries(["demandes", "prereservations", "reservations", "payees", "vendues", "expediees", "livrees"].map((k) => [k, valueOf(list, k)]));
};
const contact = (r) => ({ id: r.id, lastName: r.last_name, firstName: r.first_name, email: r.email, phone: r.phone, country: r.country, city: r.city, address: r.shipping_address, lang: r.lang });

function shipmentsOf(db, where, ...p) {
  return db.prepare(`SELECT s.id, s.mode, s.status, s.carrier, s.tracking_ref, s.shipped_at, s.delivered_at, SUM(sl.qty) qty, GROUP_CONCAT(DISTINCT o.ref) refs
    FROM shipments s JOIN shipment_lines sl ON sl.shipment_id = s.id JOIN order_lines l ON l.id = sl.order_line_id JOIN orders o ON o.id = l.order_id
    WHERE ${where} GROUP BY s.id ORDER BY s.created_at DESC`).all(...p);
}

/** Paiements, jamais additionnés entre devises : liste, sans total. */
function paymentsOf(db, where, ...p) {
  return db.prepare(`SELECT y.id, y.method, y.status, y.received_minor, y.received_currency, y.received_at, o.ref
    FROM payments y JOIN orders o ON o.id = y.order_id WHERE ${where} ORDER BY y.received_at DESC`).all(...p);
}

/** § 013 et § 014 — collaborateurs OU partenaires : jamais les deux ensemble. */
export function actorsReport(db, who, kind) {
  assertAdmin(who);
  if (!["collaborateur", "partenaire"].includes(kind)) throw new CommerceError("CATEGORIE_INVALIDE", "Catégorie : collaborateur ou partenaire.");
  const rows = commercialRows(db);
  const clients = db.prepare("SELECT id, owner_actor_id FROM clients WHERE owner_actor_id IS NOT NULL").all();
  const actors = db.prepare("SELECT * FROM actors WHERE kind = ? ORDER BY last_name, first_name").all(kind).map((a) => {
    const own = rows.filter((r) => r.responsible?.id === a.id);
    return {
      ...contact(a), kind: a.kind, status: a.status,
      clients: clients.filter((c) => c.owner_actor_id === a.id).length,
      waitingClients: new Set(own.filter((r) => r.type === "demande" && r.status === "ouvert").map((r) => r.client.id)).size,
      ...summary(own), honeys: byHoney(own),
    };
  });
  return { kind, actors };
}

export function actorReport(db, who, id) {
  assertAdmin(who);
  const a = db.prepare("SELECT * FROM actors WHERE id = ?").get(text(id));
  if (!a) throw new CommerceError("ACTEUR_INCONNU", "Collaborateur ou partenaire inconnu.", 404);
  const history = commercialRows(db).filter((r) => r.responsible?.id === a.id);
  const actor = actorsReport(db, who, a.kind).actors.find((x) => x.id === a.id);
  return { actor, history: history.slice(0, DETAIL_LIMIT), totalRows: history.length, shipments: shipmentsOf(db, "o.via_actor_id = ?", a.id), payments: paymentsOf(db, "o.via_actor_id = ?", a.id) };
}

/** § 015 — tous les clients. `waiting` recoupe les catégories : ce n'est pas une cinquième catégorie. */
export function clientsReport(db, who) {
  assertAdmin(who);
  const rows = commercialRows(db);
  const clients = db.prepare("SELECT c.*, a.last_name actor_last, a.first_name actor_first, a.kind actor_kind FROM clients c LEFT JOIN actors a ON a.id = c.owner_actor_id ORDER BY c.last_name, c.first_name").all().map((c) => {
    const own = rows.filter((r) => r.client.id === c.id);
    const open = own.filter((r) => ["ouvert", "ouverte"].includes(r.status));
    const orders = own.filter((r) => r.type === "commande" && r.status !== "annulee");
    return {
      ...contact(c), category: c.category,
      responsible: c.owner_actor_id ? { id: c.owner_actor_id, kind: c.actor_kind, name: `${c.actor_last} ${c.actor_first}`.trim() } : null,
      waiting: open.some((r) => r.type === "demande"),
      collections: uniq(own.map((r) => r.collection)), wished: uniq(open.map((r) => r.label)),
      paymentsConfirmed: new Set(orders.filter((r) => r.paymentConfirmed).map((r) => r.orderId)).size,
      ...summary(own),
    };
  });
  const count = (category) => clients.filter((c) => c.category === category).length;
  return { counts: { direct: count("direct"), vip: count("vip"), collaborateur: count("collaborateur"), partenaire: count("partenaire"), attente: clients.filter((c) => c.waiting).length, total: clients.length }, clients };
}

export function clientReport(db, who, id) {
  assertAdmin(who);
  const client = clientsReport(db, who).clients.find((c) => c.id === text(id));
  if (!client) throw new CommerceError("CLIENT_INCONNU", "Client inconnu.", 404);
  const history = commercialRows(db).filter((r) => r.client.id === client.id);
  return { client, honeys: byHoney(history), history: history.slice(0, DETAIL_LIMIT), totalRows: history.length, shipments: shipmentsOf(db, "o.client_id = ?", client.id), payments: paymentsOf(db, "o.client_id = ?", client.id) };
}

/**
 * § 011 — récoltes. Kilogrammes, bocaux et coffrets restent trois grandeurs séparées. Un article
 * composé de plusieurs lignes est cité sur chacune d'elles, mais compté une seule fois au total.
 * Aucune coordonnée ni aucun nom de rucher n'est renvoyé.
 */
export function harvestReport(db, who, store, { today = new Date() } = {}) {
  assertAdmin(who);
  const day = today.toLocaleDateString("sv-SE", { timeZone: "Indian/Reunion" });
  const engaged = committedJars(db);
  const items = listStock(db);
  const harvests = (store.harvests || []).map((h) => {
    const year = (store.years || []).find((y) => y.id === h.yearId)?.year ?? null;
    const lines = (store.lines || []).filter((l) => l.harvestId === h.id).map((l) => {
      const v = (store.varieties || []).find((x) => x.id === l.varietyId);
      const fiche = (store.fiches || []).find((x) => x.harvestId === h.id && x.varietyId === l.varietyId);
      const jars = Number.isInteger(l.quantity) ? l.quantity : 0;
      const used = engaged.get(l.id) || 0;
      return {
        id: l.id, varietyId: l.varietyId, variety: v?.name || "Variété inconnue", scientificName: v?.scientificName || "",
        vintage: l.vintage || fiche?.details?.vintage || (year ? String(year) : ""),
        rawHoneyKg: l.rawHoneyKg ?? null, jars, unitWeightG: l.unitWeightG || null, packagedG: jars * (l.unitWeightG || 0), jarsCommitted: used, jarsFree: jars - used,
        published: Boolean(fiche?.published), codesDefinitive: (store.series || []).some((s) => s.lineId === l.id && ["definitive", "cloturee"].includes(s.status)),
        articles: items.filter((s) => s.composition.some((c) => c.lineId === l.id)).map((s) => ({ id: s.id, label: s.varietyLabel, unit: s.unit, total: s.total, available: s.available, jarsPerUnit: s.composition.find((c) => c.lineId === l.id).jarsPerUnit })),
      };
    });
    const jars = sum(lines, (l) => l.jars);
    const date = String(h.date || "").slice(0, 10);
    // Le statut enregistré vaut « planifiée » par défaut, même récolte faite : « à venir » se
    // déduit donc des faits (aucun bocal, et date future ou absente).
    return {
      id: h.id, year, number: h.number, title: h.title || "", date, period: h.period || "", rawHoneyKg: h.production?.rawHoneyKg ?? null, boxesDeclared: h.production?.boxesCount ?? null,
      jars, packagedG: sum(lines, (l) => l.packagedG), upcoming: jars === 0 && (!date || date > day), lines,
    };
  }).sort((a, b) => (b.year || 0) - (a.year || 0) || (b.number || 0) - (a.number || 0));
  const done = harvests.filter((h) => !h.upcoming);
  const known = done.filter((h) => h.rawHoneyKg != null);
  const linked = items.filter((s) => s.composition.length);
  const total = (unit) => sum(linked.filter((s) => s.unit === unit), (s) => s.total);
  return {
    harvests: done, upcoming: harvests.filter((h) => h.upcoming),
    totals: {
      harvests: done.length, rawHoneyKg: known.length ? Math.round(sum(known, (h) => h.rawHoneyKg) * 1000) / 1000 : null, rawMissing: done.length - known.length,
      jars: sum(done, (h) => h.jars), packagedG: sum(done, (h) => h.packagedG),
      boxes: total("coffret"), collections: total("collection"), singleJars: total("bocal"),
      sellable: sum(linked, (s) => s.total), available: sum(linked, (s) => s.available),
    },
  };
}
