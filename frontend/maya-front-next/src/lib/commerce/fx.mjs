// V9 §057-§059, §069 — taux de change : fournisseurs interchangeables, historique, fraîcheur.
//
// Étude (14/12/2026, appels réels en lecture) :
//   - ExchangeRate-API, accès ouvert (open.er-api.com) : gratuit, sans clé, quotidien, couvre les
//     14 devises demandées. Conditions : attribution « Rates By Exchange Rate API », appels limités
//     (une actualisation par jour suffit). FOURNISSEUR PRINCIPAL.
//   - Banque centrale européenne (fixing quotidien) : officielle et gratuite, mais SANS SAR, AED,
//     OMR, KWD ni QAR, et non publiée le week-end et les jours fériés TARGET. FOURNISSEUR DE CONTRÔLE.
//   - Open Exchange Rates, Fixer, Currencylayer : payants dès un usage commercial ou sur la base EUR.
//     Aucun abonnement souscrit (§057) ; un fournisseur à clé s'ajoute ici, clé côté serveur
//     uniquement (variable d'environnement, jamais dans Git).
//
// Règles :
//   - « TAUX DE CHANGE DU JOUR » uniquement si la date effective du taux est la date du jour (UTC) ;
//     sinon « DERNIER TAUX DISPONIBLE » avec sa date réelle (§058).
//   - Aucun taux fictif de secours (§069) : sans taux assez récent, aucune nouvelle instruction de
//     paiement n'est générée dans la devise concernée.

import { nowIso, getSetting, CommerceError } from "./db.mjs";
import { parseDecimal } from "./money.mjs";
import { REFERENCE_CURRENCY } from "./currencies.mjs";

export const DEFAULT_MAX_AGE_HOURS = 96; // couvre un week-end prolongé ; réglable par Admin

const toIsoDate = (d) => new Date(d).toISOString().slice(0, 10);

