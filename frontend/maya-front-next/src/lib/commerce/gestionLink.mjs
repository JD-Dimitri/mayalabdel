// V9-03 — liaison GESTION → SUIVI DE PRODUCTION.
//
// Sources de vérité :
//   - GESTION (JSON) : récoltes, variétés, lignes de production et nombre de BOCAUX produits ;
//   - SUIVI DE PRODUCTION (SQLite) : articles commerciaux et tous les mouvements commerciaux.
//
// Identifiants stables : une ligne de récolte de la Gestion (UUID `line.id`, conservé quand la
// récolte est modifiée ou ses fiches régénérées) devient un « lot » du commerce (`gestion_lots`).
// La récolte, la variété et le millésime sont repris par leurs identifiants (`harvest_id`,
// `variety_id`, année). Les codes produits restent dans la Gestion (ils désignent les bocaux).
//
// Un article commercial (coffret, collection, bocal vendu seul…) est COMPOSÉ de bocaux d'une ou
// plusieurs lignes, selon une composition saisie par Admin : rien n'est déduit ni inventé.
//
// Synchronisation : idempotente (empreinte par ligne), transactionnelle (tout ou rien), journalisée
// (exécutions et anomalies). Une exécution interrompue reste « en_cours » et est marquée
// « interrompue » par la suivante, qui reprend depuis l'état complet de la Gestion.

import { existsSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { openCommerceDb, commerceDbPath, tx, nowIso, audit, getSetting, setSetting, CommerceError } from "./db.mjs";
import { createStockItem, committedJars, assertJarCapacity, checkInvariants } from "./stock.mjs";
import { assertAdmin } from "./permissions.mjs";

const SYNC_MAX_AGE_HOURS = 24;

/** Lignes de la Gestion (jeu de données réel), avec leur état de publication et de codes. */
export function gestionLots(store) {
  const fiches = Array.isArray(store.fiches) ? store.fiches : [];
  return (store.lines || []).map((l) => {
    const h = (store.harvests || []).find((x) => x.id === l.harvestId);
    const v = (store.varieties || []).find((x) => x.id === l.varietyId);
    const y = h ? (store.years || []).find((x) => x.id === h.yearId) : null;
    const f = fiches.find((x) => x.harvestId === l.harvestId && x.varietyId === l.varietyId);
    const published = Boolean(f?.published);
    const codesDefinitive = (store.series || []).some((s) => s.lineId === l.id && ["definitive", "cloturee"].includes(s.status));
    const lot = {
      line_id: l.id, harvest_id: l.harvestId, variety_id: l.varietyId,
      variety_name: v?.name || "", variety_code: v?.code || "", scientific_name: v?.scientificName || "",
      year: y?.year ?? null, harvest_number: h?.number ?? null, product_type: l.productType || "",
      unit_weight_g: l.unitWeightG ?? null,
      jars_produced: Number.isInteger(l.quantity) && l.quantity >= 0 ? l.quantity : 0,
      published: published ? 1 : 0, codes_definitive: codesDefinitive ? 1 : 0,
      status: published ? "actif" : "non_publie",
    };
    lot.source_hash = createHash("sha256").update(JSON.stringify(lot)).digest("hex").slice(0, 32);
    return lot;
  });
}

function openAnomaly(db, runId, lineId, kind, detail, at) {
  const existing = db.prepare("SELECT id FROM sync_anomalies WHERE line_id = ? AND kind = ? AND resolved_at IS NULL").get(lineId, kind);
  if (existing) { db.prepare("UPDATE sync_anomalies SET detail = ? WHERE id = ?").run(detail, existing.id); return 0; }
  db.prepare("INSERT INTO sync_anomalies (run_id, at, line_id, kind, detail) VALUES (?, ?, ?, ?, ?)").run(runId, at, lineId, kind, detail);
  return 1;
}

/**
 * Synchronise les lots depuis l'état COMPLET de la Gestion. Rejouable sans effet (idempotente) ;
 * n'écrit jamais dans la Gestion ; ne modifie jamais un article commercial : les écarts deviennent
 * des anomalies visibles d'Admin.
 */
export function syncFromGestion(db, who, store, { now = new Date() } = {}) {
  const at = now.toISOString();
  const lots = gestionLots(store);
  const sourceHash = createHash("sha256").update(lots.map((l) => `${l.line_id}:${l.source_hash}`).sort().join("|")).digest("hex").slice(0, 32);
  // Reprise : une exécution restée « en_cours » (processus arrêté) est close comme interrompue.
  db.prepare("UPDATE sync_runs SET status = 'interrompue', finished_at = ? WHERE status = 'en_cours'").run(at);
  const runId = Number(db.prepare("INSERT INTO sync_runs (started_at, status, actor, source_hash) VALUES (?, 'en_cours', ?, ?)").run(at, who.id, sourceHash).lastInsertRowid);
  try {
    const counts = tx(db, () => {
      let created = 0, updated = 0, retired = 0, anomalies = 0;
      const seen = new Set();
      for (const lot of lots) {
        seen.add(lot.line_id);
        const row = db.prepare("SELECT source_hash FROM gestion_lots WHERE line_id = ?").get(lot.line_id);
        if (!row) {
          db.prepare(`INSERT INTO gestion_lots (line_id, harvest_id, variety_id, variety_name, variety_code, scientific_name, year, harvest_number, product_type, unit_weight_g, jars_produced, published, codes_definitive, status, source_hash, first_seen_at, synced_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(lot.line_id, lot.harvest_id, lot.variety_id, lot.variety_name, lot.variety_code, lot.scientific_name, lot.year, lot.harvest_number, lot.product_type, lot.unit_weight_g, lot.jars_produced, lot.published, lot.codes_definitive, lot.status, lot.source_hash, at, at);
          created++;
        } else if (row.source_hash !== lot.source_hash) {
          db.prepare(`UPDATE gestion_lots SET harvest_id = ?, variety_id = ?, variety_name = ?, variety_code = ?, scientific_name = ?, year = ?, harvest_number = ?, product_type = ?, unit_weight_g = ?, jars_produced = ?, published = ?, codes_definitive = ?, status = ?, source_hash = ?, synced_at = ? WHERE line_id = ?`)
            .run(lot.harvest_id, lot.variety_id, lot.variety_name, lot.variety_code, lot.scientific_name, lot.year, lot.harvest_number, lot.product_type, lot.unit_weight_g, lot.jars_produced, lot.published, lot.codes_definitive, lot.status, lot.source_hash, at, lot.line_id);
          updated++;
        }
      }
      // Lignes disparues de la Gestion : conservées comme « retirées » (historique, compositions).
      for (const r of db.prepare("SELECT line_id FROM gestion_lots WHERE status <> 'retire'").all()) {
        if (seen.has(r.line_id)) continue;
        db.prepare("UPDATE gestion_lots SET status = 'retire', source_hash = 'retire', synced_at = ? WHERE line_id = ?").run(at, r.line_id);
        retired++;
      }
      // Réconciliation JSON ↔ SQLite : écarts journalisés, jamais corrigés en silence.
      const engaged = committedJars(db);
      const active = new Set();
      for (const lot of db.prepare("SELECT * FROM gestion_lots").all()) {
        const jars = engaged.get(lot.line_id) || 0;
        const name = `${lot.variety_name} ${lot.year || ""} R${lot.harvest_number || "?"}`;
        if (jars > lot.jars_produced) { anomalies += openAnomaly(db, runId, lot.line_id, "bocaux_insuffisants", `${name} : ${jars} bocal(aux) engagé(s) pour ${lot.jars_produced} dans la Gestion.`, at); active.add(`${lot.line_id}|bocaux_insuffisants`); }
        if (jars > 0 && lot.status === "retire") { anomalies += openAnomaly(db, runId, lot.line_id, "ligne_retiree_engagee", `${name} : ligne supprimée de la Gestion alors que ${jars} bocal(aux) sont engagés dans le stock.`, at); active.add(`${lot.line_id}|ligne_retiree_engagee`); }
        if (jars > 0 && lot.status === "non_publie") { anomalies += openAnomaly(db, runId, lot.line_id, "fiche_non_publiee", `${name} : fiche retirée de l'espace client alors que ${jars} bocal(aux) sont engagés (aucun nouvel article possible).`, at); active.add(`${lot.line_id}|fiche_non_publiee`); }
      }
      for (const a of db.prepare("SELECT id, line_id, kind FROM sync_anomalies WHERE resolved_at IS NULL").all()) {
        if (!active.has(`${a.line_id}|${a.kind}`)) db.prepare("UPDATE sync_anomalies SET resolved_at = ? WHERE id = ?").run(at, a.id);
      }
      return { created, updated, retired, anomalies };
    });
    const open = db.prepare("SELECT COUNT(*) n FROM sync_anomalies WHERE resolved_at IS NULL").get().n;
    db.prepare("UPDATE sync_runs SET status = 'reussie', finished_at = ?, created = ?, updated = ?, retired = ?, anomalies = ? WHERE id = ?").run(nowIso(), counts.created, counts.updated, counts.retired, open, runId);
    if (counts.created || counts.updated || counts.retired || counts.anomalies) audit(db, who.id, "gestion.synchroniser", "sync_run", String(runId), { ...counts, openAnomalies: open });
    return { runId, ...counts, openAnomalies: open, sourceHash };
  } catch (e) {
    db.prepare("UPDATE sync_runs SET status = 'echec', finished_at = ?, detail = ? WHERE id = ?").run(nowIso(), String(e?.message || e).slice(0, 500), runId);
    throw e;
  }
}

/** Fichier JSON réel de la Gestion (même dossier de données que la base commerciale). */
async function gestionStoreModule() {
  return import("../gestion/store.mjs");
}

/** Synchronisation automatique : seulement si le fichier de la Gestion a changé depuis la dernière. */
export async function autoSyncFromGestion({ force = false, who = { role: "admin", id: "systeme" } } = {}) {
  const store = await gestionStoreModule();
  const path = `${store.dataDir()}/gestion-tracabilite.json`;
  const db = openCommerceDb();
  const mtime = existsSync(path) ? String(statSync(path).mtimeMs) : "absent";
  if (!force && getSetting(db, "gestion.lastSourceMtime", "") === mtime && db.prepare("SELECT 1 FROM sync_runs WHERE status = 'reussie' LIMIT 1").get()) return null;
  const result = syncFromGestion(db, who, store.readStore("real"));
  setSetting(db, "gestion.lastSourceMtime", mtime, who.id);
  return result;
}

/** Vue de réconciliation : chaque lot, ses bocaux produits (Gestion), engagés et libres (commerce). */
export function reconciliation(db) {
  const engaged = committedJars(db);
  const lots = db.prepare("SELECT * FROM gestion_lots ORDER BY year DESC, harvest_number DESC, variety_name").all().map((l) => {
    const jars = engaged.get(l.line_id) || 0;
    return {
      lineId: l.line_id, harvestId: l.harvest_id, varietyId: l.variety_id, varietyName: l.variety_name, varietyCode: l.variety_code, scientificName: l.scientific_name,
      year: l.year, harvestNumber: l.harvest_number, productType: l.product_type, unitWeightG: l.unit_weight_g,
      jarsProduced: l.jars_produced, jarsCommitted: jars, jarsFree: l.jars_produced - jars,
      published: !!l.published, codesDefinitive: !!l.codes_definitive, status: l.status, syncedAt: l.synced_at,
    };
  });
  const lastRun = db.prepare("SELECT * FROM sync_runs ORDER BY id DESC LIMIT 1").get() || null;
  const lastSuccess = db.prepare("SELECT * FROM sync_runs WHERE status = 'reussie' ORDER BY id DESC LIMIT 1").get() || null;
  const anomalies = db.prepare("SELECT * FROM sync_anomalies WHERE resolved_at IS NULL ORDER BY id DESC").all();
  const runs = db.prepare("SELECT * FROM sync_runs ORDER BY id DESC LIMIT 20").all();
  return { lots, lastRun, lastSuccess, anomalies, runs };
}

/**
 * Crée un article commercial à partir de lignes de la Gestion (composition configurée par Admin).
 * Tout se fait dans UNE transaction : contrôle des bocaux libres, article, composition, journal.
 */
export function createItemFromGestion(db, who, input) {
  assertAdmin(who);
  const comps = Array.isArray(input.compositions) ? input.compositions : [];
  const clean = comps.filter((c) => c && String(c.lineId || "").trim()).map((c) => ({ line_id: String(c.lineId).trim(), jars_per_unit: Number(c.jarsPerUnit) }));
  if (!clean.length) throw new CommerceError("COMPOSITION_OBLIGATOIRE", "Composition obligatoire : au moins une ligne de récolte de la Gestion.");
  if (new Set(clean.map((c) => c.line_id)).size !== clean.length) throw new CommerceError("COMPOSITION_DOUBLON", "Une même ligne de récolte est saisie deux fois : regroupez ses bocaux.");
  for (const c of clean) if (!Number.isInteger(c.jars_per_unit) || c.jars_per_unit < 1 || c.jars_per_unit > 100) throw new CommerceError("COMPOSITION_INVALIDE", "Bocaux par unité : entier de 1 à 100.");
  const total = Number(input.total);
  if (!Number.isInteger(total) || total < 1) throw new CommerceError("QUANTITE_INVALIDE", "Nombre d'unités à assembler invalide.");
  return tx(db, () => {
    const lots = clean.map((c) => {
      const lot = db.prepare("SELECT * FROM gestion_lots WHERE line_id = ?").get(c.line_id);
      if (!lot) throw new CommerceError("LOT_INCONNU", "Ligne de récolte inconnue : synchronisez la Gestion.", 409);
      return lot;
    });
    // Contrôle AVANT création (même transaction, verrou d'écriture pris) : jamais de stock fictif.
    assertJarCapacity(db, null, total, clean);
    const single = lots.length === 1;
    const label = String(input.label || "").trim() || (single ? lots[0].variety_name : "");
    if (!label) throw new CommerceError("CHAMP_OBLIGATOIRE", "Nom de l'article obligatoire pour une composition de plusieurs miels.");
    const years = [...new Set(lots.map((l) => l.year).filter(Boolean))];
    const id = createStockItem(db, who, {
      varietyKey: single ? lots[0].variety_id : `composition:${lots.map((l) => l.variety_id).sort().join("+")}`.slice(0, 300),
      varietyLabel: label.slice(0, 160),
      vintage: years.join(", "),
      harvestRef: lots.map((l) => `${l.year || ""} R${l.harvest_number || "?"}`).filter((v, i, a) => a.indexOf(v) === i).join(", "),
      lotRef: String(input.lotRef || "").slice(0, 80),
      collection: String(input.collection || "").slice(0, 160),
      unit: ["coffret", "bocal", "collection"].includes(input.unit) ? input.unit : "coffret",
      total,
      produced: total,
      unitPriceMinor: input.unitPriceMinor,
    });
    db.prepare("UPDATE stock_items SET source = 'gestion' WHERE id = ?").run(id);
    const ins = db.prepare("INSERT INTO stock_compositions (stock_item_id, line_id, jars_per_unit) VALUES (?, ?, ?)");
    for (const c of clean) ins.run(id, c.line_id, c.jars_per_unit);
    audit(db, who.id, "stock.creer-depuis-gestion", "stock_item", id, { total, compositions: clean });
    return id;
  });
}

/**
 * Garde-fou appelé par la Gestion AVANT d'enregistrer une modification du jeu réel : une ligne de
 * récolte ne peut ni disparaître ni descendre sous le nombre de bocaux déjà engagés dans le stock
 * commercial (réservés, vendus, expédiés, perdus ou en quarantaine compris).
 * Sans base commerciale (installation sans commerce, tests de la Gestion) : aucun effet.
 */
export async function assertGestionCompatible(store) {
  const path = commerceDbPath();
  if (path !== ":memory:" && !existsSync(path)) return;
  const db = openCommerceDb(path);
  const engaged = committedJars(db);
  if (!engaged.size) return;
  const { GestionError } = await import("../gestion/service.mjs");
  for (const [lineId, jars] of engaged) {
    if (!jars) continue;
    const line = (store.lines || []).find((l) => l.id === lineId);
    const lot = db.prepare("SELECT variety_name, year, harvest_number FROM gestion_lots WHERE line_id = ?").get(lineId);
    const name = lot ? `${lot.variety_name} ${lot.year || ""} R${lot.harvest_number || "?"}` : "Ligne de récolte";
    if (!line) throw new GestionError(`${name} : ${jars} bocal(aux) sont engagés dans le stock commercial (Suivi de production). Cette ligne ne peut pas être supprimée.`, 409);
    if (!(Number(line.quantity) >= jars)) throw new GestionError(`${name} : ${jars} bocal(aux) sont déjà engagés dans le stock commercial. La quantité ne peut pas descendre sous ${jars}.`, 409);
  }
}

// ── Conditions techniques d'ouverture des opérations commerciales (directive V9-03 §03) ──
//
// Le mot de passe Admin ne suffit pas : l'ouverture est refusée tant qu'une condition manque.
// Les comptes individuels (V9 §071-§078) ne sont pas encore livrés : condition bloquante explicite.
export const INDIVIDUAL_ACCOUNTS_READY = false;

export function openingChecks(db, { now = new Date() } = {}) {
  const last = db.prepare("SELECT * FROM sync_runs WHERE status = 'reussie' ORDER BY id DESC LIMIT 1").get();
  const ageH = last ? (now - new Date(last.finished_at)) / 3600000 : Infinity;
  const openAnomalies = db.prepare("SELECT COUNT(*) n FROM sync_anomalies WHERE resolved_at IS NULL").get().n;
  const items = db.prepare("SELECT COUNT(*) n FROM stock_items WHERE status = 'actif'").get().n;
  const manual = db.prepare("SELECT COUNT(*) n FROM stock_items s WHERE s.status = 'actif' AND (s.source <> 'gestion' OR NOT EXISTS (SELECT 1 FROM stock_compositions c WHERE c.stock_item_id = s.id))").get().n;
  const over = reconciliation(db).lots.filter((l) => l.jarsFree < 0).length;
  const invariants = checkInvariants(db).length;
  const banks = db.prepare("SELECT COUNT(*) n FROM bank_configs WHERE status = 'actif'").get().n;
  const conditions = getSetting(db, "commerce.conditionsValidees", false) === true;
  const checks = [
    { key: "sync", ok: Boolean(last) && ageH <= SYNC_MAX_AGE_HOURS, label: "Synchronisation Gestion réussie depuis moins de 24 h", detail: last ? `dernière : ${last.finished_at}` : "aucune" },
    { key: "anomalies", ok: openAnomalies === 0, label: "Aucune anomalie de synchronisation ouverte", detail: `${openAnomalies} ouverte(s)` },
    { key: "articles", ok: items > 0 && manual === 0, label: "Tous les articles proviennent de la Gestion (composition)", detail: `${items} article(s), ${manual} sans composition` },
    { key: "bocaux", ok: over === 0, label: "Bocaux engagés ≤ bocaux produits sur chaque ligne", detail: `${over} ligne(s) en dépassement` },
    { key: "invariants", ok: invariants === 0, label: "Invariants du stock respectés", detail: `${invariants} écart(s)` },
    { key: "banque", ok: banks > 0, label: "Au moins une configuration bancaire active (coordonnées réelles)", detail: `${banks} active(s)` },
    { key: "conditions", ok: conditions, label: "Conditions commerciales validées par Admin (prix, pays, délais)", detail: conditions ? "validées" : "non validées" },
    { key: "comptes", ok: INDIVIDUAL_ACCOUNTS_READY, label: "Comptes individuels, double authentification et permissions (V9 §071-§078)", detail: INDIVIDUAL_ACCOUNTS_READY ? "livrés" : "comptes et permissions livrés ; authentification forte d'Admin à livrer" },
  ];
  return { ready: checks.every((c) => c.ok), checks };
}
