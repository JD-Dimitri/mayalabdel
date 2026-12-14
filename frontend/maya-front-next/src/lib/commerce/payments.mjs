// V9 §052-§054, §060, §064-§067 — paiements par virement et en espèces.
//
// Ni Stripe, ni PayPal, ni carte bancaire (§052). Aucune opération financière réelle n'est exécutée :
// le site calcule, affiche et enregistre ; l'argent circule entre banques.
//
// Distinction stricte (§065-§066) :
//   montant de référence (EUR) → montant demandé (devise du client, taux FIGÉ à la génération)
//   → montant déclaré par le client (déclaration ≠ paiement)
//   → montant reçu (constaté par Admin) → montant net (après frais) → équivalent EUR (taux figé).
// Une conversion informatique n'est pas une conversion bancaire : le taux réellement appliqué par
// les banques peut différer ; l'écart est enregistré, jamais masqué.

import { randomUUID, randomInt } from "node:crypto";
import { tx, nowIso, audit, getSetting, CommerceError } from "./db.mjs";
import { assertAdmin, assertOrderAccess, assertWho } from "./permissions.mjs";
import { usableRate } from "./fx.mjs";
import { selectBankConfig, publicBankView } from "./bank.mjs";
import { convertMinor, invertRate, toMinor, toStorable } from "./money.mjs";
import { REFERENCE_CURRENCY, isKnownCurrency } from "./currencies.mjs";
import { move } from "./stock.mjs";

export const DEFAULT_INSTRUCTION_VALIDITY_HOURS = 72;
const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function transferRef(orderRef) {
  let s = "";
  for (let i = 0; i < 4; i++) s += REF_ALPHABET[randomInt(REF_ALPHABET.length)];
  return `ML-${orderRef.replace(/^CMD-/, "").replace("-", "")}-${s}`;
}

/** Devises acceptées pour le paiement (Admin) : par défaut toutes les devises actives. */
export function acceptedCurrencies(db) {
  const active = db.prepare("SELECT code FROM currencies WHERE active = 1").all().map((c) => c.code);
  const accepted = getSetting(db, "payments.acceptedCurrencies", null);
  return accepted ? active.filter((c) => accepted.includes(c)) : active;
}

/** Montant indicatif (catalogue) : évolue avec les taux, n'engage rien (§064). */
export function quote(db, refMinor, currency, opts) {
  if (!isKnownCurrency(currency)) throw new CommerceError("DEVISE_INVALIDE", "Devise non prise en charge.");
  const r = usableRate(db, currency, opts);
  return { currency, amountMinor: convertMinor(refMinor, REFERENCE_CURRENCY, r.rate, currency), rate: r };
}

/**
 * Génère les instructions de virement : montant calculé CÔTÉ SERVEUR depuis la commande, taux
 * figé et daté, coordonnées compatibles, référence unique, durée de validité. Les instructions
 * actives précédentes sont remplacées (historique conservé) — jamais modifiées en silence.
 */