export const PROVIDERS = {
  "exchangerate-api-open": {
    label: "ExchangeRate-API (accès ouvert)",
    attribution: { text: "Rates By Exchange Rate API", url: "https://www.exchangerate-api.com" },
    async fetchRates(fetchImpl = fetch) {
      const res = await fetchImpl(`https://open.er-api.com/v6/latest/${REFERENCE_CURRENCY}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const j = await res.json();
      if (j.result !== "success" || j.base_code !== REFERENCE_CURRENCY || typeof j.rates !== "object") throw new Error("Réponse inattendue");
      const updated = new Date(j.time_last_update_utc);
      if (Number.isNaN(updated.getTime())) throw new Error("Date de mise à jour absente");
      return {
        effectiveDate: toIsoDate(updated),
        effectiveTime: updated.toISOString().slice(11, 16),
        rates: Object.fromEntries(Object.entries(j.rates).map(([k, v]) => [k, String(v)])),
      };
    },
  },
  // Saisie Admin (§069) : utilisée seulement à défaut de taux automatique récent ; tracée.
  manuel: {
    label: "Saisie manuelle Admin",
    attribution: { text: "Taux saisi par l'administration", url: "" },
    async fetchRates() { throw new Error("Pas de récupération automatique."); },
  },
  ecb: {
    label: "Banque centrale européenne",
    attribution: { text: "Source : BCE", url: "https://www.ecb.europa.eu" },
    async fetchRates(fetchImpl = fetch) {
      const res = await fetchImpl("https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml", { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const xml = await res.text();
      const date = /time=['"](\d{4}-\d{2}-\d{2})['"]/.exec(xml)?.[1];
      if (!date) throw new Error("Date absente");
      const rates = {};
      for (const m of xml.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)) rates[m[1]] = m[2];
      rates.EUR = "1";
      return { effectiveDate: date, effectiveTime: "16:00", rates };
    },
  },
};

export function activeProviders(db) {
  return getSetting(db, "fx.providers", ["exchangerate-api-open", "ecb"]).filter((p) => PROVIDERS[p]);
}

/** Récupère et enregistre les taux d'un fournisseur pour les devises actives. Journalise l'essai. */
export async function refreshRates(db, providerId, { fetchImpl = fetch } = {}) {
  const p = PROVIDERS[providerId];
  if (!p) throw new CommerceError("FOURNISSEUR_INCONNU", "Fournisseur inconnu.");
  const active = db.prepare("SELECT code FROM currencies WHERE active = 1").all().map((c) => c.code);
  try {
    const r = await p.fetchRates(fetchImpl);
    const ins = db.prepare(`INSERT INTO fx_rates (base, quote, rate, effective_date, effective_time, fetched_at, provider) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(base, quote, effective_date, provider) DO UPDATE SET rate = excluded.rate, effective_time = excluded.effective_time, fetched_at = excluded.fetched_at`);
    const at = nowIso();
    const saved = [];
    const missing = [];
    for (const code of active) {
      const v = r.rates[code];
      let ok = false;
      if (v != null) { try { ok = parseDecimal(v).int > 0n; } catch { ok = false; } }
      if (!ok) { missing.push(code); continue; }
      ins.run(REFERENCE_CURRENCY, code, v, r.effectiveDate, r.effectiveTime || null, at, providerId);
      saved.push(code);
    }
    db.prepare("INSERT INTO fx_fetches (at, provider, ok, detail) VALUES (?, ?, 1, ?)").run(at, providerId, JSON.stringify({ effectiveDate: r.effectiveDate, saved: saved.length, missing }));
    return { ok: true, provider: providerId, effectiveDate: r.effectiveDate, saved, missing };
  } catch (e) {
    db.prepare("INSERT INTO fx_fetches (at, provider, ok, detail) VALUES (?, ?, 0, ?)").run(nowIso(), providerId, String(e.message || e).slice(0, 300));
    return { ok: false, provider: providerId, error: String(e.message || e).slice(0, 300) };
  }
}

/** Actualisation de tous les fournisseurs actifs, au plus une fois par période (défaut : 6 h). */
export async function refreshIfDue(db, { now = new Date(), minIntervalHours = 6, fetchImpl = fetch } = {}) {
  const out = [];
  for (const id of activeProviders(db)) {
    const last = db.prepare("SELECT at FROM fx_fetches WHERE provider = ? AND ok = 1 ORDER BY id DESC LIMIT 1").get(id);
    if (last && now - new Date(last.at) < minIntervalHours * 3600e3) continue;
    out.push(await refreshRates(db, id, { fetchImpl }));
  }
  return out;
}

/**
 * Taux EUR → devise, du fournisseur prioritaire disposant de cette devise.
 * status : "jour" (date effective = aujourd'hui), "dernier" (plus ancien mais assez récent),
 *          "perime" (trop ancien : inutilisable pour une instruction), "absent".
 */
export function getRate(db, quote, { now = new Date() } = {}) {
  if (quote === REFERENCE_CURRENCY) return { quote, rate: "1", effectiveDate: toIsoDate(now), provider: "reference", status: "jour", label: "Devise de référence" };
  const maxAge = getSetting(db, "fx.maxAgeHours", DEFAULT_MAX_AGE_HOURS);
  for (const provider of [...activeProviders(db), "manuel"]) {
    const row = db.prepare("SELECT * FROM fx_rates WHERE base = ? AND quote = ? AND provider = ? ORDER BY effective_date DESC, id DESC LIMIT 1").get(REFERENCE_CURRENCY, quote, provider);
    if (!row) continue;
    const effective = new Date(`${row.effective_date}T${row.effective_time || "00:00"}:00Z`);
    const ageHours = (now - effective) / 3600e3;
    const today = row.effective_date === toIsoDate(now);
    const status = today ? "jour" : ageHours <= maxAge ? "dernier" : "perime";
    return {
      quote, rate: row.rate, effectiveDate: row.effective_date, effectiveTime: row.effective_time, fetchedAt: row.fetched_at,
      provider, providerLabel: PROVIDERS[provider].label, attribution: PROVIDERS[provider].attribution,
      ageHours: Math.max(0, Math.round(ageHours)), status,
      label: status === "jour" ? "TAUX DE CHANGE DU JOUR" : "DERNIER TAUX DISPONIBLE",
    };
  }
  return { quote, status: "absent", label: "AUCUN TAUX DISPONIBLE" };
}

/** Taux utilisable pour figer un montant (instructions de virement) : jamais périmé ni absent. */
export function usableRate(db, quote, opts) {
  const r = getRate(db, quote, opts);
  if (r.status === "absent" || r.status === "perime") throw new CommerceError("TAUX_INDISPONIBLE", `Aucun taux suffisamment récent pour ${quote} : instructions suspendues, intervention Admin requise.`, 409);
  return r;
}

/** Intervention Admin sécurisée et historisée : taux relevé à une source réelle, avec sa date et sa source. */
export function recordManualRate(db, who, { quote, rate, effectiveDate, source }) {
  if (who?.role !== "admin") throw new CommerceError("INTERDIT", "Opération réservée à l'administration.", 403);
  if (!/^[A-Z]{3}$/.test(String(quote)) || quote === REFERENCE_CURRENCY) throw new CommerceError("DEVISE_INVALIDE", "Devise invalide.");
  if (parseDecimal(rate).int <= 0n) throw new CommerceError("TAUX_INVALIDE", "Taux invalide.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(effectiveDate))) throw new CommerceError("DATE_INVALIDE", "Date effective AAAA-MM-JJ obligatoire.");
  if (!String(source || "").trim()) throw new CommerceError("SOURCE_OBLIGATOIRE", "Source du taux obligatoire.");
  const at = nowIso();
  db.prepare(`INSERT INTO fx_rates (base, quote, rate, effective_date, effective_time, fetched_at, provider) VALUES (?, ?, ?, ?, NULL, ?, 'manuel')
    ON CONFLICT(base, quote, effective_date, provider) DO UPDATE SET rate = excluded.rate, fetched_at = excluded.fetched_at`).run(REFERENCE_CURRENCY, quote, String(rate), effectiveDate, at);
  db.prepare("INSERT INTO audit (at, actor, action, entity, entity_id, detail_json) VALUES (?, ?, 'change.taux_manuel', 'fx_rate', ?, ?)").run(at, who.id, quote, JSON.stringify({ rate: String(rate), effectiveDate, source: String(source).slice(0, 200) }));
  return { ok: true };
}

export function rateHistory(db, quote, limit = 60) {
  return db.prepare("SELECT quote, rate, effective_date, effective_time, provider, fetched_at FROM fx_rates WHERE base = ? AND quote = ? ORDER BY effective_date DESC, provider LIMIT ?").all(REFERENCE_CURRENCY, quote, limit);
}
