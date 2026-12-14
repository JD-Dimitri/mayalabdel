// V9 §062-§063, §081 — configurations bancaires internationales.
//
// Aucune coordonnée n'est inventée : Admin les saisit. Un compte peut couvrir plusieurs pays et
// devises (comptes multidevises) ; l'IBAN n'est jamais imposé (pays sans IBAN : numéro de compte
// et code bancaire local). La sélection se fait par PAYS et DEVISE, jamais par la langue.
// Toute modification est journalisée ; l'authentification renforcée (step-up) des modifications
// bancaires est exigée par la route d'administration (SEC-04).

import { randomUUID } from "node:crypto";
import { tx, nowIso, audit, CommerceError } from "./db.mjs";
import { assertAdmin } from "./permissions.mjs";
import { isCountryCode, isKnownCurrency } from "./currencies.mjs";

const clean = (v, max = 300) => String(v ?? "").trim().slice(0, max);
const IBAN_RE = /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/;
const BIC_RE = /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/;

/** Contrôle MOD 97 de l'IBAN (ISO 13616). */
export function ibanValid(iban) {
  const s = String(iban || "").replace(/\s+/g, "").toUpperCase();
  if (!IBAN_RE.test(s)) return false;
  const r = s.slice(4) + s.slice(0, 4);
  let rem = 0;
  for (const ch of r) {
    const v = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55);
    for (const d of v) rem = (rem * 10 + Number(d)) % 97;
  }
  return rem === 1;
}

function validate(input) {
  const currencies = [...new Set((input.currencies || []).map((c) => String(c).toUpperCase()))];
  const countries = [...new Set((input.countries || []).map((c) => String(c).toUpperCase()))];
  if (!currencies.length || !currencies.every(isKnownCurrency)) throw new CommerceError("DEVISES_INVALIDES", "Au moins une devise connue est requise.");
  if (!countries.every(isCountryCode)) throw new CommerceError("PAYS_INVALIDES", "Codes pays ISO 3166-1 attendus.");
  for (const k of ["label", "holder", "bankName"]) if (!clean(input[k])) throw new CommerceError("CHAMP_OBLIGATOIRE", `Champ obligatoire : ${k}.`);
  if (!isCountryCode(String(input.bankCountry || "").toUpperCase())) throw new CommerceError("PAYS_INVALIDE", "Pays de la banque invalide.");
  const iban = clean(input.iban, 40).replace(/\s+/g, "").toUpperCase() || null;
  const account = clean(input.accountNumber, 40) || null;
  if (!iban && !account) throw new CommerceError("COMPTE_OBLIGATOIRE", "IBAN ou numéro de compte requis.");
  if (iban && !ibanValid(iban)) throw new CommerceError("IBAN_INVALIDE", "IBAN invalide (contrôle MOD 97).");
  const bic = clean(input.bic, 11).replace(/\s+/g, "").toUpperCase() || null;
  if (bic && !BIC_RE.test(bic)) throw new CommerceError("BIC_INVALIDE", "BIC / SWIFT invalide.");
  return { currencies, countries, iban, account, bic };
}

export function saveBankConfig(db, who, input) {
  assertAdmin(who);
  const v = validate(input);
  const id = input.id || randomUUID();
  return tx(db, () => {
    const before = input.id ? db.prepare("SELECT * FROM bank_configs WHERE id = ?").get(input.id) : null;
    if (input.id && !before) throw new CommerceError("INCONNU", "Configuration inconnue.", 404);
    db.prepare(`INSERT INTO bank_configs (id, label, holder, bank_name, bank_country, iban, account_number, bic, local_code, intermediary, bank_address, instructions, countries_json, currencies_json, priority, status, updated_at, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET label=excluded.label, holder=excluded.holder, bank_name=excluded.bank_name, bank_country=excluded.bank_country, iban=excluded.iban, account_number=excluded.account_number, bic=excluded.bic, local_code=excluded.local_code, intermediary=excluded.intermediary, bank_address=excluded.bank_address, instructions=excluded.instructions, countries_json=excluded.countries_json, currencies_json=excluded.currencies_json, priority=excluded.priority, status=excluded.status, updated_at=excluded.updated_at, updated_by=excluded.updated_by`)
      .run(id, clean(input.label), clean(input.holder), clean(input.bankName), String(input.bankCountry).toUpperCase(), v.iban, v.account, v.bic, clean(input.localCode, 40) || null, clean(input.intermediary, 600) || null, clean(input.bankAddress, 600) || null, clean(input.instructions, 2000), JSON.stringify(v.countries), JSON.stringify(v.currencies), Number.isInteger(input.priority) ? input.priority : 100, input.status === "actif" ? "actif" : "inactif", nowIso(), who.id);
    // Journal : jamais les coordonnées complètes, seulement des empreintes masquées.
    audit(db, who.id, before ? "banque.modifier" : "banque.creer", "bank_config", id, { iban: mask(v.iban), account: mask(v.account), currencies: v.currencies, countries: v.countries, status: input.status === "actif" ? "actif" : "inactif" });
    return id;
  });
}

export function mask(value) {
  const s = String(value || "");
  if (!s) return null;
  return s.length <= 4 ? "••••" : `${s.slice(0, 4)}••••${s.slice(-4)}`;
}

/**
 * Configuration compatible avec le pays et la devise du client (§063). Une configuration sans pays
 * déclarés couvre tous les pays pour ses devises. Les règles d'Admin s'appliquent par priorité
 * croissante. Renvoie null si aucune : le client est alors informé et orienté vers la
 * Correspondance privée, sans aucune coordonnée fictive.
 */
export function selectBankConfig(db, country, currency) {
  const rows = db.prepare("SELECT * FROM bank_configs WHERE status = 'actif' ORDER BY priority ASC, updated_at ASC").all();
  const c = String(country || "").toUpperCase();
  const compatible = rows.filter((r) => {
    const cur = JSON.parse(r.currencies_json);
    const cty = JSON.parse(r.countries_json);
    return cur.includes(currency) && (cty.length === 0 || (c && cty.includes(c)));
  });
  // Une configuration nommant explicitement le pays passe avant une configuration générale.
  compatible.sort((a, b) => (JSON.parse(b.countries_json).includes(c) ? 1 : 0) - (JSON.parse(a.countries_json).includes(c) ? 1 : 0) || a.priority - b.priority);
  return compatible[0] || null;
}

/** Données présentées au client (pas de champs internes). */
export function publicBankView(r) {
  if (!r) return null;
  return {
    holder: r.holder, bankName: r.bank_name, bankCountry: r.bank_country, iban: r.iban, accountNumber: r.account_number,
    bic: r.bic, localCode: r.local_code, intermediary: r.intermediary, bankAddress: r.bank_address, instructions: r.instructions,
  };
}

export function listBankConfigs(db, who) {
  assertAdmin(who);
  return db.prepare("SELECT * FROM bank_configs ORDER BY status, priority").all().map((r) => ({ ...r, countries: JSON.parse(r.countries_json), currencies: JSON.parse(r.currencies_json) }));
}
