// V9 §032 — façade du Suivi de production : une seule liste d'actions, chaque action appelant le
// service métier qui vérifie lui-même les permissions (le rôle vient de la session serveur).
//
// Actions sensibles (§063, §079) : modification bancaire, saisie manuelle de taux, ajout de devise,
// paramètres → mot de passe Admin redemandé (en attendant la réauthentification forte SEC-04).

import { openCommerceDb, audit, getSetting, setSetting, nowIso, varietyLabelOf, CommerceError } from "./db.mjs";
import { recordLoss, correctStock, listStock, movements } from "./stock.mjs";
import { createActor, createClient, addWaitlist, addPrereservation, convertPrereservation, reserve, cancelReservation, orderDetail, createShipment, advanceShipment, recordReturn, decideReturn } from "./orders.mjs";
import { refreshRates, refreshIfDue, getRate, rateHistory, recordManualRate, activeProviders, PROVIDERS, DEFAULT_MAX_AGE_HOURS } from "./fx.mjs";
import { saveBankConfig, listBankConfigs, mask } from "./bank.mjs";
import { generateInstructions, recordPayment, confirmPayment, acceptedCurrencies, DEFAULT_INSTRUCTION_VALIDITY_HOURS } from "./payments.mjs";
import { dashboard, byCountry, forecast } from "./stats.mjs";
import { commercialReport, actorsReport, actorReport, clientsReport, clientReport, harvestReport } from "./reports.mjs";
import { readStore } from "../gestion/store.mjs";
import { invertRate, toMinor, formatMinor } from "./money.mjs";
import { registerCurrency, REFERENCE_CURRENCY } from "./currencies.mjs";
import { assertAdmin } from "./permissions.mjs";
import { inviteAccount, blockAccount, revokeSessions, listAccounts, spacesOpen, setSpacesOpen, cancelTokens } from "../accounts/accounts.mjs";
import { mailReady, sendActivation } from "../accounts/mail.mjs";
import { autoSyncFromGestion, reconciliation, createItemFromGestion, openingChecks } from "./gestionLink.mjs";

export const STEP_UP_ACTIONS = new Set(["bank.save", "fx.manual", "currency.add", "currency.toggle", "settings.set", "conditions.validate", "account.invite", "account.block", "accounts.open"]);

// V9 §006 de la directive de déploiement (14/12/2026) — verrou des opérations commerciales réelles.
// Tant que le stock commercial n'est pas alimenté par les récoltes de la Gestion (source de vérité
// des quantités), les opérations qui modifient le stock, les commandes ou les paiements sont
// refusées CÔTÉ SERVEUR. Admin l'ouvre explicitement (mot de passe redemandé, opération journalisée).
export const OPERATIONS_SETTING = "commerce.operationsOuvertes";
// La création d'articles depuis la Gestion et la synchronisation restent possibles verrou fermé :
// ce sont des préparations cohérentes par construction (bocaux contrôlés), pas des opérations.
export const LOCKED_ACTIONS = new Set([
  "stock.loss", "stock.correct", "prereservation.convert", "order.reserve", "order.cancel",
  "instructions.generate", "payment.record", "payment.confirm", "shipment.create", "shipment.advance",
  "return.record", "return.decide",
]);
export function operationsOpen(db) {
  return getSetting(db, OPERATIONS_SETTING, false) === true;
}

const num = (v) => (v === "" || v == null ? undefined : Number(v));

function currencyTable(db, now = new Date()) {
  return db.prepare("SELECT * FROM currencies ORDER BY CASE code WHEN 'EUR' THEN 0 ELSE 1 END, code").all().map((c) => {
    const r = getRate(db, c.code, { now });
    return {
      code: c.code, name: c.name, decimals: c.decimals, active: !!c.active, territories: JSON.parse(c.territories_json),
      rate: r.rate || null, inverse: r.rate ? invertRate(r.rate, 6) : null, effectiveDate: r.effectiveDate || null, effectiveTime: r.effectiveTime || null,
      provider: r.providerLabel || (c.code === REFERENCE_CURRENCY ? "Référence" : null), fetchedAt: r.fetchedAt || null, status: r.status, label: r.label,
      attribution: r.attribution || null,
    };
  });
}