export function generateInstructions(db, who, orderId, payCurrency, { now = new Date() } = {}) {
  assertWho(who);
  return tx(db, () => {
    const o = assertOrderAccess(db, who, orderId);
    if (o.status !== "reservee") throw new CommerceError("ETAT_INVALIDE", "Instructions possibles uniquement pour une réservation non payée.", 409);
    if (o.total_ref_minor == null) throw new CommerceError("PRIX_NON_CONFIGURE", "Prix non configuré pour cette commande : contactez La Maison.", 409);
    if (!acceptedCurrencies(db).includes(payCurrency)) throw new CommerceError("DEVISE_NON_ACCEPTEE", "Devise non acceptée.");
    const client = db.prepare("SELECT country FROM clients WHERE id = ?").get(o.client_id);
    const bank = selectBankConfig(db, client?.country || o.destination_country, payCurrency);
    if (!bank) throw new CommerceError("AUCUNE_COORDONNEE", "Aucune coordonnée bancaire n'est disponible pour ce pays et cette devise. Contactez La Maison par Correspondance privée.", 409);
    const rate = usableRate(db, payCurrency, { now });
    const amount = convertMinor(o.total_ref_minor, REFERENCE_CURRENCY, rate.rate, payCurrency);
    const hours = getSetting(db, "payments.instructionValidityHours", DEFAULT_INSTRUCTION_VALIDITY_HOURS);
    db.prepare("UPDATE payment_instructions SET status = 'remplacee' WHERE order_id = ? AND status = 'active'").run(o.id);
    const id = randomUUID();
    const ref = transferRef(o.ref);
    db.prepare(`INSERT INTO payment_instructions (id, order_id, transfer_ref, ref_currency, ref_amount_minor, pay_currency, pay_amount_minor, rate, rate_date, rate_provider, bank_config_id, bank_snapshot_json, generated_at, expires_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, o.id, ref, REFERENCE_CURRENCY, o.total_ref_minor, payCurrency, toStorable(amount), rate.rate, rate.effectiveDate, rate.provider, bank.id, JSON.stringify(publicBankView(bank)), now.toISOString(), new Date(now.getTime() + hours * 3600e3).toISOString());
    audit(db, who.id, "paiement.instructions", "order", o.id, { ref, payCurrency, amount: String(amount), rate: rate.rate, rateDate: rate.effectiveDate });
    return instructionView(db.prepare("SELECT * FROM payment_instructions WHERE id = ?").get(id), now);
  });
}

export function instructionView(row, now = new Date()) {
  const expired = row.status === "active" && new Date(row.expires_at) <= now;
  return {
    id: row.id, transferRef: row.transfer_ref, refCurrency: row.ref_currency, refAmountMinor: row.ref_amount_minor,
    payCurrency: row.pay_currency, payAmountMinor: row.pay_amount_minor, rate: row.rate, rateDate: row.rate_date, rateProvider: row.rate_provider,
    bank: JSON.parse(row.bank_snapshot_json), generatedAt: row.generated_at, expiresAt: row.expires_at,
    status: expired ? "expiree" : row.status,
  };
}

/** Le client (ou son collaborateur) signale un virement : simple déclaration, aucun effet sur le stock. */
export function declareTransfer(db, who, orderId, { amountMinor, currency, note } = {}) {
  assertWho(who);
  return tx(db, () => {
    const o = assertOrderAccess(db, who, orderId);
    if (o.status !== "reservee") throw new CommerceError("ETAT_INVALIDE", "Commande déjà payée ou annulée.", 409);
    const ins = db.prepare("SELECT * FROM payment_instructions WHERE order_id = ? ORDER BY generated_at DESC LIMIT 1").get(o.id);
    const id = randomUUID();
    db.prepare("INSERT INTO payment_declarations (id, order_id, instruction_id, declared_at, declared_by, amount_minor, currency, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(id, o.id, ins?.id || null, nowIso(), who.id, amountMinor == null ? null : Number(amountMinor), currency || ins?.pay_currency || null, String(note || "").slice(0, 600));
    audit(db, who.id, "paiement.declaration", "order", o.id, {});
    return id;
  });
}

/**
 * Rapprochement : Admin enregistre ce qui a RÉELLEMENT été reçu (virement) ou encaissé (espèces).
 * Calcule net, écart et équivalent EUR au taux figé (jamais réévalué plus tard, §054).
 */
export function recordPayment(db, who, input) {
  assertAdmin(who);
  const method = input.method;
  if (!["virement", "especes"].includes(method)) throw new CommerceError("MODE_INVALIDE", "Mode : virement ou espèces.");
  return tx(db, () => {
    const o = assertOrderAccess(db, who, input.orderId);
    if (o.status === "annulee") throw new CommerceError("ETAT_INVALIDE", "Commande annulée.", 409);
    let expectedMinor;
    let expectedCurrency;
    let refRate;
    let refRateDate;
    let instructionId = null;
    if (method === "virement") {
      const ins = input.instructionId
        ? db.prepare("SELECT * FROM payment_instructions WHERE id = ? AND order_id = ?").get(input.instructionId, o.id)
        : db.prepare("SELECT * FROM payment_instructions WHERE order_id = ? ORDER BY generated_at DESC LIMIT 1").get(o.id);
      if (!ins) throw new CommerceError("SANS_INSTRUCTIONS", "Aucune instruction de virement pour cette commande.", 409);
      instructionId = ins.id;
      expectedMinor = BigInt(ins.pay_amount_minor);
      expectedCurrency = ins.pay_currency;
      refRate = ins.rate;
      refRateDate = ins.rate_date;
    } else {
      // Espèces : devise, montant attendu et taux de référence saisis par Admin au moment de l'encaissement.
      expectedCurrency = String(input.currency || "");
      if (!isKnownCurrency(expectedCurrency)) throw new CommerceError("DEVISE_INVALIDE", "Devise invalide.");
      refRate = String(input.refRate || "");
      refRateDate = String(input.refRateDate || "");
      if (!refRate || !/^\d{4}-\d{2}-\d{2}$/.test(refRateDate)) throw new CommerceError("TAUX_OBLIGATOIRE", "Taux de référence et sa date obligatoires.");
      expectedMinor = o.total_ref_minor == null ? BigInt(input.expectedMinor ?? 0) : convertMinor(o.total_ref_minor, REFERENCE_CURRENCY, refRate, expectedCurrency);
    }
    const receivedCurrency = String(input.receivedCurrency || expectedCurrency);
    if (!isKnownCurrency(receivedCurrency)) throw new CommerceError("DEVISE_INVALIDE", "Devise reçue invalide.");
    // Montant saisi (« 217660 », « 1234,50 ») converti avec les décimales de la devise RÉELLEMENT reçue,
    // connue seulement ici (instruction ou saisie) : jamais avec celles d'une devise supposée.
    const received = input.received != null && input.received !== "" ? toMinor(input.received, receivedCurrency) : BigInt(input.receivedMinor ?? -1);
    if (received < 0n) throw new CommerceError("MONTANT_INVALIDE", "Montant reçu invalide.");
    const fees = input.fees != null && input.fees !== "" ? toMinor(input.fees, receivedCurrency) : BigInt(input.feesMinor ?? 0);
    if (fees < 0n || fees > received) throw new CommerceError("FRAIS_INVALIDES", "Frais invalides.");
    const net = received - fees;
    // Écart calculé dans la devise attendue. Si la devise reçue diffère, l'écart n'est pas déduit
    // automatiquement : il exige une décision Admin (taux bancaire réel connu ou non).
    const gap = receivedCurrency === expectedCurrency ? net - expectedMinor : null;
    const eur = receivedCurrency === REFERENCE_CURRENCY ? net
      : receivedCurrency === expectedCurrency ? convertMinor(net, receivedCurrency, invertRate(input.bankRate || refRate, 12), REFERENCE_CURRENCY)
      : null;
    if (!/^\d{4}-\d{2}-\d{2}/.test(String(input.receivedAt || ""))) throw new CommerceError("DATE_OBLIGATOIRE", "Date de réception obligatoire.");
    const id = randomUUID();
    db.prepare(`INSERT INTO payments (id, order_id, method, instruction_id, expected_minor, expected_currency, received_minor, received_currency, fees_minor, net_minor, gap_minor, ref_rate, ref_rate_date, bank_rate, eur_equivalent_minor, received_at, bank_reference, country, city, internal_ref, notes, recorded_at, recorded_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, o.id, method, instructionId, toStorable(expectedMinor), expectedCurrency, toStorable(received), receivedCurrency, toStorable(fees), toStorable(net), gap == null ? toStorable(0n) : toStorable(gap), refRate, refRateDate, input.bankRate ? String(input.bankRate) : null, eur == null ? null : toStorable(eur), String(input.receivedAt), String(input.bankReference || "").slice(0, 120), input.country || null, input.city || null, String(input.internalRef || "").slice(0, 120), String(input.notes || "").slice(0, 2000), nowIso(), who.id);
    audit(db, who.id, `paiement.enregistrer.${method}`, "order", o.id, { payment: id, received: String(received), currency: receivedCurrency, gap: gap == null ? "devise différente" : String(gap) });
    return { id, expectedMinor, netMinor: net, gapMinor: gap, eurEquivalentMinor: eur, complete: gap != null && gap >= 0n };
  });
}

/**
 * Confirmation du paiement (Admin uniquement, §067) — IDEMPOTENTE :
 *   - un paiement incomplet n'est jamais confirmé automatiquement ; une confirmation malgré
 *     l'écart exige un motif (décision manuelle autorisée et historisée) ;
 *   - une seconde confirmation ne refait AUCUN mouvement ;
 *   - transfert RÉSERVÉS → VENDUS, la commande devient disponible pour la préparation.
 */
export function confirmPayment(db, who, paymentId, { overrideReason } = {}) {
  assertAdmin(who);
  return tx(db, () => {
    const p = db.prepare("SELECT * FROM payments WHERE id = ?").get(String(paymentId));
    if (!p) throw new CommerceError("INCONNU", "Paiement inconnu.", 404);
    const o = db.prepare("SELECT * FROM orders WHERE id = ?").get(p.order_id);
    if (p.status === "confirme" || o.status === "payee") return { already: true, orderRef: o.ref };
    if (o.status !== "reservee") throw new CommerceError("ETAT_INVALIDE", "Commande annulée : confirmation impossible.", 409);
    const incomplete = p.received_currency !== p.expected_currency || p.gap_minor < 0;
    if (incomplete && !String(overrideReason || "").trim()) throw new CommerceError("PAIEMENT_INCOMPLET", "Montant reçu inférieur au montant attendu (ou devise différente) : confirmation manuelle motivée requise.", 409);
    const done = db.prepare("UPDATE orders SET status = 'payee', paid_at = ? WHERE id = ? AND status = 'reservee'").run(nowIso(), o.id);
    if (done.changes !== 1) return { already: true, orderRef: o.ref };
    db.prepare("UPDATE payments SET status = 'confirme', confirmed_at = ?, confirmed_by = ?, override_reason = ? WHERE id = ?").run(nowIso(), who.id, incomplete ? String(overrideReason).slice(0, 600) : null, p.id);
    for (const l of db.prepare("SELECT * FROM order_lines WHERE order_id = ?").all(o.id)) {
      move(db, who, l.stock_item_id, "vente", l.qty, { reserved: -l.qty, sold: l.qty }, { reference: o.ref });
    }
    audit(db, who.id, "paiement.confirmer", "order", o.id, { payment: p.id, override: incomplete });
    return { already: false, orderRef: o.ref };
  });
}

/** Vente directe payée (ex. espèces lors d'un déplacement) : réservation + encaissement + confirmation, en une transaction. */
export function sellDirectCash(db, who, { reserveFn, payment }) {
  assertAdmin(who);
  return tx(db, () => {
    const orderId = reserveFn();
    const rec = recordPayment(db, who, { ...payment, method: "especes", orderId });
    const res = confirmPayment(db, who, rec.id, { overrideReason: payment.overrideReason });
    return { orderId, paymentId: rec.id, ...res };
  });
}