export function view(name, who, params = {}) {
  const db = openCommerceDb();
  assertAdmin(who);
  switch (name) {
    case "dashboard": return dashboard(db, who);
    case "stock": return listStock(db);
    case "mouvements": return movements(db, String(params.item || ""));
    // §043 : détail cliquable d'un indicateur de stock (réservés, vendus) — qui, où, combien, quel état.
    case "stock-detail": {
      const status = params.statut === "vendus" ? "payee" : "reservee";
      return db.prepare(`SELECT o.id order_id, o.ref, o.created_at, o.status, o.destination_country, l.id line_id, l.qty - l.returned_qty qty, l.shipped_qty, l.delivered_qty,
          c.last_name, c.first_name, c.email, c.country, c.shipping_address, a.last_name actor_name, a.kind actor_kind,
          (SELECT status FROM payment_instructions i WHERE i.order_id = o.id ORDER BY generated_at DESC LIMIT 1) instruction_status,
          (SELECT COUNT(*) FROM payment_declarations d WHERE d.order_id = o.id) declarations
        FROM order_lines l JOIN orders o ON o.id = l.order_id JOIN clients c ON c.id = o.client_id LEFT JOIN actors a ON a.id = o.via_actor_id
        WHERE l.stock_item_id = ? AND o.status = ? ORDER BY o.created_at DESC`).all(String(params.item || ""), status);
    }
    case "pays": return byCountry(db, who);
    case "previsions": return forecast(db, who);
    // V10-04 : rapports de GESTION (lecture seule).
    case "rapport-recoltes": return harvestReport(db, who, readStore("real"));
    case "rapport-commercial": return commercialReport(db, who, params);
    case "rapport-acteurs": return actorsReport(db, who, params.categorie);
    case "rapport-acteur": return actorReport(db, who, params.id);
    case "rapport-clients": return clientsReport(db, who);
    case "rapport-client": return clientReport(db, who, params.id);
    case "devises": {
      const lastFetches = db.prepare("SELECT provider, at, ok, detail FROM fx_fetches ORDER BY id DESC LIMIT 10").all();
      return { currencies: currencyTable(db), providers: activeProviders(db).map((p) => ({ id: p, label: PROVIDERS[p].label, attribution: PROVIDERS[p].attribution })), lastFetches, maxAgeHours: getSetting(db, "fx.maxAgeHours", DEFAULT_MAX_AGE_HOURS) };
    }
    case "historique-taux": return rateHistory(db, String(params.devise || ""));
    case "banques": return listBankConfigs(db, who).map((b) => ({ ...b, ibanMasked: mask(b.iban), accountMasked: mask(b.account_number), iban: undefined, account_number: undefined }));
    case "acteurs": return db.prepare("SELECT id, kind, last_name, first_name, email, phone, country, city, lang, status, created_at FROM actors ORDER BY kind, last_name").all();
    case "clients": return db.prepare(`SELECT c.*, a.last_name actor_name, a.kind actor_kind,
        (SELECT COUNT(*) FROM orders o WHERE o.client_id = c.id) orders
        FROM clients c LEFT JOIN actors a ON a.id = c.owner_actor_id ORDER BY c.created_at DESC LIMIT 500`).all();
    case "commandes": return db.prepare(`SELECT o.*, c.last_name, c.first_name, c.email, c.country client_country, a.last_name actor_name,
        (SELECT SUM(qty) FROM order_lines l WHERE l.order_id = o.id) qty
        FROM orders o JOIN clients c ON c.id = o.client_id LEFT JOIN actors a ON a.id = o.via_actor_id ORDER BY o.created_at DESC LIMIT 500`).all();
    case "commande": return { ...orderDetail(db, who, String(params.id || "")), instructions: db.prepare("SELECT * FROM payment_instructions WHERE order_id = ? ORDER BY generated_at DESC").all(String(params.id || "")), payments: db.prepare("SELECT * FROM payments WHERE order_id = ? ORDER BY recorded_at DESC").all(String(params.id || "")), declarations: db.prepare("SELECT * FROM payment_declarations WHERE order_id = ? ORDER BY declared_at DESC").all(String(params.id || "")) };
    case "attente": return db.prepare("SELECT w.*, c.last_name, c.first_name FROM waitlist w JOIN clients c ON c.id = w.client_id ORDER BY w.created_at DESC").all().map((r) => ({ ...r, variety_label: varietyLabelOf(db, r.variety_key) }));
    case "prereservations": return db.prepare("SELECT p.*, c.last_name, c.first_name, c.country FROM prereservations p JOIN clients c ON c.id = p.client_id ORDER BY p.created_at DESC").all().map((r) => ({ ...r, variety_label: varietyLabelOf(db, r.variety_key) }));
    case "expeditions": return db.prepare("SELECT s.*, c.last_name client_name, a.last_name actor_name, (SELECT SUM(qty) FROM shipment_lines sl WHERE sl.shipment_id = s.id) qty FROM shipments s LEFT JOIN clients c ON c.id = s.recipient_client_id LEFT JOIN actors a ON a.id = s.recipient_actor_id ORDER BY s.created_at DESC").all();
    case "retours": return db.prepare("SELECT r.*, o.ref, s.variety_label FROM returns r JOIN order_lines l ON l.id = r.order_line_id JOIN orders o ON o.id = l.order_id JOIN stock_items s ON s.id = l.stock_item_id ORDER BY r.created_at DESC").all();
    case "etat": return { operationsOpen: operationsOpen(db) };
    case "comptes": return { open: spacesOpen(db), mailReady: mailReady(), accounts: listAccounts(db, who) };
    case "gestion": return reconciliation(db);
    case "ouverture": return openingChecks(db);
    case "parametres": return { operationsOpen: operationsOpen(db), acceptedCurrencies: acceptedCurrencies(db), instructionValidityHours: getSetting(db, "payments.instructionValidityHours", DEFAULT_INSTRUCTION_VALIDITY_HOURS), maxAgeHours: getSetting(db, "fx.maxAgeHours", DEFAULT_MAX_AGE_HOURS) };
    case "journal": return db.prepare("SELECT * FROM audit ORDER BY id DESC LIMIT 300").all();
    default: throw new CommerceError("VUE_INCONNUE", "Vue inconnue.", 404);
  }
}

export async function action(name, who, p = {}, { origin } = {}) {
  const db = openCommerceDb();
  assertAdmin(who);
  if (LOCKED_ACTIONS.has(name) && !operationsOpen(db)) {
    throw new CommerceError("OPERATIONS_FERMEES", "Opérations commerciales non ouvertes : le stock n'est pas encore relié aux récoltes de la Gestion. Ouverture dans Paramètres.", 423);
  }
  switch (name) {
    // V9-03 : plus de saisie manuelle des quantités (aucune double saisie) ; les articles se créent
    // depuis les lignes de récolte de la Gestion, selon une composition en bocaux.
    case "stock.create": throw new CommerceError("SAISIE_MANUELLE_DESACTIVEE", "Les articles se créent depuis les récoltes de la Gestion (composition en bocaux).", 410);
    // Relecture de la Gestion AVANT d'engager des bocaux : une quantité réduite depuis la dernière
    // synchronisation ne doit jamais être commercialisée. Gestion illisible : création refusée.
    case "stock.createFromGestion": await freshGestion(); return { id: createItemFromGestion(db, who, { ...p, total: num(p.total), unitPriceMinor: p.unitPrice ? Number(toMinor(p.unitPrice, "EUR")) : null, compositions: (p.compositions || []).map((c) => ({ lineId: c.lineId, jarsPerUnit: num(c.jarsPerUnit) })) }) };
    case "gestion.sync": return await autoSyncFromGestion({ force: true, who });
    case "conditions.validate": {
      setSetting(db, "commerce.conditionsValidees", p.value === true, who.id);
      audit(db, who.id, "conditions.validation", "setting", "commerce.conditionsValidees", { value: p.value === true });
      return { ok: true };
    }
    case "stock.loss": return recordLoss(db, who, p.itemId, num(p.qty), p.reason);
    case "stock.correct": if (num(p.delta) > 0) await freshGestion(); return correctStock(db, who, p.itemId, num(p.delta), p.reason);
    // V9-05 — comptes individuels. Le lien d'activation part par e-mail : il n'est jamais renvoyé ici.
    case "accounts.open":
      if (p.value === true && !mailReady()) throw new CommerceError("EMAIL_NON_CONFIGURE", "Envoi d'e-mails non configuré : les codes de connexion ne pourraient pas partir.", 409);
      return setSpacesOpen(db, who, p.value === true);
    case "account.invite": {
      if (!spacesOpen(db)) throw new CommerceError("ESPACES_FERMES", "Les espaces individuels sont fermés : ouvrez-les avant d'inviter.", 409);
      const inv = inviteAccount(db, who, p);
      try { await sendActivation(inv, origin); } catch (e) {
        console.error("[comptes] envoi de l'invitation en échec :", e?.code || e?.responseCode || "erreur");
        cancelTokens(db, inv.accountId);
        throw new CommerceError("ENVOI_IMPOSSIBLE", "L'invitation n'a pas pu être envoyée : le lien a été annulé. Réessayez.", 502);
      }
      return { id: inv.accountId, sent: true };
    }
    case "account.block": return blockAccount(db, who, p.accountId, p.blocked === true);
    case "account.revoke": return revokeSessions(db, who, p.accountId);
    case "actor.create": return { id: createActor(db, who, p) };
    case "client.create": return { id: createClient(db, who, p, { acceptDuplicate: p.acceptDuplicate === true }) };
    case "waitlist.add": return { id: addWaitlist(db, who, { ...p, qty: num(p.qty) }) };
    case "prereservation.add": return { id: addPrereservation(db, who, { ...p, qty: num(p.qty) }) };
    case "prereservation.convert": return { orderId: convertPrereservation(db, who, p.id, p.stockItemId, num(p.qty)) };
    case "order.reserve": return { id: reserve(db, who, { clientId: p.clientId, destinationCountry: p.destinationCountry, notes: p.notes, lines: (p.lines || []).map((l) => ({ stockItemId: l.stockItemId, qty: num(l.qty) })) }) };
    case "order.cancel": return cancelReservation(db, who, p.orderId, p.reason);
    case "instructions.generate": return generateInstructions(db, who, p.orderId, p.currency);
    // Montants transmis en chaîne décimale : convertis par recordPayment avec la devise réellement reçue.
    case "payment.record": return stringify(recordPayment(db, who, { ...p, receivedMinor: undefined, feesMinor: undefined, receivedCurrency: p.receivedCurrency ? String(p.receivedCurrency).toUpperCase() : undefined }));
    case "payment.confirm": return confirmPayment(db, who, p.paymentId, { overrideReason: p.overrideReason });
    case "shipment.create": return { id: createShipment(db, who, { ...p, lines: (p.lines || []).map((l) => ({ orderLineId: l.orderLineId, qty: num(l.qty) })) }) };
    case "shipment.advance": return advanceShipment(db, who, p.id, p.status, p);
    case "return.record": return { id: recordReturn(db, who, { ...p, qty: num(p.qty) }) };
    case "return.decide": return decideReturn(db, who, p.id, p.reintegrate === true, p.reason);
    case "bank.save": return { id: saveBankConfig(db, who, { ...p, priority: num(p.priority) }) };
    case "fx.refresh": {
      const out = [];
      for (const id of activeProviders(db)) out.push(await refreshRates(db, id));
      audit(db, who.id, "change.actualiser", "fx", "", { results: out.map((r) => ({ provider: r.provider, ok: r.ok })) });
      return out;
    }
    case "fx.manual": return recordManualRate(db, who, p);
    case "currency.add": {
      const code = String(p.code || "").toUpperCase();
      const dec = num(p.decimals);
      registerCurrency(code, dec);
      db.prepare("INSERT INTO currencies (code, decimals, name, territories_json, active, added_at, added_by) VALUES (?, ?, ?, ?, 1, ?, ?)").run(code, dec, String(p.name || code).slice(0, 80), JSON.stringify((p.territories || []).slice(0, 20)), nowIso(), who.id);
      audit(db, who.id, "devise.ajouter", "currency", code, { decimals: dec });
      return { code };
    }
    case "currency.toggle": {
      if (p.code === REFERENCE_CURRENCY) throw new CommerceError("REFERENCE", "La devise de référence reste active.");
      db.prepare("UPDATE currencies SET active = ? WHERE code = ?").run(p.active ? 1 : 0, String(p.code));
      audit(db, who.id, "devise.activation", "currency", String(p.code), { active: !!p.active });
      return { ok: true };
    }
    case "settings.set": {
      const allowed = { "payments.instructionValidityHours": (v) => Number.isInteger(v) && v >= 1 && v <= 720, "fx.maxAgeHours": (v) => Number.isInteger(v) && v >= 24 && v <= 720, "payments.acceptedCurrencies": (v) => Array.isArray(v) && v.every((c) => /^[A-Z]{3}$/.test(c)), [OPERATIONS_SETTING]: (v) => typeof v === "boolean" };
      if (!allowed[p.key] || !allowed[p.key](p.value)) throw new CommerceError("PARAMETRE_INVALIDE", "Paramètre invalide.");
      if (p.key === OPERATIONS_SETTING && p.value === true) {
        // Le mot de passe ne suffit pas : toutes les conditions techniques doivent être remplies.
        const oc = openingChecks(db);
        if (!oc.ready) throw Object.assign(new CommerceError("CONDITIONS_NON_REMPLIES", `Ouverture impossible : ${oc.checks.filter((c) => !c.ok).map((c) => c.label).join(" ; ")}.`, 409), { checks: oc.checks });
      }
      setSetting(db, p.key, p.value, who.id);
      audit(db, who.id, "parametre.modifier", "setting", p.key, { value: p.value });
      return { ok: true };
    }
    default: throw new CommerceError("ACTION_INCONNUE", "Action inconnue.", 404);
  }
}

async function freshGestion() {
  try { await autoSyncFromGestion(); } catch (e) {
    console.error("[suivi-production] Gestion illisible :", e?.message || e);
    throw new CommerceError("GESTION_INDISPONIBLE", "La Gestion n'a pas pu être relue : aucune unité n'est créée. Réessayez, puis vérifiez la synchronisation.", 503);
  }
}

/** V9-03 : synchronisation automatique depuis la Gestion quand son fichier a changé. */
export async function autoSync() {
  try { return await autoSyncFromGestion(); } catch (e) { console.error("[suivi-production] synchronisation Gestion :", e?.message || e); return null; }
}

/** Actualisation quotidienne automatique (§058), déclenchée au plus toutes les 6 h par la consultation. */
export async function autoRefresh() {
  try { return await refreshIfDue(openCommerceDb()); } catch { return []; }
}

function stringify(o) {
  return JSON.parse(JSON.stringify(o, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));
}

export { formatMinor };
