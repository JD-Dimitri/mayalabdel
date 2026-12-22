// Service métier du module de gestion — SEUL point d'écriture des données
// récoltes / variétés / séries / codes clients / analyses. Les routes API et
// l'interface ne manipulent jamais le JSON directement.
//
// Modèle (voir docs/GESTION_RECOLTES_CODES.md) :
//   Année ─< Récolte ─< Ligne de production (variété × type × poids)
//                         └─< Série ─< Produit individuel (référence commerciale)
//   Code client  -> périmètre : récolte | ligne | série | produit
//   Document     -> liens explicites vers récolte(+variété) | ligne | série | produit
//
// Règles non négociables :
//  - une référence attribuée ne change JAMAIS silencieusement ;
//  - un produit distribué n'est jamais renuméroté ;
//  - un code utilisé n'est jamais supprimé : il est révoqué (historique) ;
//  - aucun code secret en clair n'est stocké ni journalisé ;
//  - aucun document n'est associé automatiquement à un périmètre.

import { randomUUID } from "node:crypto";
import { resetInformation } from "./reset.mjs";
import { writeFileSync, mkdirSync, existsSync, readFileSync, unlinkSync, renameSync, copyFileSync } from "node:fs";
import { join, basename } from "node:path";
import { withStore, readStore, dataDir, verifiedBackup } from "./store.mjs";
import { durationMinutes, productionStats, harvestTotal, varietyTotal } from "./calc.mjs";
import { validateTemplate, formatReference, findCollisions } from "./referenceFormat.mjs";
import { suggestColor, colorByKey, autoVarietyCode, normalizeName, COLORS } from "./varietyColors.mjs";
import { analysePoint, checkPoint } from "./terrain.mjs";
import { cleanApiary, publicApiary, RELIEFS } from "./apiary.mjs";
import { saveHive as saveHiveRaw, deleteHive as deleteHiveRaw, setHarvestHives as setHarvestHivesRaw, hivesOf, HiveError } from "./hives.mjs";
import { cleanResults } from "./eurofinsExtract.mjs";
import { generateClientCode, hashClientCode, codeHint, sameHash, sanitizeFormat, normalizeClientCode } from "./clientCodes.mjs";
import { generateOtp, generateSmsOtp, normalizeOtp, OTP_PATTERN, SMS_OTP_PATTERN, hashOtp, sameOtp, normalizeEmail, emailKey, phoneKey, maskEmail, OTP_TTL_MS, OTP_MAX_ATTEMPTS, OTP_RESEND_MS, OTP_MAX_SENDS_PER_HOUR } from "./otp.mjs";
import { normalizePhone, maskPhone } from "./phone.mjs";
import { smsReady } from "../sms/index.mjs";
import { isValidEmail } from "../recipients.js";

export class GestionError extends Error {
  constructor(message, status = 422) {
    super(message);
    this.status = status;
  }
}

const MAX_AUDIT = 5000;
const MAX_PDF_BYTES = 25 * 1024 * 1024;
const now = () => new Date().toISOString();

export function docsDir() {
  return process.env.GESTION_DOCS_DIR || join(process.cwd(), "private", "eurofins-docs");
}

// ── Validation des entrées ────────────────────────────────────────────────
function str(value, max = 300) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
}
function intOrNull(value, { min = 0, max = 1e7 } = {}) {
  if (value === "" || value === null || value === undefined) return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new GestionError(`Valeur entière attendue entre ${min} et ${max}.`);
  return n;
}
function numOrNull(value, { min = -1e9, max = 1e9 } = {}) {
  if (value === "" || value === null || value === undefined) return null;
  const n = typeof value === "string" ? Number(value.replace(",", ".")) : Number(value);
  if (!Number.isFinite(n) || n < min || n > max) throw new GestionError(`Valeur numérique attendue entre ${min} et ${max}.`);
  return n;
}
function dateOrEmpty(value) {
  const s = str(value, 10);
  if (!s) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) throw new GestionError("Date attendue au format AAAA-MM-JJ.");
  return s;
}
function timeOrEmpty(value) {
  const s = str(value, 5);
  if (!s) return "";
  if (!/^\d{2}:\d{2}$/.test(s)) throw new GestionError("Horaire attendu au format HH:MM.");
  return s;
}
function need(entity, label) {
  if (!entity) throw new GestionError(`${label} introuvable.`, 404);
  return entity;
}
function audit(store, actor, action, target, details = "") {
  store.audit.push({ id: randomUUID(), at: now(), actor: str(actor, 60) || "admin", action, target: str(target, 200), result: "ok", details: str(details, 500) });
  if (store.audit.length > MAX_AUDIT) store.audit.splice(0, store.audit.length - MAX_AUDIT);
}

// ── Lecture ───────────────────────────────────────────────────────────────
const find = (list, id) => list.find((x) => x.id === id) || null;

function linesOf(store, harvestId) {
  return store.lines.filter((l) => l.harvestId === harvestId);
}

function activeSeries(store) {
  return store.series.filter((s) => s.status !== "remplacee");
}

function seriesInstances(store, seriesId) {
  return store.instances.filter((i) => i.seriesId === seriesId);
}

/** Chemins (récolte, variété, ligne, série, produit) couverts par un périmètre. */
function pathsForScope(store, scopeType, scopeId) {
  const pathOfInstance = (inst) => {
    const s = find(store.series, inst.seriesId);
    return s && { harvestId: s.harvestId, varietyId: s.varietyId, lineId: s.lineId, seriesId: s.id, instanceId: inst.id };
  };
  const pathsOfSeries = (s) => {
    const inst = seriesInstances(store, s.id).filter((i) => i.status !== "annule");
    return inst.length
      ? inst.map(pathOfInstance)
      : [{ harvestId: s.harvestId, varietyId: s.varietyId, lineId: s.lineId, seriesId: s.id, instanceId: null }];
  };
  const pathsOfLine = (l) => {
    const ss = activeSeries(store).filter((s) => s.lineId === l.id);
    return ss.length
      ? ss.flatMap(pathsOfSeries)
      : [{ harvestId: l.harvestId, varietyId: l.varietyId, lineId: l.id, seriesId: null, instanceId: null }];
  };
  if (scopeType === "instance") {
    const inst = find(store.instances, scopeId);
    return inst ? [pathOfInstance(inst)].filter(Boolean) : [];
  }
  if (scopeType === "series") {
    const s = find(store.series, scopeId);
    return s ? pathsOfSeries(s) : [];
  }
  if (scopeType === "line") {
    const l = find(store.lines, scopeId);
    return l ? pathsOfLine(l) : [];
  }
  if (scopeType === "harvest") {
    const h = find(store.harvests, scopeId);
    if (!h) return [];
    const ls = linesOf(store, h.id);
    return ls.length ? ls.flatMap(pathsOfLine) : [{ harvestId: h.id, varietyId: null, lineId: null, seriesId: null, instanceId: null }];
  }
  return [];
}

function linkMatchesPath(link, p) {
  if (!p) return false;
  switch (link.scopeType) {
    case "instance": return p.instanceId === link.scopeId;
    case "series": return p.seriesId === link.scopeId;
    case "line": return p.lineId === link.scopeId;
    case "harvest": return p.harvestId === link.scopeId && (!link.varietyId || link.varietyId === p.varietyId);
    default: return false;
  }
}

/** Documents ACTIFS autorisés pour un périmètre de code. */
export function documentsForScope(store, scopeType, scopeId) {
  const paths = pathsForScope(store, scopeType, scopeId);
  const ids = new Set();
  for (const link of store.documentLinks) {
    if (paths.some((p) => linkMatchesPath(link, p))) ids.add(link.documentId);
  }
  return store.documents.filter((d) => ids.has(d.id) && d.status === "actif");
}

function scopeLabel(store, scopeType, scopeId) {
  if (scopeType === "instance") return find(store.instances, scopeId)?.commercialReference || "produit";
  if (scopeType === "series") {
    const s = find(store.series, scopeId);
    return s ? `série ${s.snapshot.varietyCode} ${s.snapshot.year} R${s.snapshot.harvestNumber}` : "série";
  }
  if (scopeType === "line") {
    const l = find(store.lines, scopeId);
    const v = l && find(store.varieties, l.varietyId);
    return l ? `ligne ${v?.code || "?"} ${l.productType || ""}`.trim() : "ligne";
  }
  if (scopeType === "harvest") {
    const h = find(store.harvests, scopeId);
    const y = h && find(store.years, h.yearId);
    return h ? `récolte ${y?.year || "?"} R${h.number}` : "récolte";
  }
  return scopeType;
}

function seriesDrift(store, s) {
  const lines = linesOf(store, s.harvestId);
  const vt = varietyTotal(lines, s.varietyId);
  const ht = harvestTotal(lines);
  return vt !== s.snapshot.varietyTotal || ht !== s.snapshot.harvestTotal;
}

/**
 * Vue complète pour l'interface, SANS aucune empreinte de code secret.
 */
export function snapshot(dataset) {
  const store = readStore(dataset);
  normalizeVarietyColors(store);
  const yearStats = store.years.map((y) => {
    const hs = store.harvests.filter((h) => h.yearId === y.id);
    const hIds = new Set(hs.map((h) => h.id));
    const ls = store.lines.filter((l) => hIds.has(l.harvestId));
    const ss = store.series.filter((s) => hIds.has(s.harvestId));
    const sIds = new Set(ss.map((s) => s.id));
    const instIds = new Set(store.instances.filter((i) => sIds.has(i.seriesId)).map((i) => i.id));
    const lIds = new Set(ls.map((l) => l.id));
    const inYear = (c) =>
      (c.scopeType === "harvest" && hIds.has(c.scopeId)) ||
      (c.scopeType === "line" && lIds.has(c.scopeId)) ||
      (c.scopeType === "series" && sIds.has(c.scopeId)) ||
      (c.scopeType === "instance" && instIds.has(c.scopeId));
    const codes = store.clientCodes.filter(inYear);
    const docIds = new Set(store.documentLinks.filter((l) => inYear(l)).map((l) => l.documentId));
    const stats = productionStats(ls, store.varieties);
    const raw = hs.reduce((sum, h) => sum + (Number.isFinite(h.production?.rawHoneyKg) ? h.production.rawHoneyKg : 0), 0);
    return {
      yearId: y.id,
      harvestCount: hs.length,
      varietyCount: new Set(ls.filter((l) => l.quantity > 0).map((l) => l.varietyId)).size,
      productCount: stats.totalCount,
      packagedMassG: stats.totalMassG,
      rawHoneyKg: raw,
      codeCount: codes.length,
      codesUsed: codes.filter((c) => c.usageCount > 0).length,
      documentCount: docIds.size,
    };
  });
  const harvestStats = store.harvests.map((h) => ({ harvestId: h.id, ...productionStats(linesOf(store, h.id), store.varieties) }));
  const series = store.series.map((s) => {
    const inst = seriesInstances(store, s.id);
    const instIds = new Set(inst.map((i) => i.id));
    const codes = store.clientCodes.filter((c) => (c.scopeType === "series" && c.scopeId === s.id) || (c.scopeType === "instance" && instIds.has(c.scopeId)));
    return {
      ...s,
      drift: s.status !== "remplacee" && seriesDrift(store, s),
      instanceCount: inst.length,
      distributedCount: inst.filter((i) => i.status === "distribue").length,
      references: inst.filter((i) => i.status !== "annule").sort((a, b) => a.serial - b.serial).map((i) => i.commercialReference),
      codeCount: codes.length,
      activeCodeCount: codes.filter((c) => c.status === "active").length,
      documentCount: documentsForScope(store, "series", s.id).length,
    };
  });
  return {
    dataset,
    settings: store.settings,
    years: store.years,
    varieties: store.varieties.map((v) => ({ ...v, used: store.series.some((s) => s.varietyId === v.id) })),
    harvests: store.harvests,
    lines: store.lines,
    series,
    documents: store.documents.map((d) => ({ ...d, links: store.documentLinks.filter((l) => l.documentId === d.id) })),
    clientCodes: store.clientCodes.map(({ codeHash, ...rest }) => ({ ...rest, scopeLabel: scopeLabel(store, rest.scopeType, rest.scopeId) })),
    audit: store.audit.slice(-500).reverse(),
    yearStats,
    colorPalette: COLORS,
    weatherReadings: (store.weatherReadings || []).slice(0, 200),
    harvestSites: store.harvestSites || [],
    // V9.1-04 : ruches GPSR (coordonnées exactes, vue Admin uniquement).
    hives: hivesOf(store),
    fiches: store.fiches || [],
    observations: store.observations || [],
    clientSpace: spaceOf(store),
    harvestStats,
    // V5.1 : fournisseur de SMS opérationnel ? (jamais de clé ni de configuration exposée)
    smsReady: smsReady(),
  };
}

/** Produits individuels d'une série + codes + documents (modale des codes). */
export function seriesDetail(dataset, seriesId) {
  const store = readStore(dataset);
  const s = need(find(store.series, seriesId), "Série");
  const inst = seriesInstances(store, s.id).sort((a, b) => a.serial - b.serial);
  const seriesCodes = store.clientCodes.filter((c) => c.scopeType === "series" && c.scopeId === s.id);
  const v = find(store.varieties, s.varietyId);
  const h = find(store.harvests, s.harvestId);
  const y = h && find(store.years, h.yearId);
  return {
    series: { ...s, drift: s.status !== "remplacee" && seriesDrift(store, s) },
    variety: v ? { name: v.name, code: v.code, scientificName: v.scientificName || "", color: v.color, colorCode: v.colorCode || "" } : null,
    harvest: h ? { number: h.number, year: y?.year } : null,
    seriesCodes: seriesCodes.map(({ codeHash, ...rest }) => rest),
    otpEnabled: Boolean(store.settings.clientOtp),
    smsReady: smsReady(),
    preassociation: store.settings.clientPreassociation !== false,
    instances: inst.map((i) => {
      const codes = store.clientCodes.filter((c) => c.scopeType === "instance" && c.scopeId === i.id);
      const a = i.attribution;
      return {
        ...i,
        // V5 §22/§27/§30 : état calculé et attribution (jamais l'empreinte de l'adresse).
        state: instanceState(i, Date.now(), store),
        // V5.1 §04 : contacts partiellement masqués, dates des deux vérifications.
        attribution: a ? { status: a.status, clientId: a.clientId || null, email: maskEmail(a.email), phone: a.phone ? maskPhone(a.phone) : "", emailVerifiedAt: a.emailVerifiedAt || null, phoneVerifiedAt: a.phoneVerifiedAt || null, activatedAt: a.activatedAt, expiresAt: a.expiresAt, validityMonths: a.validityMonths, consultations: a.consultations || 0, lastConsultAt: a.lastConsultAt || null, migratedFromLegacy: Boolean(a.migratedFromLegacy) } : null,
        attributionHistory: (i.attributionHistory || []).map(({ emailKey: _k, phoneKey: _p, email, phone, ...rest }) => ({ ...rest, email: maskEmail(email), phone: phone ? maskPhone(phone) : "" })),
        codes: codes.map(({ codeHash, ...rest }) => rest),
        documentCount: documentsForScope(store, "instance", i.id).length,
      };
    }),
  };
}

// ── Années ────────────────────────────────────────────────────────────────
function createYear(store, actor, p) {
  const year = intOrNull(p.year, { min: 1990, max: 2200 });
  if (year === null) throw new GestionError("Année requise.");
  if (store.years.some((y) => y.year === year)) throw new GestionError(`L'année ${year} existe déjà.`, 409);
  const y = { id: randomUUID(), year, label: str(p.label, 120), notes: str(p.notes, 2000), archived: false, createdAt: now(), updatedAt: now() };
  store.years.push(y);
  store.years.sort((a, b) => a.year - b.year);
  audit(store, actor, "annee.creation", String(year));
  return y;
}
function updateYear(store, actor, p) {
  const y = need(find(store.years, p.id), "Année");
  if (p.label !== undefined) y.label = str(p.label, 120);
  if (p.notes !== undefined) y.notes = str(p.notes, 2000);
  if (p.archived !== undefined) y.archived = Boolean(p.archived);
  y.updatedAt = now();
  audit(store, actor, p.archived !== undefined ? (y.archived ? "annee.archivage" : "annee.desarchivage") : "annee.modification", String(y.year));
  return y;
}

// ── Variétés ──────────────────────────────────────────────────────────────
/**
 * Attribue une couleur parlante (rouge RG, blanc BN…) aux variétés qui n'en
 * ont pas encore, sans doublon. Les miels aux couleurs fixées par Abdel
 * (Tan Rouge, Cannelle Blanche, Fleur Jaune, Baie Rose) passent en premier.
 */
function normalizeVarietyColors(store) {
  const missing = store.varieties.filter((v) => !colorByKey(v.colorKey));
  if (!missing.length) return;
  const presetFirst = [...missing].sort((a, b) => Number(!/^(tan rouge|cannelle blanche|fleur jaune|baie rose)$/.test(normalizeName(a.name))) - Number(!/^(tan rouge|cannelle blanche|fleur jaune|baie rose)$/.test(normalizeName(b.name))));
  for (const v of presetFirst) applyColor(v, suggestColor(v.name, takenColors(store, v.id)));
}
function takenColors(store, exceptId) {
  return store.varieties.filter((x) => x.id !== exceptId && x.status !== "archived" && colorByKey(x.colorKey)).map((x) => x.colorKey);
}
function applyColor(v, c) {
  v.colorKey = c.key;
  v.colorCode = c.code;
  v.color = c.hex;
}
function pickColor(store, v, key) {
  const c = colorByKey(key);
  if (!c) throw new GestionError("Couleur inconnue.");
  if (takenColors(store, v?.id).includes(key)) throw new GestionError(`La couleur ${c.label} (${c.code}) est déjà utilisée par une autre variété.`, 409);
  return c;
}
function createVariety(store, actor, p) {
  const name = str(p.name, 120);
  if (!name) throw new GestionError("Nom commercial requis.");
  if (store.varieties.some((v) => normalizeName(v.name) === normalizeName(name))) throw new GestionError(`La variété « ${name} » existe déjà.`, 409);
  // Code abrégé : saisi, sinon déduit du nom (Fleur Rouge -> FR).
  const code = str(p.code, 6).toUpperCase().replace(/[^A-Z0-9]/g, "") || autoVarietyCode(name, store.varieties.map((v) => v.code)) || "";
  if (code.length < 1) throw new GestionError("Code abrégé requis (lettres/chiffres).");
  if (store.varieties.some((v) => v.code === code)) throw new GestionError(`Le code ${code} est déjà utilisé.`, 409);
  const v = {
    id: randomUUID(), code, name,
    scientificName: str(p.scientificName, 160), botanicalOrigin: str(p.botanicalOrigin, 200),
    description: str(p.description, 3000), terroir: str(p.terroir, 300),
    translations: cleanTranslations(p.translations),
    photoUrl: str(p.photoUrl, 300).startsWith("/") ? str(p.photoUrl, 300) : "",
    status: "active", nameHistory: [], createdAt: now(), updatedAt: now(),
  };
  applyColor(v, p.colorKey ? pickColor(store, null, p.colorKey) : suggestColor(name, takenColors(store, null)));
  store.varieties.push(v);
  audit(store, actor, "variete.creation", `${code} — ${name} (couleur ${v.colorCode})`);
  return v;
}
function updateVariety(store, actor, p) {
  const v = need(find(store.varieties, p.id), "Variété");
  // Le code abrégé est figé dès qu'une série l'utilise : les références
  // historiques doivent rester traçables.
  if (p.code !== undefined) {
    const code = str(p.code, 6).toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code !== v.code) {
      if (store.series.some((s) => s.varietyId === v.id)) throw new GestionError("Ce code est déjà utilisé dans des références : il ne peut plus être modifié.", 409);
      if (store.varieties.some((x) => x.code === code)) throw new GestionError(`Le code ${code} est déjà utilisé.`, 409);
      if (!code) throw new GestionError("Code abrégé requis.");
      v.code = code;
    }
  }
  if (p.name !== undefined) {
    const name = str(p.name, 120);
    if (!name) throw new GestionError("Nom commercial requis.");
    if (name !== v.name) v.nameHistory.push({ name: v.name, until: now() });
    v.name = name;
  }
  for (const [k, max] of [["scientificName", 160], ["botanicalOrigin", 200], ["description", 3000], ["terroir", 300]]) {
    if (p[k] !== undefined) v[k] = str(p[k], max);
  }
  if (p.translations !== undefined) v.translations = cleanTranslations(p.translations);
  if (p.colorKey && p.colorKey !== v.colorKey) applyColor(v, pickColor(store, v, p.colorKey));
  if (p.photoUrl !== undefined) v.photoUrl = str(p.photoUrl, 300).startsWith("/") ? str(p.photoUrl, 300) : "";
  if (p.status !== undefined) v.status = p.status === "archived" ? "archived" : "active";
  v.updatedAt = now();
  audit(store, actor, "variete.modification", v.code);
  return v;
}

// ── Récoltes ──────────────────────────────────────────────────────────────
const HARVEST_STATUSES = ["planifiee", "realisee", "conditionnee", "cloturee"];
function harvestFields(p, existing = {}) {
  const prov = p.provenance || {};
  const prod = p.production || {};
  const startTime = p.startTime !== undefined ? timeOrEmpty(p.startTime) : existing.startTime || "";
  const endTime = p.endTime !== undefined ? timeOrEmpty(p.endTime) : existing.endTime || "";
  if (startTime && endTime && durationMinutes(startTime, endTime) === null) throw new GestionError("L'heure de fin doit être postérieure à l'heure de début.");
  const pick = (key, fn, fallback) => (p[key] !== undefined ? fn(p[key]) : existing[key] ?? fallback);
  return {
    title: pick("title", (v) => str(v, 160), ""),
    date: pick("date", dateOrEmpty, ""),
    startTime,
    endTime,
    durationMinutes: durationMinutes(startTime, endTime),
    weather: pick("weather", (v) => str(v, 200), ""),
    temperatureC: pick("temperatureC", (v) => numOrNull(v, { min: -30, max: 60 }), null),
    humidityPct: pick("humidityPct", (v) => numOrNull(v, { min: 0, max: 100 }), null),
    weatherNotes: pick("weatherNotes", (v) => str(v, 1000), ""),
    status: pick("status", (v) => (HARVEST_STATUSES.includes(v) ? v : "planifiee"), "planifiee"),
    observations: pick("observations", (v) => str(v, 3000), ""),
    // MAY-16 : période de récolte et description montrées au client.
    period: pick("period", (v) => str(v, 120), ""),
    publicDescription: pick("publicDescription", (v) => str(v, 3000), ""),
    provenance: {
      ...(existing.provenance || {}),
      ...Object.fromEntries(
        ["country", "region", "commune", "place", "zone", "terroir", "altitude", "botanicalOrigin", "species"]
          .filter((k) => prov[k] !== undefined)
          .map((k) => [k, str(prov[k], 200)])
      ),
    },
    production: {
      ...(existing.production || {}),
      ...(prod.rawHoneyKg !== undefined ? { rawHoneyKg: numOrNull(prod.rawHoneyKg, { min: 0, max: 1e6 }) } : {}),
      ...(prod.boxesCount !== undefined ? { boxesCount: intOrNull(prod.boxesCount) } : {}),
      ...(prod.remainingKg !== undefined ? { remainingKg: numOrNull(prod.remainingKg, { min: 0, max: 1e6 }) } : {}),
      // MAY-22 : ruches visitées et ruches productrices (jamais confondues).
      ...(prod.hivesVisited !== undefined ? { hivesVisited: intOrNull(prod.hivesVisited, { min: 0, max: 100000 }) } : {}),
      ...(prod.hivesProductive !== undefined ? { hivesProductive: intOrNull(prod.hivesProductive, { min: 0, max: 100000 }) } : {}),
    },
  };
}
// ── Lieux de récolte (point GPS exact, 06/12) ─────────────────────────────
// Adresse et point GPS du lieu où le miel est récolté : la météo (relevé en
// direct ou reconstituée) est demandée à CE point précis. Jamais affichés au
// client (protection des ruchers).
function siteIdOf(store, id) {
  if (!id) return null;
  return need((store.harvestSites || []).find((x) => x.id === id), "Lieu de récolte").id;
}
function saveHarvestSite(store, actor, p) {
  store.harvestSites = Array.isArray(store.harvestSites) ? store.harvestSites : [];
  const name = str(p.name, 120);
  if (!name) throw new GestionError("Nom du lieu requis.");
  const lat = numOrNull(p.lat, { min: -90, max: 90 });
  const lon = numOrNull(p.lon, { min: -180, max: 180 });
  if (lat === null || lon === null) throw new GestionError("Point GPS requis : latitude et longitude (ex. -21.1234, 55.5678).");
  const fields = { name, address: str(p.address, 300), lat: round6(lat), lon: round6(lon), altitudeM: intOrNull(p.altitudeM, { min: -100, max: 4000 }), note: str(p.note, 300), updatedAt: now() };
  let site = p.id ? need(store.harvestSites.find((x) => x.id === p.id), "Lieu de récolte") : null;
  // Relief et climat (analyse du point) : conservés tant que le point GPS ne change pas.
  if (p.terrain && typeof p.terrain === "object") fields.terrain = cleanTerrain(p.terrain);
  // Fiche rucher (MAY-07/08/09) : conservée telle quelle si elle n'est pas renvoyée.
  if (p.apiary && typeof p.apiary === "object") fields.apiary = cleanApiary(p.apiary);
  // Point GPSGM (08/12) : météo et relief saisis à la main par le propriétaire.
  if (p.geo && typeof p.geo === "object") fields.geo = cleanGeo(p.geo);
  if (site) {
    if (!fields.terrain && site.terrain && (site.lat !== fields.lat || site.lon !== fields.lon)) site.terrain = null;
    if (fields.altitudeM === null && site.altitudeM !== null && site.lat === fields.lat && site.lon === fields.lon) fields.altitudeM = site.altitudeM;
    Object.assign(site, fields);
  } else { site = { id: randomUUID(), ...fields, createdAt: now() }; store.harvestSites.push(site); }
  audit(store, actor, p.id ? "lieu.modification" : "lieu.creation", name);
  return site;
}
// Demande du 22/12 : deux enregistrements strictement séparés, garantis ici et pas seulement à l'écran.
// Champs d'identification du point, rangés dans la fiche rucher mais saisis avec le point GPS.
const POINT_APIARY = ["displayName", "commune", "sector", "place"];
const pickKeys = (o, list) => Object.fromEntries(list.filter((k) => o?.[k] !== undefined).map((k) => [k, o[k]]));
/** « Enregistrer la localisation globale du rucher (point GPSGM) » : le point seul. Relief saisi, fiche rucher et publication sont ignorés, même s'ils sont envoyés. */
function saveGpsPoint(store, actor, p) {
  const existing = p.id ? (store.harvestSites || []).find((x) => x.id === p.id) : null;
  return saveHarvestSite(store, actor, {
    ...pickKeys(p, ["id", "name", "address", "lat", "lon", "altitudeM", "note", "terrain"]),
    apiary: { ...(existing?.apiary || {}), ...pickKeys(p.apiary, POINT_APIARY) },
  });
}
/** « Enregistrer les informations relatives au rucher » : relief, environnement, accès et publication. Le point GPS n'est jamais touché. */
function saveSiteSynthesis(store, actor, p) {
  const site = need((store.harvestSites || []).find((x) => x.id === p.id), "Lieu de récolte");
  if (p.geo && typeof p.geo === "object") site.geo = cleanGeo(p.geo);
  if (p.apiary && typeof p.apiary === "object") site.apiary = cleanApiary({ ...(site.apiary || {}), ...p.apiary, ...Object.fromEntries(POINT_APIARY.map((k) => [k, site.apiary?.[k]])) });
  site.updatedAt = now();
  audit(store, actor, "lieu.synthese", site.name);
  return site;
}
// ── Point GPSGM (GPS géo-météorologique, 08/12) ─────────────────────────
// Caractéristiques PERMANENTES du point (relief saisi à la main, mer, UNESCO,
// publication) ; la géographie, l'environnement et l'accès restent dans la
// fiche rucher (apiary). La MÉTÉO n'est pas ici : elle est propre à chaque
// récolte (harvest.gpsgmWeather[siteId]) pour ne jamais écraser une récolte passée.
const EXPOSURES = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
export const TERRAIN_KINDS = ["plat", "vallonne", "montagneux", "pentu", "escarpe"];
export const PUBLISH_MODES = ["approx", "exact", "none"];
function cleanGeo(g = {}) {
  const mode = PUBLISH_MODES.includes(g.publish) ? g.publish : "approx";
  return {
    terrainKind: TERRAIN_KINDS.includes(g.terrainKind) ? g.terrainKind : "",
    slopePct: numOrNull(g.slopePct, { min: 0, max: 500 }),
    exposure: EXPOSURES.includes(g.exposure) ? g.exposure : "",
    seaDistanceKm: numOrNull(g.seaDistanceKm, { min: 0, max: 100 }),
    reliefNotes: str(g.reliefNotes, 1500),
    unesco: Boolean(g.unesco),
    // Point montré au client : approché (~1 km) par défaut ; exact seulement
    // après validation explicite ; aucun point si « none ».
    publish: mode === "exact" && g.publishExactConfirmed !== true ? "approx" : mode,
    publishExactConfirmed: mode === "exact" && g.publishExactConfirmed === true,
  };
}
const WEATHER_KEYS = ["conditions", "season", "sunshine", "wind", "particular", "notes"];
function cleanHarvestWeather(w = {}) {
  const out = Object.fromEntries(WEATHER_KEYS.map((k) => [k, str(w[k], k === "notes" || k === "particular" ? 1500 : 160)]));
  out.temperatureC = numOrNull(w.temperatureC, { min: -30, max: 60 });
  out.humidityPct = numOrNull(w.humidityPct, { min: 0, max: 100 });
  out.rainMm = numOrNull(w.rainMm, { min: 0, max: 10000 });
  return out;
}
const dropEmpty = (o) => { for (const k of Object.keys(o)) if (o[k] === null || o[k] === undefined || o[k] === "" || o[k] === false || (Array.isArray(o[k]) && !o[k].length)) delete o[k]; return o; };
/** Point publiable : jamais le point exact sans validation explicite (appliqué côté serveur). */
function publicPoint(site) {
  if (!site || !Number.isFinite(site.lat) || !Number.isFinite(site.lon)) return null;
  const mode = site.geo?.publish || "approx";
  if (mode === "none") return null;
  if (mode === "exact" && site.geo?.publishExactConfirmed) return { lat: site.lat, lon: site.lon, precision: "exact" };
  return { lat: Math.round(site.lat * 100) / 100, lon: Math.round(site.lon * 100) / 100, precision: "approx" };
}
/** Relief permanent saisi à la main, tel que montré au client. */
function publicRelief(site) {
  const g = site?.geo; if (!g) return null;
  const out = dropEmpty({ terrainKind: g.terrainKind, slopePct: g.slopePct, exposure: g.exposure, seaDistanceKm: g.seaDistanceKm, notes: g.reliefNotes, unesco: g.unesco });
  return Object.keys(out).length ? out : null;
}
function saveHarvestWeather(store, actor, p) {
  const h = need(find(store.harvests, p.harvestId), "Récolte");
  const siteId = siteIdOf(store, p.siteId);
  if (!siteId) throw new GestionError("Point GPSGM requis.");
  h.gpsgmWeather = { ...(h.gpsgmWeather || {}), [siteId]: { ...cleanHarvestWeather(p.weather || {}), updatedAt: now() } };
  h.updatedAt = now();
  audit(store, actor, "gpsgm.meteo", `R${h.number}`, find(store.harvestSites, siteId)?.name || "");
  return h.gpsgmWeather[siteId];
}
const numKeys = (o, keys) => Object.fromEntries(keys.map((k) => [k, Number.isFinite(Number(o?.[k])) && o?.[k] !== null && o?.[k] !== "" ? Number(o[k]) : null]));
/** Analyse du terrain réduite aux champs attendus (relief 1 km, climat 12 mois). */
function cleanTerrain(t) {
  const r = t.relief || {}, c = t.climate || null;
  return {
    relief: t.relief ? {
      ...numKeys(r, ["altitudeM", "minM", "maxM", "meanM", "dropM", "slopePct", "slopeDeg", "radiusM", "points"]),
      exposure: ["N", "NE", "E", "SE", "S", "SO", "O", "NO"].includes(r.exposure) ? r.exposure : null,
      kind: ["plat", "vallonne", "pentu", "escarpe"].includes(r.kind) ? r.kind : null,
      profile: Array.isArray(r.profile) ? r.profile.slice(0, 8).map((x) => ({ dir: str(x.dir, 3), h: (Array.isArray(x.h) ? x.h : []).slice(0, 4).map((v) => (Number.isFinite(Number(v)) && v !== null ? Math.round(Number(v)) : null)) })) : [],
    } : null,
    climate: c ? {
      ...numKeys(c, ["annualMeanC", "coolestMonth", "coolestC", "warmestMonth", "warmestC", "annualRainMm", "wettestMonth", "wettestMm", "driestMonth", "driestMm"]),
      from: str(c.from, 10), to: str(c.to, 10),
      months: Array.isArray(c.months) ? c.months.slice(0, 12).map((m) => ({ ...numKeys(m, ["month", "meanC", "maxC", "minC", "rainMm"]), label: str(m.label, 8) })) : [],
    } : null,
    // 11/12 — météo relevée au moment du captage du point (interne : jamais transmise au client, voir publicTerrain).
    weather: t.weather && typeof t.weather === "object" ? {
      ...numKeys(t.weather, ["temperatureC", "humidityPct", "rainMm", "cloudPct", "windKmh", "gustKmh", "code"]),
      time: str(t.weather.time, 16), windDir: ["N", "NE", "E", "SE", "S", "SO", "O", "NO"].includes(t.weather.windDir) ? t.weather.windDir : "",
      conditions: str(t.weather.conditions, 80), source: str(t.weather.source, 120),
    } : null,
    address: str(t.address, 300),
    analysedAt: str(t.analysedAt, 30) || now(),
  };
}
/**
 * « Enregistrer le point » : analyse du point GPS (relief 1 km, climat,
 * adresse approximative) puis création ou mise à jour du lieu de récolte.
 * Les récoltes rattachées à ce lieu affichent ensuite relief et climat dans
 * l'espace client (jamais le point GPS exact ni l'adresse).
 */
export async function saveTerrainPoint(dataset, actor, p = {}) {
  const pt = checkPoint(p.lat, p.lon);
  const a = await analysePoint(pt.lat, pt.lon);
  return withStore(dataset, (store) => {
    const existing = p.siteId ? need((store.harvestSites || []).find((x) => x.id === p.siteId), "Lieu de récolte") : null;
    const name = str(p.name, 120) || existing?.name || (a.address ? a.address.split(",").slice(0, 2).join(",").trim() : "") || `Point GPS ${pt.lat}, ${pt.lon}`;
    return saveHarvestSite(store, actor, {
      id: existing?.id, name, address: str(p.address, 300) || a.address || existing?.address || "", lat: pt.lat, lon: pt.lon,
      altitudeM: a.relief?.altitudeM ?? null, note: existing?.note || "", terrain: a,
    });
  });
}
function deleteHarvestSite(store, actor, p) {
  const site = need((store.harvestSites || []).find((x) => x.id === p.id), "Lieu de récolte");
  // V5.4.34.8 : même contrôle des dépendances que la suppression contrôlée (récoltes, fiches, météo figée, observations choisies).
  const { blockers } = planOne(store, "site", site.id);
  if (blockers.length) throw new GestionError(`Suppression refusée : des récoltes ou des fiches sont rattachées à ce lieu. ${blockers.join(" ")}`, 409);
  store.observations = observationsOf(store).filter((o) => o.siteId !== site.id);
  for (const r of store.weatherReadings || []) if (r.siteId === site.id) r.siteId = null;
  store.harvestSites = store.harvestSites.filter((x) => x.id !== site.id);
  audit(store, actor, "lieu.suppression", site.name);
  return { ok: true };
}
/** Position météo : lieu choisi > lieu de la récolte > position par défaut (Paramètres). */
function weatherPosition(store, { siteId = null, harvest = null } = {}) {
  const sites = store.harvestSites || [];
  const site = (siteId && sites.find((x) => x.id === siteId)) || (harvest?.siteId && sites.find((x) => x.id === harvest.siteId)) || null;
  if (site) return { lat: site.lat, lon: site.lon, altitudeM: site.altitudeM, positionSource: "lieu", place: site.name, siteId: site.id };
  const st = store.settings;
  const lat = numOrNull(st.weatherLat, { min: -90, max: 90 });
  const lon = numOrNull(st.weatherLon, { min: -180, max: 180 });
  if (lat === null || lon === null) return null;
  return { lat: round6(lat), lon: round6(lon), altitudeM: null, positionSource: "rucher", place: st.weatherPlace || "", siteId: null };
}
const round6 = (n) => Math.round(Number(n) * 1e6) / 1e6;
const elevationParam = (alt) => (alt !== null && alt !== undefined ? `&elevation=${alt}` : "");

function createHarvest(store, actor, p) {
  const y = need(find(store.years, p.yearId), "Année");
  const number = intOrNull(p.number, { min: 1, max: 999 });
  if (number === null) throw new GestionError("Numéro de récolte requis (1 à 999).");
  if (store.harvests.some((h) => h.yearId === y.id && h.number === number)) {
    throw new GestionError(`La récolte n°${number} existe déjà pour ${y.year}.`, 409);
  }
  const h = { id: randomUUID(), yearId: y.id, number, ...harvestFields(p), siteId: siteIdOf(store, p.siteId), createdAt: now(), updatedAt: now() };
  store.harvests.push(h);
  audit(store, actor, "recolte.creation", `${y.year} R${number}`);
  return h;
}
function updateHarvest(store, actor, p) {
  const h = need(find(store.harvests, p.id), "Récolte");
  if (p.number !== undefined) {
    const number = intOrNull(p.number, { min: 1, max: 999 });
    if (number !== h.number) {
      if (store.series.some((s) => s.harvestId === h.id && s.status !== "provisoire")) {
        throw new GestionError("Des références définitives utilisent ce numéro : il ne peut plus être modifié.", 409);
      }
      if (store.harvests.some((x) => x.yearId === h.yearId && x.number === number)) throw new GestionError("Ce numéro existe déjà pour cette année.", 409);
      h.number = number;
    }
  }
  Object.assign(h, harvestFields(p, h), { updatedAt: now() });
  if (p.siteId !== undefined) h.siteId = siteIdOf(store, p.siteId);
  const y = find(store.years, h.yearId);
  audit(store, actor, "recolte.modification", `${y?.year} R${h.number}`);
  return h;
}
function deleteHarvest(store, actor, p) {
  const h = need(find(store.harvests, p.id), "Récolte");
  if (store.lines.some((l) => l.harvestId === h.id)) throw new GestionError("Supprimez d'abord les lignes de production de cette récolte.", 409);
  if (store.documentLinks.some((l) => l.scopeType === "harvest" && l.scopeId === h.id)) throw new GestionError("Des documents sont associés à cette récolte.", 409);
  if (store.clientCodes.some((c) => c.scopeType === "harvest" && c.scopeId === h.id)) throw new GestionError("Des codes clients visent cette récolte.", 409);
  store.harvests = store.harvests.filter((x) => x.id !== h.id);
  audit(store, actor, "recolte.suppression", `R${h.number}`);
  return { ok: true };
}

// ── Lignes de production ──────────────────────────────────────────────────
function upsertLine(store, actor, p) {
  const h = need(find(store.harvests, p.harvestId), "Récolte");
  const v = need(find(store.varieties, p.varietyId), "Variété");
  const quantity = intOrNull(p.quantity, { min: 0, max: 1e6 }) ?? 0;
  const unitWeightG = numOrNull(p.unitWeightG, { min: 0, max: 1e6 }) ?? 0;
  const fields = {
    productType: bocalType(p.productType),
    vintage: str(p.vintage, 20),
    quantity,
    unitWeightG,
    rawHoneyKg: numOrNull(p.rawHoneyKg, { min: 0, max: 1e6 }),
  };
  if (p.id) {
    const l = need(find(store.lines, p.id), "Ligne");
    if (l.quantity !== quantity) {
      l.quantityHistory = [...(l.quantityHistory || []), { at: now(), by: actor, from: l.quantity, to: quantity }];
    }
    Object.assign(l, fields, { varietyId: v.id, updatedAt: now() });
    audit(store, actor, "production.modification", `${v.code} ${fields.productType}`, `quantité ${quantity}, ${unitWeightG} g`);
    return l;
  }
  const l = { id: randomUUID(), harvestId: h.id, varietyId: v.id, ...fields, quantityHistory: [], createdAt: now(), updatedAt: now() };
  store.lines.push(l);
  audit(store, actor, "production.creation", `${v.code} ${fields.productType}`, `quantité ${quantity}, ${unitWeightG} g`);
  return l;
}
function deleteLine(store, actor, p) {
  const l = need(find(store.lines, p.id), "Ligne");
  if (store.series.some((s) => s.lineId === l.id)) throw new GestionError("Une série existe pour cette ligne : supprimez la série provisoire ou clôturez-la.", 409);
  store.lines = store.lines.filter((x) => x.id !== l.id);
  audit(store, actor, "production.suppression", l.id);
  return { ok: true };
}

// ── Séries et références ──────────────────────────────────────────────────
function seriesContext(store, line) {
  const h = need(find(store.harvests, line.harvestId), "Récolte");
  const y = need(find(store.years, h.yearId), "Année");
  const v = need(find(store.varieties, line.varietyId), "Variété");
  const lines = linesOf(store, h.id);
  // Plage de la variété dans la numérotation continue de la récolte (format
  // officiel 001-049/312) : variétés dans l'ordre de leur première ligne.
  const order = [...new Set(lines.map((l) => l.varietyId))];
  let start = 1;
  for (const id of order) { if (id === v.id) break; start += varietyTotal(lines, id); }
  const vt = varietyTotal(lines, v.id);
  return { h, y, v, ctx: { year: y.year, harvestNumber: h.number, varietyCode: v.code, varietyTotal: vt, harvestTotal: harvestTotal(lines), varietyStart: start, varietyEnd: start + vt - 1 } };
}

function planSeries(store, p) {
  const line = need(find(store.lines, p.lineId), "Ligne de production");
  if (!line.quantity) throw new GestionError("La ligne n'a aucune quantité : rien à numéroter.");
  const template = p.template ? str(p.template, 120) : store.settings.referenceTemplate;
  const check = validateTemplate(template);
  if (!check.ok) throw new GestionError(check.errors.join(" "));
  const { ctx, v, h, y } = seriesContext(store, line);
  if (activeSeries(store).some((s) => s.lineId === line.id)) {
    throw new GestionError("Cette ligne a déjà une série active (supprimez la série provisoire ou utilisez la réédition).", 409);
  }
  // Numérotation par variété dans la récolte : 001 pour la première ligne de
  // la variété, puis à la suite des séries déjà générées pour cette variété.
  // Numéros réservés : ceux des séries actives, et ceux des produits
  // DISTRIBUÉS d'une série remplacée (jamais réattribués).
  const sameVariety = store.series.filter((s) => s.harvestId === h.id && s.varietyId === v.id);
  const used = new Set(
    sameVariety.flatMap((s) =>
      seriesInstances(store, s.id)
        .filter((i) => s.status !== "remplacee" || i.status === "distribue")
        .map((i) => i.serial)
    )
  );
  const count = p.count ?? line.quantity;
  const serials = [];
  for (let n = 1; serials.length < count && n <= ctx.varietyTotal; n += 1) if (!used.has(n)) serials.push(n);
  if (serials.length < count) throw new GestionError("Les quantités dépassent le total de la variété.");
  const references = serials.map((serial) => formatReference(template, { ...ctx, serial }));
  // Unicité PAR RÉCOLTE (décision du 05/12/2026 : année et récolte hors du
  // code imprimé) — deux récoltes peuvent porter la même référence courte.
  const harvestSeriesIds = new Set(store.series.filter((x) => x.harvestId === h.id).map((x) => x.id));
  const existing = store.instances.filter((i) => harvestSeriesIds.has(i.seriesId)).map((i) => i.commercialReference);
  const collisions = findCollisions(references, existing);
  return { line, template, ctx, serials, references, collisions, warnings: check.warnings, variety: v, harvest: h, year: y };
}

export function previewSeries(dataset, p) {
  const store = readStore(dataset);
  const plan = planSeries(store, p);
  return {
    template: plan.template,
    context: plan.ctx,
    count: plan.references.length,
    first: plan.references.slice(0, 5),
    last: plan.references.slice(-3),
    references: plan.references.slice(0, 2000),
    collisions: plan.collisions,
    warnings: plan.warnings,
    formatValidated: store.settings.referenceFormatValidated,
  };
}

function generateSeries(store, actor, p) {
  const mode = p.mode === "definitive" ? "definitive" : "provisoire";
  if (mode === "definitive" && !store.settings.referenceFormatValidated) {
    throw new GestionError("Le format de référence n'est pas encore validé : seules des séries provisoires peuvent être générées.", 409);
  }
  const plan = planSeries(store, p);
  if (plan.collisions.length) throw new GestionError(`Doublons détectés (${plan.collisions.slice(0, 3).join(", ")}…) : génération refusée.`, 409);
  const s = {
    id: randomUUID(), lineId: plan.line.id, harvestId: plan.harvest.id, varietyId: plan.variety.id,
    productId: str(p.productId, 60) || null, productType: plan.line.productType, unitWeightG: plan.line.unitWeightG,
    status: mode, template: plan.template, templateVersion: store.settings.referenceTemplateVersion,
    quantity: plan.references.length, snapshot: plan.ctx, createdAt: now(), createdBy: actor,
    closedAt: null, replaces: str(p.replaces, 60) || null, replacedBy: null,
  };
  store.series.push(s);
  plan.serials.forEach((serial, i) => {
    store.instances.push({ id: randomUUID(), seriesId: s.id, serial, commercialReference: plan.references[i], status: "disponible", createdAt: now(), updatedAt: now() });
  });
  audit(store, actor, `serie.generation.${mode}`, `${plan.variety.code} ${plan.year.year} R${plan.harvest.number}`, `${s.quantity} références : ${plan.references[0]} … ${plan.references.at(-1)}`);
  return s;
}

function deleteProvisionalSeries(store, actor, p) {
  const s = need(find(store.series, p.id), "Série");
  if (s.status !== "provisoire") throw new GestionError("Seule une série provisoire peut être supprimée. Une série définitive se clôture ou se réédite.", 409);
  const instIds = new Set(seriesInstances(store, s.id).map((i) => i.id));
  const codes = store.clientCodes.filter((c) => (c.scopeType === "series" && c.scopeId === s.id) || (c.scopeType === "instance" && instIds.has(c.scopeId)));
  if (codes.some((c) => c.usageCount > 0)) throw new GestionError("Des codes de cette série ont déjà été utilisés : suppression refusée.", 409);
  const codeIds = new Set(codes.map((c) => c.id));
  store.clientCodes = store.clientCodes.filter((c) => !codeIds.has(c.id));
  store.documentLinks = store.documentLinks.filter((l) => !((l.scopeType === "series" && l.scopeId === s.id) || (l.scopeType === "instance" && instIds.has(l.scopeId))));
  store.instances = store.instances.filter((i) => i.seriesId !== s.id);
  store.series = store.series.filter((x) => x.id !== s.id);
  audit(store, actor, "serie.suppression.provisoire", `${s.snapshot.varietyCode} ${s.snapshot.year} R${s.snapshot.harvestNumber}`, `${instIds.size} références provisoires, ${codes.length} codes`);
  return { ok: true };
}

function closeSeries(store, actor, p) {
  const s = need(find(store.series, p.id), "Série");
  if (s.status !== "definitive") throw new GestionError("Seule une série définitive peut être clôturée.", 409);
  s.status = "cloturee";
  s.closedAt = now();
  audit(store, actor, "serie.cloture", `${s.snapshot.varietyCode} ${s.snapshot.year} R${s.snapshot.harvestNumber}`);
  return s;
}

/**
 * Réédition après changement de quantités : l'ancienne série est marquée
 * « remplacée », ses produits DISTRIBUÉS gardent leur référence d'origine,
 * les autres sont annulés ; une nouvelle série reprend les numéros libres
 * avec les totaux actuels. Rien n'est renuméroté silencieusement.
 */
function reissueSeries(store, actor, p) {
  const s = need(find(store.series, p.id), "Série");
  if (!["definitive", "cloturee"].includes(s.status)) throw new GestionError("Seule une série définitive ou clôturée se réédite (une série provisoire se supprime).", 409);
  if (!seriesDrift(store, s)) throw new GestionError("Aucun écart de quantité avec la production actuelle : réédition inutile.", 409);
  const inst = seriesInstances(store, s.id);
  const distributed = inst.filter((i) => i.status === "distribue");
  s.status = "remplacee";
  for (const i of inst) if (i.status !== "distribue") { i.status = "annule"; i.updatedAt = now(); }
  const line = need(find(store.lines, s.lineId), "Ligne");
  const remaining = line.quantity - distributed.length;
  if (remaining < 0) throw new GestionError("La nouvelle quantité est inférieure au nombre de produits déjà distribués.", 409);
  let created = null;
  if (remaining > 0) {
    // Les numéros distribués restent réservés ; on génère pour le reste,
    // avec les totaux ACTUELS de la récolte.
    created = generateSeries(store, actor, { lineId: line.id, mode: "definitive", productId: s.productId, replaces: s.id, count: remaining });
    s.replacedBy = created.id;
  }
  audit(store, actor, "serie.reedition", `${s.snapshot.varietyCode} ${s.snapshot.year} R${s.snapshot.harvestNumber}`, `${distributed.length} distribués conservés, ${inst.length - distributed.length} annulés`);
  return { replaced: s.id, created: created?.id || null, keptDistributed: distributed.length };
}

function setInstanceStatus(store, actor, p) {
  const i = need(find(store.instances, p.id), "Produit");
  if (!["disponible", "distribue", "annule"].includes(p.status)) throw new GestionError("Statut inconnu.");
  if (i.status === "annule" && p.status !== "annule") throw new GestionError("Un produit annulé ne peut pas être réactivé.", 409);
  i.status = p.status;
  i.updatedAt = now();
  audit(store, actor, "produit.statut", i.commercialReference, p.status);
  return i;
}

function linkSeriesProduct(store, actor, p) {
  const s = need(find(store.series, p.id), "Série");
  s.productId = str(p.productId, 60) || null;
  audit(store, actor, "serie.fiche-produit", `${s.snapshot.varietyCode} R${s.snapshot.harvestNumber}`, s.productId || "aucune");
  return s;
}

/**
 * Génération d'une RÉCOLTE ENTIÈRE depuis le tableau /gestion : l'utilisateur
 * saisit le nombre de produits de chaque variété puis clique « Générer ».
 * Tout est généré d'un coup pour que le total de la récolte (/345) soit juste
 * dans chaque code. Les séries PROVISOIRES existantes de la récolte sont
 * remplacées ; une série définitive bloque la régénération (jamais de
 * renumérotation silencieuse).
 */
function generateHarvest(store, actor, p) {
  const h = need(find(store.harvests, p.harvestId), "Récolte");
  const items = (Array.isArray(p.items) ? p.items : []).filter((it) => it && it.varietyId && Number(it.quantity) > 0);
  if (!items.length) throw new GestionError("Saisissez au moins un nombre de produits.");
  const locked = store.series.filter((s) => s.harvestId === h.id && ["definitive", "cloturee"].includes(s.status));
  if (locked.length) throw new GestionError("Cette récolte a déjà des codes définitifs : utilisez la réédition depuis « Gérer les codes ».", 409);
  for (const s of store.series.filter((x) => x.harvestId === h.id && x.status === "provisoire")) {
    deleteProvisionalSeries(store, actor, { id: s.id });
  }
  // Remplace la production de la récolte par la saisie du tableau.
  store.lines = store.lines.filter((l) => l.harvestId !== h.id || items.some((it) => it.varietyId === l.varietyId));
  for (const it of items) {
    const existing = store.lines.find((l) => l.harvestId === h.id && l.varietyId === it.varietyId);
    upsertLine(store, actor, { id: existing?.id, harvestId: h.id, varietyId: it.varietyId, productType: bocalType(it.productType || existing?.productType), quantity: it.quantity, unitWeightG: it.unitWeightG ?? existing?.unitWeightG ?? 0 });
  }
  const mode = store.settings.referenceFormatValidated ? "definitive" : "provisoire";
  const created = linesOf(store, h.id).map((l) => generateSeries(store, actor, { lineId: l.id, mode }));
  return { mode, series: created.map((s) => ({ id: s.id, varietyCode: s.snapshot.varietyCode, quantity: s.quantity })) };
}

// ── Liste des codes d'un miel (modale « Voir ») ───────────────────────────
const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;
function harvestOfInstance(store, i) {
  const s = find(store.series, i.seriesId);
  return s ? find(store.harvests, s.harvestId) : null;
}
/** « Modifier » une ligne de code : référence, client, note. */
function updateInstance(store, actor, p) {
  const i = need(find(store.instances, p.id), "Code");
  if (i.status === "annule") throw new GestionError("Ce code est supprimé : il ne peut plus être modifié.", 409);
  if (p.commercialReference !== undefined) {
    const ref = str(p.commercialReference, 60).toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9\-/. ]{2,59}$/.test(ref)) throw new GestionError("Code invalide : lettres, chiffres, tiret, barre oblique (3 caractères minimum).");
    if (ref !== i.commercialReference) {
      const h = harvestOfInstance(store, i);
      const seriesIds = new Set(store.series.filter((x) => x.harvestId === h?.id).map((x) => x.id));
      if (store.instances.some((x) => x.id !== i.id && seriesIds.has(x.seriesId) && x.status !== "annule" && x.commercialReference === ref)) {
        throw new GestionError(`Le code ${ref} existe déjà dans cette récolte.`, 409);
      }
      if (!i.originalReference) i.originalReference = i.commercialReference;
      audit(store, actor, "code-produit.modification", i.commercialReference, `-> ${ref}`);
      i.commercialReference = ref;
    }
  }
  if (p.clientName !== undefined) i.clientName = str(p.clientName, 120);
  if (p.clientEmail !== undefined) {
    const e = str(p.clientEmail, 200);
    if (e && !EMAIL_RE.test(e)) throw new GestionError("Adresse e-mail du client invalide.");
    i.clientEmail = e;
  }
  if (p.clientPhone !== undefined) {
    // V5.1 §10 : numéro associé au coffret par l'administration (E.164).
    const raw = str(p.clientPhone, 40);
    if (!raw) i.clientPhone = "";
    else {
      const ph = normalizePhone(p.clientDial || "+33", raw);
      if (!ph.ok) throw new GestionError(`Numéro de téléphone du client invalide (${ph.reason}).`);
      i.clientPhone = ph.e164;
    }
  }
  if (p.note !== undefined) i.note = str(p.note, 500);
  i.updatedAt = now();
  return i;
}
/**
 * « Supprimer » des lignes de code : le produit passe au statut annulé (la
 * numérotation des autres codes ne bouge jamais) et ses codes d'accès client
 * actifs sont révoqués. L'historique est conservé.
 */
function deleteInstances(store, actor, p) {
  const ids = Array.isArray(p.ids) ? p.ids.slice(0, 5000) : [];
  if (!ids.length) throw new GestionError("Aucun code sélectionné.");
  let n = 0;
  for (const id of ids) {
    const i = find(store.instances, id);
    if (!i || i.status === "annule") continue;
    if (instanceLive(i)) continue; // V5 : un code remis, ouvert ou attribué n'est jamais supprimé ici
    i.status = "annule";
    i.clientAccess = false;
    i.updatedAt = now();
    for (const c of store.clientCodes.filter((x) => x.scopeType === "instance" && x.scopeId === i.id && x.status === "active")) {
      c.status = "revoked"; c.revokedAt = now(); c.revokeReason = "code produit supprimé";
    }
    n += 1;
  }
  audit(store, actor, "code-produit.suppression", `${n} code(s)`);
  return { deleted: n };
}
/**
 * Envoi par e-mail, étape 1 (appelée par la route d'envoi uniquement) :
 * prépare le contenu et, si demandé, crée un NOUVEAU code d'accès client par
 * produit. Les anciens codes ne sont révoqués qu'après un envoi réussi
 * (mailFinalize) : un échec d'envoi ne prive jamais le client de son accès.
 */
function mailPrepare(store, actor, p) {
  const ids = Array.isArray(p.instanceIds) ? p.instanceIds.slice(0, 500) : [];
  if (!ids.length) throw new GestionError("Aucun code sélectionné.");
  const items = ids.map((id) => {
    const i = need(find(store.instances, id), "Code");
    if (i.status === "annule") throw new GestionError(`Le code ${i.commercialReference} est supprimé.`, 409);
    const s = find(store.series, i.seriesId);
    const v = find(store.varieties, s?.varietyId);
    const h = harvestOfInstance(store, i);
    const y = h && find(store.years, h.yearId);
    const item = { instanceId: i.id, reference: i.commercialReference, varietyName: v?.name || s?.snapshot?.varietyName || "", scientificName: v?.scientificName || "", year: y?.year || s?.snapshot?.year, harvestNumber: h?.number || s?.snapshot?.harvestNumber, code: null, newCodeId: null, oldCodeIds: [] };
    if (p.newAccessCode) {
      item.oldCodeIds = store.clientCodes.filter((c) => c.scopeType === "instance" && c.scopeId === i.id && c.status === "active").map((c) => c.id);
      const { record, plain } = newCode(store, actor, { scopeType: "instance", scopeId: i.id, label: "envoi par e-mail", maxUses: null, expiresAt: null });
      item.code = plain;
      item.newCodeId = record.id;
    }
    return item;
  });
  return { items };
}
/**
 * « Donner accès client » : un code d'accès personnel par produit, pour
 * l'espace client /client/informations-gestion (jamais l'administration).
 * Le code en clair n'est renvoyé qu'ici, une seule fois.
 */
/** Réactive des codes marqués « Utilisé » (ex. client qui a contacté La Maison). */
function reactivateCodes(store, actor, p) {
  const ids = Array.isArray(p.instanceIds) ? p.instanceIds.slice(0, 5000) : [];
  if (!ids.length) throw new GestionError("Aucun code sélectionné.");
  const refs = [];
  for (const id of ids) {
    const i = need(find(store.instances, id), "Code");
    if (!i.usedAt) continue;
    i.previousUses = [...(i.previousUses || []), i.usedAt].slice(-20);
    i.usedAt = null;
    i.updatedAt = now();
    refs.push(i.commercialReference);
  }
  audit(store, actor, "code.reactivation", refs.join(", ").slice(0, 300), `${refs.length} code(s)`);
  return { reactivated: refs.length };
}

function grantClientAccess(store, actor, p) {
  const ids = Array.isArray(p.instanceIds) ? p.instanceIds.slice(0, 5000) : [];
  if (!ids.length) throw new GestionError("Aucun code sélectionné.");
  const value = p.value !== false;
  const out = ids.map((id) => {
    const i = need(find(store.instances, id), "Code");
    if (i.status === "annule") throw new GestionError(`Le code ${i.commercialReference} est supprimé.`, 409);
    i.clientAccess = value;
    i.clientAccessAt = value ? now() : null;
    i.updatedAt = now();
    return { instanceId: i.id, reference: i.commercialReference };
  });
  audit(store, actor, value ? "acces-client.ouverture" : "acces-client.retrait", out.map((x) => x.reference).join(", ").slice(0, 300), `${out.length} code(s)`);
  return { codes: out, value };
}
/** Envoi par e-mail, étape 2 : valide (ok) ou annule (échec) les nouveaux codes. */
function mailFinalize(store, actor, p) {
  const items = Array.isArray(p.items) ? p.items : [];
  const revoke = (id, reason) => {
    const c = find(store.clientCodes, id);
    if (c && c.status === "active") { c.status = "revoked"; c.revokedAt = now(); c.revokeReason = reason; }
  };
  for (const it of items) {
    if (p.ok) {
      for (const id of it.oldCodeIds || []) revoke(id, "remplacé lors d'un envoi par e-mail");
      const i = find(store.instances, it.instanceId);
      if (i) {
        i.lastSentTo = str(p.to, 200);
        i.lastSentAt = now();
        i.sentCount = (i.sentCount || 0) + 1;
        if (!i.clientEmail) i.clientEmail = i.lastSentTo;
        if (i.status !== "annule") { i.clientAccess = true; i.clientAccessAt = i.clientAccessAt || now(); }
        if (p.markDistributed && i.status === "disponible") i.status = "distribue";
      }
    } else if (it.newCodeId) {
      revoke(it.newCodeId, "envoi par e-mail échoué");
    }
  }
  audit(store, actor, p.ok ? "envoi.email" : "envoi.email-echec", items.map((x) => x.reference).join(", ").slice(0, 300), p.ok ? `à ${str(p.to, 200)}` : str(p.error, 200));
  return { ok: Boolean(p.ok) };
}

// ── Codes clients ─────────────────────────────────────────────────────────
const SCOPES = ["harvest", "line", "series", "instance"];
function scopeExists(store, scopeType, scopeId) {
  const list = { harvest: store.harvests, line: store.lines, series: store.series, instance: store.instances }[scopeType];
  return Boolean(list && find(list, scopeId));
}
function newCode(store, actor, { scopeType, scopeId, label, maxUses, expiresAt }) {
  let plain;
  let hash;
  do {
    plain = generateClientCode(store.settings.clientCodeFormat);
    hash = hashClientCode(plain);
  } while (store.clientCodes.some((c) => c.codeHash === hash));
  const record = {
    id: randomUUID(), codeHash: hash, hint: codeHint(plain), scopeType, scopeId, label,
    status: "active", maxUses, expiresAt, usageCount: 0, firstUsedAt: null, lastUsedAt: null,
    createdAt: now(), createdBy: actor, revokedAt: null, revokeReason: "",
  };
  store.clientCodes.push(record);
  return { record, plain };
}

function issueCodes(store, actor, p) {
  if (!SCOPES.includes(p.scopeType)) throw new GestionError("Périmètre inconnu.");
  if (!scopeExists(store, p.scopeType, p.scopeId)) throw new GestionError("Périmètre introuvable.", 404);
  const maxUses = intOrNull(p.maxUses, { min: 1, max: 100000 });
  const expiresAt = p.expiresAt ? dateOrEmpty(p.expiresAt) : "";
  if (expiresAt && Date.parse(expiresAt) < Date.now() - 86400000) throw new GestionError("La date d'expiration est déjà passée.");
  const label = str(p.label, 160);
  const out = [];
  if (p.scopeType === "series" && p.perInstance) {
    const s = find(store.series, p.scopeId);
    if (s.status === "remplacee") throw new GestionError("Série remplacée : générez les codes sur la nouvelle série.", 409);
    const inst = seriesInstances(store, s.id).filter((i) => i.status !== "annule").sort((a, b) => a.serial - b.serial);
    for (const i of inst) {
      const { record, plain } = newCode(store, actor, { scopeType: "instance", scopeId: i.id, label, maxUses, expiresAt: expiresAt || null });
      out.push({ id: record.id, code: plain, hint: record.hint, reference: i.commercialReference });
    }
  } else {
    const { record, plain } = newCode(store, actor, { scopeType: p.scopeType, scopeId: p.scopeId, label, maxUses, expiresAt: expiresAt || null });
    out.push({ id: record.id, code: plain, hint: record.hint, reference: scopeLabel(store, p.scopeType, p.scopeId) });
  }
  audit(store, actor, "code.creation", scopeLabel(store, p.scopeType, p.scopeId), `${out.length} code(s)`);
  return { codes: out, warning: "Ces codes ne seront plus jamais affichés : exportez-les maintenant." };
}

function codesOfSeries(store, seriesId) {
  const instIds = new Set(seriesInstances(store, seriesId).map((i) => i.id));
  return store.clientCodes.filter((c) => (c.scopeType === "series" && c.scopeId === seriesId) || (c.scopeType === "instance" && instIds.has(c.scopeId)));
}

/**
 * Réinitialisation des codes SECRETS d'une série : chaque code actif est
 * révoqué et remplacé par un nouveau code de même périmètre et mêmes règles.
 * Les références commerciales imprimées ne changent pas.
 */
function resetSeriesCodes(store, actor, p) {
  const s = need(find(store.series, p.seriesId), "Série");
  const active = codesOfSeries(store, s.id).filter((c) => c.status === "active");
  const out = [];
  for (const c of active) {
    c.status = "revoked";
    c.revokedAt = now();
    c.revokeReason = "réinitialisation";
    const { record, plain } = newCode(store, actor, { scopeType: c.scopeType, scopeId: c.scopeId, label: c.label, maxUses: c.maxUses, expiresAt: c.expiresAt });
    out.push({ id: record.id, code: plain, hint: record.hint, reference: scopeLabel(store, c.scopeType, c.scopeId), replaces: c.hint });
  }
  audit(store, actor, "code.reinitialisation", `${s.snapshot.varietyCode} ${s.snapshot.year} R${s.snapshot.harvestNumber}`, `${out.length} code(s) remplacé(s)`);
  return { codes: out, warning: "Les anciens codes ne fonctionnent plus. Ces nouveaux codes ne seront plus jamais affichés." };
}

/**
 * Suppression protégée des codes d'UNE série (phrase + mot de passe vérifiés
 * par la route). Codes jamais utilisés : supprimés. Codes utilisés :
 * révoqués et conservés pour l'historique. Produits, récoltes, PDF et autres
 * séries ne sont jamais touchés.
 */
function deleteSeriesCodes(store, actor, p, dataset) {
  const s = need(find(store.series, p.seriesId), "Série");
  if (p.confirmation !== "je supprime tout") throw new GestionError("Phrase de confirmation incorrecte.");
  const backup = verifiedBackup(dataset, "codes-serie");
  const codes = codesOfSeries(store, s.id);
  const used = codes.filter((c) => c.usageCount > 0);
  const unusedIds = new Set(codes.filter((c) => c.usageCount === 0).map((c) => c.id));
  for (const c of used) {
    if (c.status === "active") { c.status = "revoked"; c.revokedAt = now(); c.revokeReason = "suppression protégée (code déjà utilisé : conservé)"; }
  }
  store.clientCodes = store.clientCodes.filter((c) => !unusedIds.has(c.id));
  audit(store, actor, "code.suppression", `${s.snapshot.varietyCode} ${s.snapshot.year} R${s.snapshot.harvestNumber}`, `${unusedIds.size} supprimé(s), ${used.length} révoqué(s)${backup ? ` ; sauvegarde ${backup}` : ""}`);
  return { deleted: unusedIds.size, revoked: used.length, backup };
}

function revokeCode(store, actor, p) {
  const c = need(find(store.clientCodes, p.id), "Code");
  if (c.status !== "active") throw new GestionError("Ce code n'est pas actif.", 409);
  c.status = "revoked";
  c.revokedAt = now();
  c.revokeReason = str(p.reason, 200) || "révocation manuelle";
  audit(store, actor, "code.revocation", c.hint, c.revokeReason);
  return { ok: true };
}

/**
 * Vérification PUBLIQUE d'un code client. Toute cause de refus renvoie la
 * même réponse (« not_found ») pour ne pas révéler l'existence d'un code.
 */
/** Contenant (06/12) : « Bocal » par défaut ; l'ancien « Pot » devient « Bocal ». */
function bocalType(t) {
  const v = str(t, 80);
  return !v || /^pots?$/i.test(v) ? "Bocal" : v;
}
/** Validité d'un code client : 6 mois à compter de la première utilisation. */
export const CODE_VALIDITY_MONTHS = 6;
/** Mois calendaires ; fin de mois ramenée au dernier jour (31 août + 6 mois = 28/29 février). */
export function validUntil(firstUsedAt, months = CODE_VALIDITY_MONTHS) {
  const t = Date.parse(firstUsedAt || "");
  if (!Number.isFinite(t)) return null;
  const d = new Date(t);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + (Number(months) || CODE_VALIDITY_MONTHS));
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString();
}
/** Durée retenue à la PREMIÈRE connexion (jamais rétroactive) ; 6 mois par défaut. */
const monthsOf = (rec) => rec?.validityMonths || CODE_VALIDITY_MONTHS;
const settingMonths = (store) => store.settings.codeValidityMonths || CODE_VALIDITY_MONTHS;
function stillValid(firstUsedAt, at = Date.now(), months = CODE_VALIDITY_MONTHS) {
  const u = validUntil(firstUsedAt, months);
  return !u || Date.parse(u) > at;
}
export async function verifyClientCode(dataset, input) {
  const normalized = normalizeClientCode(input);
  if (normalized.length < 8) return { ok: false };
  const hash = hashClientCode(normalized);
  return withStore(dataset, (store) => {
    const c = store.clientCodes.find((x) => sameHash(x.codeHash, hash));
    if (!c) return { ok: false };
    const refuse = (reason) => {
      audit(store, "public", "code.refus", c.hint, reason);
      return { ok: false };
    };
    if (c.status !== "active") return refuse("révoqué");
    if (c.expiresAt && Date.parse(c.expiresAt) + 86400000 <= Date.now()) return refuse("expiré");
    // Décision du 06/12 (révisée) : un code est utilisable pendant 6 mois à
    // compter de sa première utilisation ; ensuite « Code expiré » (contacter
    // La Maison).
    if (c.usageCount > 0 && !stillValid(c.firstUsedAt, Date.now(), monthsOf(c))) {
      audit(store, "public", "code.expire", c.hint);
      return { ok: false, reason: "expired" };
    }
    c.usageCount += 1;
    if (!c.firstUsedAt) { c.firstUsedAt = now(); c.validityMonths = settingMonths(store); }
    c.lastUsedAt = now();
    audit(store, "public", "code.utilisation", c.hint, scopeLabel(store, c.scopeType, c.scopeId));
    return { ...clientPayload(store, c.scopeType, c.scopeId), access: accessInfo("code", c.id, c.firstUsedAt, monthsOf(c)) };
  });
}

/** Dates d'accès montrées au client (section VII) et durée de la session. */
function accessInfo(kind, id, firstAccessAt, months = CODE_VALIDITY_MONTHS) {
  return { kind, id, firstAccessAt: firstAccessAt || null, expiresAt: validUntil(firstAccessAt, months), validityMonths: months };
}

/**
 * Reprise de l'espace client par la session (changement de langue, retour
 * sur la page) : LECTURE SEULE. Aucune utilisation comptée, aucune date
 * modifiée ; les mêmes contrôles que la saisie du code (accès donné, code
 * actif, 6 mois non dépassés).
 */
export function resumeClientAccess(dataset, kind, id) {
  const store = readStore(dataset);
  if (kind === "instance") {
    const i = find(store.instances, id);
    if (!i || i.status === "annule" || !i.clientAccess || i.blocked) return { ok: false };
    if (!stillValid(i.usedAt, Date.now(), monthsOf(i))) return { ok: false, reason: "expired" };
    return { ...clientPayload(store, "instance", i.id), access: accessInfo("instance", i.id, i.usedAt, monthsOf(i)) };
  }
  if (kind === "code") {
    const c = find(store.clientCodes, id);
    if (!c || c.status !== "active") return { ok: false };
    if (c.expiresAt && Date.parse(c.expiresAt) + 86400000 <= Date.now()) return { ok: false };
    if (!stillValid(c.firstUsedAt, Date.now(), monthsOf(c))) return { ok: false, reason: "expired" };
    return { ...clientPayload(store, c.scopeType, c.scopeId), access: accessInfo("code", c.id, c.firstUsedAt, monthsOf(c)) };
  }
  return { ok: false };
}

// ── V5.1 : accès client à double vérification (e-mail + SMS) ─────────────────────────────────
//
// Activé par le paramètre settings.clientOtp (désactivé par défaut). Tant qu'il est désactivé,
// l'ancien parcours (accès donné par l'administration, code produit seul) reste inchangé :
// aucun client existant n'est bloqué. Activation réservée à un environnement où l'envoi ET la
// réception des e-mails et des SMS ont été validés (phrase de confirmation + fournisseur SMS prêt).
//
// Première activation : code gravé → e-mail → téléphone → code e-mail (XXX-123-E1) → code SMS
// (6 chiffres) → « ACTIVER MON ESPACE CLIENT ». Les deux vérifications appartiennent au même
// parcours (identifiant aléatoire, 30 minutes) et sont contrôlées par le serveur au moment de
// l'activation, qui est atomique (file d'écriture du store) et exclusive.
//
// Le code gravé est prévisible : la double vérification prouve seulement la maîtrise d'une adresse
// et d'un numéro, pas la possession du coffret. D'où l'association préalable (V5.1 §10) : par
// défaut, un coffret ne s'active que si l'administration a enregistré l'adresse ou le numéro du
// client, et un contact enregistré ne peut pas être remplacé par le parcours public.
//
// Connexions suivantes : code gravé + adresse e-mail déjà vérifiée → code e-mail seul. Le code
// gravé seul n'ouvre jamais de session. Réponses publiques identiques quel que soit l'état réel du
// coffret (aucune énumération des codes, des adresses ni des numéros).
const JOURNEY_TTL_MS = 30 * 60 * 1000;
const MAX_SENDS_PER_CHANNEL = 5; // par parcours et par canal
const SMS_MAX_PER_PHONE_HOUR = 3; // protection contre les dépenses massives de SMS
const JOURNEY_LANGS = ["fr", "en", "ar", "zh", "ja", "ko"];

const openActivation = (store, instanceId, at = Date.now()) =>
  (store.journeys || []).some((j) => j.instanceId === instanceId && j.kind === "activation" && j.status === "open" && Date.parse(j.expiresAt) > at);

/** État d'un code produit (V5 §22, V5.1 §04). Avec le store : « verification » si un parcours est en cours. */
export function instanceState(i, at = Date.now(), store = null) {
  if (!i || i.status === "annule") return "supprime";
  if (i.blocked) return "bloque";
  const a = i.attribution;
  if (a && a.status === "active") return a.expiresAt && Date.parse(a.expiresAt) <= at ? "expire" : "active";
  if (i.clientAccess) return i.usedAt && !stillValid(i.usedAt, at, monthsOf(i)) ? "expire" : "herite";
  if (store && openActivation(store, i.id, at)) return "verification";
  return "disponible";
}
const productMatches = (store, code, choice) => {
  const n = normalizeProductCode(code);
  if (n.length < 5) return [];
  let list = store.instances.filter((i) => i.status !== "annule" && normalizeProductCode(i.commercialReference) === n);
  if (choice) list = list.filter((i) => i.id === choice);
  return list;
};
const choiceInfo = (store) => (i) => {
  const s = find(store.series, i.seriesId);
  const h = s && find(store.harvests, s.harvestId);
  const y = h && find(store.years, h.yearId);
  return { choice: i.id, year: y?.year || null, harvestNumber: h?.number || null, variety: find(store.varieties, s?.varietyId)?.name || "" };
};

/** Motif de refus d'une première activation (null = autorisée). Relu à l'activation. */
function activationBlocker(store, i, email, e164) {
  const st = instanceState(i);
  if (st === "bloque" || st === "supprime" || st === "expire") return st;
  if (i.attribution?.status === "active") return "coffret attribué à un autre client";
  const recE = normalizeEmail(i.clientEmail || "");
  const recP = i.clientPhone || "";
  if (recE && recE !== email) return "adresse différente de celle enregistrée pour le coffret";
  if (recP && recP !== e164) return "numéro différent de celui enregistré pour le coffret";
  if (store.settings.clientPreassociation !== false && !recE && !recP) return "aucun contact associé au coffret";
  return null;
}

const sendsWithin = (store, field, key, ms, channel) => {
  const at = Date.now();
  return (store.otpSends || []).filter((s) => s[field] === key && (!channel || s.channel === channel) && at - Date.parse(s.at) < ms).length;
};

/** Émet un nouveau code pour un canal ; renvoie l'ordre d'envoi destiné à la route (jamais au navigateur). */
function issueCode(store, j, ch) {
  const c = j.channels[ch];
  const otp = ch === "sms" ? generateSmsOtp() : generateOtp();
  c.sends = (c.sends || 0) + 1;
  c.salt = `${j.id}:${ch}:${c.sends}`;
  c.hash = hashOtp(c.salt, otp);
  c.sentAt = now();
  c.expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();
  c.attempts = 0;
  store.otpSends = [...(store.otpSends || []).filter((s) => Date.now() - Date.parse(s.at) < 86400000), { at: c.sentAt, channel: ch, emailKey: j.emailKey, phoneKey: j.phoneKey || null }];
  const i = find(store.instances, j.instanceId);
  return { channel: ch, to: ch === "sms" ? j.phone : j.email, otp, lang: j.lang, reference: i?.commercialReference || "" };
}

const publicJourney = (j) => ({
  journey: j.id,
  kind: j.kind,
  channels: Object.keys(j.channels),
  verified: Object.entries(j.channels).filter(([, c]) => c.verifiedAt).map(([k]) => k),
  masked: { email: maskEmail(j.email), phone: j.phone ? maskPhone(j.phone) : "" },
  expiresAt: j.expiresAt,
});

/**
 * Étape 1 : code gravé + adresse (+ téléphone pour une première activation).
 * Réponse publique : { ok, journey, channels, masked } — identique pour un coffret inconnu, bloqué ou
 * attribué à un autre client (identifiant aléatoire jamais enregistré). Le champ `send` est réservé à la route.
 */
export async function startClientJourney(dataset, p = {}) {
  const email = normalizeEmail(p.email);
  if (normalizeProductCode(p.code).length < 5 || !isValidEmail(email)) return { ok: false, reason: "invalid" };
  let e164 = null;
  if (p.phone) {
    const ph = normalizePhone(p.dial, p.phone);
    if (!ph.ok) return { ok: false, reason: "invalid_phone" };
    e164 = ph.e164;
  }
  const lang = JOURNEY_LANGS.includes(p.lang) ? p.lang : "fr";
  return withStore(dataset, (store) => {
    if (!store.settings.clientOtp) return { ok: false, reason: "disabled" };
    const list = productMatches(store, p.code, p.choice ? String(p.choice) : null);
    if (list.length > 1) return { ok: true, ambiguous: true, choices: list.map(choiceInfo(store)) };
    const i = list[0];
    const ek = emailKey(email);
    const reconnect = Boolean(i && i.attribution?.status === "active" && i.attribution.emailKey === ek && instanceState(i) === "active");
    if (!reconnect && !e164) return { ok: true, needPhone: true };
    const channels = reconnect ? ["email"] : ["email", "sms"];
    if (channels.includes("sms") && !smsReady()) return { ok: false, reason: "sms_unavailable" };
    const fake = { ok: true, journey: randomUUID(), kind: reconnect ? "reconnect" : "activation", channels, verified: [], masked: { email: maskEmail(email), phone: e164 ? maskPhone(e164) : "" } };
    if (!i) return fake;
    const refuse = (why) => { audit(store, "public", "acces.refus", i.commercialReference, why); return fake; };
    if (!reconnect) {
      if (instanceState(i) === "expire" && i.attribution?.emailKey === ek) {
        audit(store, "public", "acces.expire", i.commercialReference, maskEmail(email));
        return { ...fake, notify: { kind: "expired", to: email, reference: i.commercialReference, lang } };
      }
      const why = activationBlocker(store, i, email, e164);
      if (why) return refuse(why);
    }
    const at = Date.now();
    store.journeys = (store.journeys || []).filter((j) => Date.parse(j.expiresAt) > at - 7 * 86400000);
    const pk = e164 ? phoneKey(e164) : null;
    // Double clic / rechargement : le parcours ouvert identique est réutilisé sans nouvel envoi.
    const same = store.journeys.find((j) => j.status === "open" && j.instanceId === i.id && j.emailKey === ek && (j.phoneKey || null) === (reconnect ? null : pk) && Date.parse(j.expiresAt) > at);
    if (same && Object.values(same.channels).every((c) => c.sentAt && at - Date.parse(c.sentAt) < OTP_RESEND_MS)) return { ok: true, ...publicJourney(same) };
    if (sendsWithin(store, "emailKey", ek, 3600000, "email") >= OTP_MAX_SENDS_PER_HOUR) return refuse("trop d'envois d'e-mails en une heure");
    if (pk && sendsWithin(store, "phoneKey", pk, 3600000, "sms") >= SMS_MAX_PER_PHONE_HOUR) return refuse("trop d'envois de SMS en une heure");
    // Changer d'adresse ou de numéro invalide le parcours précédent du coffret.
    for (const j of store.journeys) if (j.instanceId === i.id && j.status === "open") { j.status = "remplace"; for (const c of Object.values(j.channels)) c.hash = null; }
    const j = {
      id: randomUUID(), kind: reconnect ? "reconnect" : "activation", instanceId: i.id,
      email, emailKey: ek, phone: reconnect ? null : e164, phoneKey: reconnect ? null : pk, lang,
      createdAt: now(), expiresAt: new Date(at + JOURNEY_TTL_MS).toISOString(), status: "open",
      channels: Object.fromEntries(channels.map((ch) => [ch, { hash: null, salt: null, sentAt: null, expiresAt: null, attempts: 0, verifiedAt: null, sends: 0 }])),
    };
    store.journeys.push(j);
    const send = channels.map((ch) => issueCode(store, j, ch));
    audit(store, "public", reconnect ? "acces.reconnexion-envoi" : "acces.activation-envoi", i.commercialReference, [maskEmail(email), j.phone ? maskPhone(j.phone) : ""].filter(Boolean).join(" · "));
    return { ok: true, ...publicJourney(j), send };
  });
}

const liveJourney = (store, id) => {
  const j = (store.journeys || []).find((x) => x.id === String(id || "") && x.status === "open");
  if (!j) return { error: "invalid_otp" };
  if (Date.parse(j.expiresAt) <= Date.now()) { j.status = "expire"; return { error: "expired_journey" }; }
  return { j };
};

/** Langue d'envoi des prochains messages (le changement de langue ne relance jamais le parcours). */
export async function setJourneyLang(dataset, id, lang) {
  if (!JOURNEY_LANGS.includes(lang)) return { ok: false };
  return withStore(dataset, (store) => { const { j } = liveJourney(store, id); if (j) j.lang = lang; return { ok: Boolean(j) }; });
}

/** État public d'un parcours (après changement de langue ou rechargement de la page). */
export function journeyStatus(dataset, id) {
  const store = readStore(dataset);
  const j = (store.journeys || []).find((x) => x.id === String(id || "") && x.status === "open" && Date.parse(x.expiresAt) > Date.now());
  return j ? { ok: true, ...publicJourney(j) } : { ok: false, reason: "invalid_journey" };
}

/** Étape 2 : vérification d'un canal (e-mail ou SMS). Une reconnexion ouvre la session dès l'e-mail vérifié. */
export async function verifyClientChannel(dataset, p = {}) {
  const ch = p.channel === "sms" ? "sms" : "email";
  const v = normalizeOtp(p.otp);
  if (!(ch === "sms" ? SMS_OTP_PATTERN : OTP_PATTERN).test(v)) return { ok: false, reason: "invalid_otp" };
  return withStore(dataset, (store) => {
    if (!store.settings.clientOtp) return { ok: false, reason: "disabled" };
    const { j, error } = liveJourney(store, p.journey);
    if (!j) return { ok: false, reason: error };
    const c = j.channels[ch];
    if (!c) return { ok: false, reason: "invalid_otp" };
    if (c.verifiedAt) return { ok: true, ...publicJourney(j), complete: Object.values(j.channels).every((x) => x.verifiedAt) };
    if (!c.hash) return { ok: false, reason: "expired_otp" };
    if (Date.parse(c.expiresAt) <= Date.now()) { c.hash = null; return { ok: false, reason: "expired_otp" }; }
    if (!sameOtp(c.salt, v, c.hash)) {
      c.attempts += 1;
      if (c.attempts >= OTP_MAX_ATTEMPTS) { c.hash = null; return { ok: false, reason: "locked", attemptsLeft: 0 }; }
      return { ok: false, reason: "invalid_otp", attemptsLeft: OTP_MAX_ATTEMPTS - c.attempts };
    }
    c.verifiedAt = now();
    c.hash = null; // usage unique
    const i = find(store.instances, j.instanceId);
    audit(store, "public", ch === "sms" ? "acces.sms-verifie" : "acces.email-verifie", i?.commercialReference || "", ch === "sms" ? maskPhone(j.phone) : maskEmail(j.email));
    if (j.kind === "reconnect") {
      if (!i || instanceState(i) !== "active" || i.attribution.emailKey !== j.emailKey) { j.status = "refuse"; return { ok: false, reason: "refused" }; }
      j.status = "termine";
      i.attribution.consultations = (i.attribution.consultations || 0) + 1;
      i.attribution.lastConsultAt = now();
      return { ok: true, complete: true, session: j.emailKey };
    }
    return { ok: true, ...publicJourney(j), complete: Object.values(j.channels).every((x) => x.verifiedAt) };
  });
}

/** Renvoi d'un code pour un canal (60 s minimum, 5 envois par parcours, plafonds horaires). */
export async function resendClientChannel(dataset, p = {}) {
  const ch = p.channel === "sms" ? "sms" : "email";
  return withStore(dataset, (store) => {
    if (!store.settings.clientOtp) return { ok: false, reason: "disabled" };
    const { j, error } = liveJourney(store, p.journey);
    if (!j) return { ok: false, reason: error };
    const c = j.channels[ch];
    if (!c || c.verifiedAt) return { ok: false, reason: "invalid" };
    if (ch === "sms" && !smsReady()) return { ok: false, reason: "sms_unavailable" };
    const wait = c.sentAt ? OTP_RESEND_MS - (Date.now() - Date.parse(c.sentAt)) : 0;
    if (wait > 0) return { ok: false, reason: "wait", retryIn: Math.ceil(wait / 1000) };
    if (c.sends >= MAX_SENDS_PER_CHANNEL) return { ok: false, reason: "too_many" };
    if (ch === "email" && sendsWithin(store, "emailKey", j.emailKey, 3600000, "email") >= OTP_MAX_SENDS_PER_HOUR) return { ok: false, reason: "too_many" };
    if (ch === "sms" && sendsWithin(store, "phoneKey", j.phoneKey, 3600000, "sms") >= SMS_MAX_PER_PHONE_HOUR) return { ok: false, reason: "too_many" };
    const send = issueCode(store, j, ch);
    return { ok: true, ...publicJourney(j), send };
  });
}

/** Envoi échoué : le code émis est invalidé (il ne pourra jamais servir) ; le parcours reste ouvert. */
export async function failClientChannel(dataset, p = {}) {
  return withStore(dataset, (store) => {
    const j = (store.journeys || []).find((x) => x.id === String(p.journey || ""));
    const c = j?.channels?.[p.channel === "sms" ? "sms" : "email"];
    if (c && !c.verifiedAt) { c.hash = null; c.sentAt = null; }
    if (j) audit(store, "public", "acces.envoi-echec", find(store.instances, j.instanceId)?.commercialReference || "", `${p.channel === "sms" ? "sms" : "email"} ${String(p.reason || "").slice(0, 40)}`);
    return { ok: true };
  });
}

/** Étape finale : « ACTIVER MON ESPACE CLIENT » — les deux canaux vérifiés, attribution atomique. */
export async function activateClientJourney(dataset, p = {}) {
  return withStore(dataset, (store) => {
    if (!store.settings.clientOtp) return { ok: false, reason: "disabled" };
    const { j, error } = liveJourney(store, p.journey);
    if (!j) return { ok: false, reason: error === "invalid_otp" ? "invalid_journey" : error };
    if (j.kind !== "activation" || !j.channels.email?.verifiedAt || !j.channels.sms?.verifiedAt) return { ok: false, reason: "not_verified" };
    const i = find(store.instances, j.instanceId);
    const why = i ? activationBlocker(store, i, j.email, j.phone) : "coffret introuvable";
    if (why) { j.status = "refuse"; audit(store, "public", "acces.refus", i?.commercialReference || "", why); return { ok: false, reason: "refused" }; }
    // Migration sans perte (V5 §54) : un code déjà consulté par l'ancien parcours garde sa date de
    // première connexion et sa durée ; ses six mois ne redémarrent jamais.
    const t = now();
    const legacy = i.clientAccess && i.usedAt;
    const months = legacy ? monthsOf(i) : settingMonths(store);
    const start = legacy ? i.usedAt : t;
    i.attribution = {
      status: "active", clientId: `cli-${j.emailKey.slice(0, 12)}`,
      email: j.email, emailKey: j.emailKey, phone: j.phone, phoneKey: j.phoneKey,
      emailVerifiedAt: j.channels.email.verifiedAt, phoneVerifiedAt: j.channels.sms.verifiedAt,
      attributedAt: t, activatedAt: start, validityMonths: months, expiresAt: validUntil(start, months),
      consultations: 1, lastConsultAt: t, migratedFromLegacy: Boolean(legacy),
    };
    if (!i.clientEmail) i.clientEmail = j.email;
    if (!i.clientPhone) i.clientPhone = j.phone;
    i.updatedAt = t;
    j.status = "active";
    for (const o of store.journeys) if (o !== j && o.instanceId === i.id && o.status === "open") o.status = "remplace";
    audit(store, "public", "code.attribution", i.commercialReference, `${maskEmail(j.email)} · ${maskPhone(j.phone)}`);
    return { ok: true, session: j.emailKey, expiresAt: i.attribution.expiresAt };
  });
}

/** Parcours à double vérification actif ? (sinon l'ancien parcours reste en service) */
export function clientOtpEnabled(dataset) {
  return Boolean(readStore(dataset).settings.clientOtp);
}

/** Espace d'un client identifié par son adresse vérifiée : tous ses coffrets actifs (filtrés serveur). */
export async function resumeClientEmail(dataset, ek, { count = false } = {}) {
  const work = (store) => {
    const mine = store.instances.filter((i) => i.attribution?.status === "active" && i.attribution.emailKey === ek && i.status !== "annule");
    const live = mine.filter((i) => instanceState(i) === "active");
    if (!live.length) return { ok: false, reason: mine.some((i) => instanceState(i) === "expire") ? "expired" : "no_session" };
    if (count) {
      for (const i of live) {
        const last = Date.parse(i.attribution.lastConsultAt || "");
        if (!Number.isFinite(last) || Date.now() - last > 30 * 60 * 1000) { i.attribution.consultations = (i.attribution.consultations || 0) + 1; i.attribution.lastConsultAt = now(); }
      }
    }
    return mergedClientPayload(store, live);
  };
  return count ? withStore(dataset, work) : work(readStore(dataset));
}

/** Plusieurs coffrets d'un même client : fiches et documents dédoublonnés, une seule « space ». */
function mergedClientPayload(store, instances) {
  const parts = instances.map((i) => clientPayload(store, "instance", i.id));
  const harvestIds = new Set();
  const own = new Set();
  for (const i of instances) for (const path of pathsForScope(store, "instance", i.id)) { if (path.harvestId) harvestIds.add(path.harvestId); own.add(`${path.harvestId}|${path.varietyId}`); }
  const docs = new Map();
  for (const part of parts) for (const d of part.documents) docs.set(d.id, d);
  const first = [...instances].sort((a, b) => a.attribution.activatedAt.localeCompare(b.attribution.activatedAt))[0];
  return {
    ok: true,
    space: publicSpace(store, harvestIds),
    fiches: publicFiches(store, harvestIds, own),
    products: parts.flatMap((part) => part.products),
    documents: [...docs.values()],
    access: { kind: "email", id: first.attribution.emailKey, firstAccessAt: first.attribution.activatedAt, expiresAt: first.attribution.expiresAt, validityMonths: first.attribution.validityMonths },
    honeys: instances.map((i) => {
      const s = find(store.series, i.seriesId);
      return { reference: i.commercialReference, variety: find(store.varieties, s?.varietyId)?.name || "", activatedAt: i.attribution.activatedAt, expiresAt: i.attribution.expiresAt };
    }),
  };
}

// Actions d'administration sur l'accès client (V5 §28-29).
const pickInstances = (store, p) => {
  const ids = Array.isArray(p.instanceIds) ? p.instanceIds.slice(0, 5000).map(String) : [];
  if (!ids.length) throw new GestionError("Aucun code sélectionné.");
  return ids.map((id) => find(store.instances, id)).filter((i) => i && i.status !== "annule");
};
function blockClientAccess(store, actor, p) {
  const list = pickInstances(store, p);
  for (const i of list) { i.blocked = true; i.blockedAt = now(); i.updatedAt = now(); }
  // V5.1 §14 : les parcours en cours sont révoqués ; la session client relit l'état à chaque requête.
  const ids = new Set(list.map((i) => i.id));
  for (const j of store.journeys || []) if (ids.has(j.instanceId) && j.status === "open") { j.status = "revoque"; for (const c of Object.values(j.channels)) c.hash = null; }
  audit(store, actor, "code.blocage", `${list.length} code(s)`, list.slice(0, 20).map((i) => i.commercialReference).join(", "));
  return { blocked: list.length };
}
function unblockClientAccess(store, actor, p) {
  const list = pickInstances(store, p).filter((i) => i.blocked);
  for (const i of list) { i.blocked = false; i.unblockedAt = now(); i.updatedAt = now(); }
  audit(store, actor, "code.deblocage", `${list.length} code(s)`);
  return { unblocked: list.length };
}
/** « DONNER ACCÈS » : seulement après expiration ; le coffret redevient disponible pour une nouvelle période. */
function renewClientAccess(store, actor, p) {
  const list = pickInstances(store, p);
  const done = [];
  for (const i of list) {
    if (instanceState(i) !== "expire") continue;
    if (i.attribution) { i.attributionHistory = [...(i.attributionHistory || []), { ...i.attribution, status: "expired", closedAt: now() }].slice(-10); i.attribution = null; }
    if (i.usedAt) { i.previousUses = [...(i.previousUses || []), i.usedAt].slice(-20); i.usedAt = null; }
    i.updatedAt = now();
    done.push(i.commercialReference);
  }
  if (!done.length) throw new GestionError("« Donner accès » n'est possible qu'après l'expiration de la période de six mois.", 409);
  audit(store, actor, "code.donner-acces", `${done.length} code(s)`, done.slice(0, 20).join(", "));
  return { renewed: done.length };
}

/** Traductions client d'un miel : { en: { description, terroir }, ar: … } (GO I18N). */
const I18N_LANGS = ["en", "ar", "zh", "ja", "ko"];
function cleanTranslations(t) {
  const out = {};
  if (!t || typeof t !== "object") return out;
  for (const l of I18N_LANGS) {
    const d = str(t[l]?.description, 3000);
    const te = str(t[l]?.terroir, 300);
    if (d || te) out[l] = { description: d, terroir: te };
  }
  return out;
}

// ── Espace client modifiable (06/12) ──────────────────────────────────────
// « Modifier l'espace » : message d'accueil (6 langues), images et blocs
// d'informations supplémentaires (pour tous les clients ou pour une récolte).
// Toute modification passe l'espace à « À envoyer » ; l'envoi aux clients
// (codes + lien) le passe à « Envoyé ».
export const SPACE_IMAGE_TARGET = "espace-client";
const SPACE_LANGS = ["fr", "en", "ar", "zh", "ja", "ko"];
function spaceOf(store, create = false) {
  const empty = { status: "brouillon", welcome: {}, images: [], blocks: [], updatedAt: null, sentAt: null, sentCount: 0 };
  if (!store.clientSpace || typeof store.clientSpace !== "object") { if (!create) return empty; store.clientSpace = empty; }
  const sp = store.clientSpace;
  sp.welcome = sp.welcome && typeof sp.welcome === "object" ? sp.welcome : {};
  sp.images = Array.isArray(sp.images) ? sp.images : [];
  sp.blocks = Array.isArray(sp.blocks) ? sp.blocks : [];
  return sp;
}
function markSpaceToSend(sp) { sp.status = "a-envoyer"; sp.updatedAt = now(); }
const langText = (o, max) => Object.fromEntries(SPACE_LANGS.map((l) => [l, str(o?.[l], max)]).filter(([, v]) => v));
function saveClientSpace(store, actor, p) {
  const sp = spaceOf(store, true);
  if (p.welcome !== undefined) sp.welcome = langText(p.welcome, 3000);
  if (p.blocks !== undefined) {
    const list = Array.isArray(p.blocks) ? p.blocks.slice(0, 30) : [];
    sp.blocks = list.map((b) => ({
      id: typeof b.id === "string" && /^[0-9a-f-]{36}$/.test(b.id) ? b.id : randomUUID(),
      harvestId: b.harvestId && find(store.harvests, b.harvestId) ? b.harvestId : null,
      title: langText(b.title, 160), text: langText(b.text, 4000),
    })).filter((b) => b.title.fr || b.text.fr);
  }
  if (p.imageAlts && typeof p.imageAlts === "object") for (const img of sp.images) if (p.imageAlts[img.id] !== undefined) img.alt = str(p.imageAlts[img.id], 160) || img.alt;
  markSpaceToSend(sp);
  audit(store, actor, "espace-client.modification", `${sp.blocks.length} bloc(s), ${sp.images.length} image(s)`);
  return sp;
}
function removeSpaceImage(store, actor, p) {
  const sp = spaceOf(store, true);
  const img = sp.images.find((x) => x.id === p.imageId);
  if (!img) throw new GestionError("Image introuvable.", 404);
  sp.images = sp.images.filter((x) => x.id !== img.id);
  try { unlinkSync(join(imagesDir(), img.file)); } catch { /* déjà absent */ }
  markSpaceToSend(sp);
  audit(store, actor, "espace-client.image-suppression", img.alt);
  return { ok: true };
}
function markClientSpaceSent(store, actor, p) {
  const sp = spaceOf(store, true);
  sp.status = "envoye"; sp.sentAt = now(); sp.sentCount = (sp.sentCount || 0) + (Number(p.count) || 0);
  audit(store, actor, "espace-client.envoi", `${Number(p.count) || 0} destinataire(s)`);
  return sp;
}
/** Contenu de l'espace visible par un client : accueil, images, blocs « tous » et ceux de SES récoltes. */
function publicSpace(store, harvestIds) {
  const sp = spaceOf(store);
  const blocks = sp.blocks.filter((b) => !b.harvestId || harvestIds.has(b.harvestId)).map(({ title, text }) => ({ title, text }));
  if (!Object.keys(sp.welcome).length && !sp.images.length && !blocks.length) return null;
  return { welcome: sp.welcome, images: sp.images.map((x) => ({ file: x.file, alt: x.alt })), blocks };
}
const siteOf = (store, h) => (h?.siteId && (store.harvestSites || []).find((x) => x.id === h.siteId)) || null;
/** Relief et climat du lieu, sans point GPS ni adresse (protection des ruchers). */
function publicTerrain(site) {
  const t = site?.terrain; if (!t || (!t.relief && !t.climate)) return null;
  const r = t.relief, c = t.climate;
  return {
    relief: r ? { altitudeM: r.altitudeM, minM: r.minM, maxM: r.maxM, dropM: r.dropM, slopePct: r.slopePct, slopeDeg: r.slopeDeg, exposure: r.exposure, kind: r.kind, radiusM: r.radiusM } : null,
    climate: c ? { annualMeanC: c.annualMeanC, coolestMonth: c.coolestMonth, coolestC: c.coolestC, warmestMonth: c.warmestMonth, warmestC: c.warmestC, annualRainMm: c.annualRainMm, wettestMonth: c.wettestMonth, driestMonth: c.driestMonth } : null,
  };
}
/** Chiffres de la récolte (MAY-21/22) : saisis (ruches, kg bruts, coffrets) et calculés (bocaux, kg conditionnés). */
function harvestProduction(store, h, v, s) {
  const lines = linesOf(store, h.id);
  const prod = h.production || {};
  const packagedG = lines.reduce((sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.unitWeightG) || 0), 0);
  const out = {
    period: h.period || "",
    description: h.publicDescription || "",
    hivesVisited: prod.hivesVisited ?? null,
    hivesProductive: prod.hivesProductive ?? null,
    rawHoneyKg: prod.rawHoneyKg ?? null,
    boxesCount: prod.boxesCount ?? null,
    jarsTotal: harvestTotal(lines) || null,
    packagedKg: packagedG ? Math.round(packagedG) / 1000 : null,
    varietyJars: v ? varietyTotal(lines, v.id) || null : null,
    unitWeightG: s?.unitWeightG ?? null,
  };
  for (const k of Object.keys(out)) if (out[k] === null || out[k] === "") delete out[k];
  return Object.keys(out).length ? out : null;
}
/** Informations visibles par le client pour un périmètre (miel, année, récolte, codes, images, analyses). */
function clientPayload(store, scopeType, scopeId) {
  const paths = pathsForScope(store, scopeType, scopeId);
  const products = paths.slice(0, 50).map((path) => {
    const h = find(store.harvests, path.harvestId);
    const y = h && find(store.years, h.yearId);
    const v = path.varietyId && find(store.varieties, path.varietyId);
    const s = path.seriesId && find(store.series, path.seriesId);
    const i = path.instanceId && find(store.instances, path.instanceId);
    return {
      reference: i?.commercialReference || "",
      variety: v ? v.name : "",
      scientificName: v ? v.scientificName : "",
      description: v ? v.description || "" : "",
      translations: v ? cleanTranslations(v.translations) : {},
      terroir: v ? v.terroir || "" : "",
      color: v ? v.color || "" : "",
      images: v ? (v.images || []).map((x) => ({ file: x.file, alt: x.alt || v.name })) : [],
      harvest: h ? {
        startTime: h.startTime || "", endTime: h.endTime || "", durationMinutes: h.durationMinutes ?? null,
        weather: h.weather || "", temperatureC: h.temperatureC ?? null, humidityPct: h.humidityPct ?? null,
        place: [h.provenance?.place, h.provenance?.commune, h.provenance?.region].filter(Boolean).join(", "),
        altitude: h.provenance?.altitude || (Number.isFinite(siteOf(store, h)?.altitudeM) ? `${siteOf(store, h).altitudeM} m` : ""),
        terrain: publicTerrain(siteOf(store, h)),
      } : null,
      // Sections II et III du passeport : production et rucher (sans GPS ni adresse).
      apiary: h ? publicApiary(siteOf(store, h)) : null,
      production: h ? harvestProduction(store, h, v, s) : null,
      productType: s?.productType || "",
      productId: s?.productId || null,
      year: y?.year || null,
      harvestNumber: h?.number || null,
      harvestDate: h?.date || "",
    };
  });
  // Regroupement : une série entière ne doit pas lister 89 lignes identiques.
  const grouped = [];
  for (const prod of products) {
    const key = `${prod.variety}|${prod.year}|${prod.harvestNumber}|${prod.productType}`;
    const g = grouped.find((x) => x.key === key);
    if (g) { g.references.push(prod.reference); continue; }
    grouped.push({ key, ...prod, references: prod.reference ? [prod.reference] : [] });
  }
  const docs = documentsForScope(store, scopeType, scopeId);
  const harvestIds = new Set(paths.map((x) => x.harvestId).filter(Boolean));
  const own = new Set(paths.map((x) => `${x.harvestId}|${x.varietyId}`));
  return {
    ok: true,
    space: publicSpace(store, harvestIds),
    // Fiches envoyées vers l'espace client pour la récolte du client (la sienne en premier).
    fiches: publicFiches(store, harvestIds, own),
    products: grouped.map(({ key, reference, ...rest }) => ({
      ...rest,
      referenceCount: rest.references.length,
      references: rest.references.slice(0, 3),
    })),
    documents: docs.map((d) => docView(store, d)),
  };
}
function docView(store, d) {
  return {
    id: d.id, title: d.title, docType: d.docType, analysisDate: d.analysisDate,
    laboratory: d.laboratory, version: d.version, fileName: d.fileName,
    reportReference: d.analysisRef || "", issuedDate: d.issuedDate || "",
    results: d.resultsValidated ? d.results || [] : [],
    allowDownload: Boolean(store.settings.allowDownload && d.allowDownload),
  };
}
const lineOfFiche = (store, f) => find(store.lines, f.lineId) || store.lines.find((l) => l.harvestId === f.harvestId && l.varietyId === f.varietyId) || null;
/** Fiche d'un miel telle que montrée au client (texte, images, provenance, point publiable, analyse). */
function ficheView(store, f, own = false) {
  const h = find(store.harvests, f.harvestId);
  const y = h && find(store.years, h.yearId);
  const v = find(store.varieties, f.varietyId);
  const l = lineOfFiche(store, f);
  const site = (f.siteId && (store.harvestSites || []).find((x) => x.id === f.siteId)) || siteOf(store, h);
  const w = site && h?.gpsgmWeather?.[site.id];
  const d = f.details || {};
  return {
    id: f.id, own,
    variety: v?.name || "", scientificName: v?.scientificName || "",
    botanicalOrigin: v?.botanicalOrigin || "",
    description: d.description || v?.description || "", terroir: v?.terroir || "",
    translations: v ? cleanTranslations(v.translations) : {},
    details: dropEmpty({ collection: d.collection, essence: d.essence, boxEssence: d.boxEssence, origin: d.origin, vintage: d.vintage, characteristics: d.characteristics, botanical: d.botanical, extra: d.extra, translations: d.translations && Object.keys(d.translations).length ? d.translations : null }),
    color: v?.color || "",
    images: v ? (v.images || []).map((x) => ({ file: x.file, alt: x.alt || v.name })) : [],
    year: y?.year || null, harvestNumber: h?.number || null, harvestDate: h?.date || "", period: h?.period || "",
    jars: l?.quantity ?? null, unitWeightG: l?.unitWeightG ?? null,
    jarsTotal: h ? harvestTotal(linesOf(store, h.id)) || null : null,
    production: h ? harvestProduction(store, h, v, null) : null,
    apiary: site ? publicApiary(site) : null,
    relief: publicRelief(site),
    weather: w ? dropEmpty({ ...w, updatedAt: null, observationId: null, date: null, time: null, period: null }) : null,
    location: publicPoint(site),
    documents: l ? documentsForScope(store, "line", l.id).map((doc) => docView(store, doc)) : [],
  };
}
/** Fiches envoyées vers l'espace client ET associées au code (jamais celles d'autres coffrets). */
function publicFiches(store, harvestIds, own = null) {
  return (store.fiches || [])
    .filter((f) => f.published && harvestIds.has(f.harvestId) && (!own || own.has(`${f.harvestId}|${f.varietyId}`)))
    .map((f) => ficheView(store, f, Boolean(own)));
}
/**
 * Fiches telles que le client les verrait (publiées ou non), pour la traduction
 * (écran Admin « Traductions des fiches » et préparation à l'enregistrement).
 */
export function fichesForTranslation(dataset, ficheId = null) {
  const store = readStore(dataset);
  return (store.fiches || []).filter((f) => !ficheId || f.id === ficheId).map((f) => {
    const v = find(store.varieties, f.varietyId);
    const h = find(store.harvests, f.harvestId);
    const y = h && find(store.years, h.yearId);
    return { id: f.id, published: Boolean(f.published), label: [v?.name || "?", y?.year, h ? `récolte ${h.number}` : ""].filter(Boolean).join(" — "), view: ficheView(store, f, true) };
  });
}
/** Aperçu administrateur de l'espace client : toutes les fiches envoyées, sans code. */
export function clientSpacePreview(dataset) {
  const store = readStore(dataset);
  const harvestIds = new Set((store.fiches || []).filter((f) => f.published).map((f) => f.harvestId));
  return { ok: true, preview: true, access: null, space: publicSpace(store, harvestIds), fiches: publicFiches(store, harvestIds), products: [], documents: [] };
}
/** Aperçu administrateur : ce que voit le détenteur d'un code, sans compter d'utilisation ni exiger l'accès ouvert. */
export function previewCodeSpace(dataset, input, choice = null) {
  const n = normalizeProductCode(input);
  if (n.length < 5) return { ok: false };
  const store = readStore(dataset);
  let list = store.instances.filter((i) => i.status !== "annule" && normalizeProductCode(i.commercialReference) === n);
  if (choice) list = list.filter((i) => i.id === choice);
  if (!list.length) return { ok: false };
  if (list.length > 1) {
    return { ok: true, ambiguous: true, choices: list.map((i) => { const s = find(store.series, i.seriesId); const h = s && find(store.harvests, s.harvestId); const y = h && find(store.years, h.yearId); return { choice: i.id, year: y?.year || null, harvestNumber: h?.number || null, variety: find(store.varieties, s?.varietyId)?.name || "" }; }) };
  }
  return { ...clientPayload(store, "instance", list[0].id), preview: true, previewCode: list[0].commercialReference, clientAccess: Boolean(list[0].clientAccess) };
}

/**
 * Espace client : accès par le CODE PRODUIT imprimé (ex. TR001-089/345),
 * décision du 06/12. Le code n'ouvre l'espace que si l'accès a été DONNÉ
 * depuis /admin/gestion (bouton « Donner accès client » ou envoi par
 * e-mail). Le même code pouvant exister dans deux récoltes (l'année et la
 * récolte ne figurent pas dans le code), le client choisit alors la sienne.
 */
export function normalizeProductCode(input) {
  return typeof input === "string" ? input.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 40) : "";
}
export async function verifyProductCode(dataset, input, choice = null) {
  const n = normalizeProductCode(input);
  if (n.length < 5) return { ok: false };
  return withStore(dataset, (store) => {
    const known = store.instances.filter((i) => i.status !== "annule" && i.clientAccess && !i.blocked && normalizeProductCode(i.commercialReference) === n);
    if (!known.length) return { ok: false };
    // 6 mois (06/12, révisé) : un code consulté est marqué « Utilisé » et reste
    // utilisable 6 mois à compter de la première consultation.
    let matches = known.filter((i) => stillValid(i.usedAt, Date.now(), monthsOf(i)));
    if (!matches.length) {
      audit(store, "public", "code.expire", known[0].commercialReference);
      return { ok: false, reason: "expired" };
    }
    const info = (i) => {
      const s = find(store.series, i.seriesId);
      const h = s && find(store.harvests, s.harvestId);
      const y = h && find(store.years, h.yearId);
      const v = s && find(store.varieties, s.varietyId);
      return { choice: i.id, year: y?.year || null, harvestNumber: h?.number || null, variety: v?.name || "" };
    };
    if (choice) matches = matches.filter((i) => i.id === choice);
    if (!matches.length) return { ok: false };
    if (matches.length > 1) return { ok: true, ambiguous: true, choices: matches.map(info) };
    const i = matches[0];
    // Première connexion enregistrée une seule fois (file d'écriture du store : pas de course).
    if (!i.usedAt) { i.usedAt = now(); i.validityMonths = settingMonths(store); }
    i.lastViewedAt = now();
    i.viewCount = (i.viewCount || 0) + 1;
    audit(store, "public", "code.utilisation", i.commercialReference);
    return { ...clientPayload(store, "instance", i.id), access: accessInfo("instance", i.id, i.usedAt, monthsOf(i)) };
  });
}

// ── Documents d'analyse ───────────────────────────────────────────────────
// V5 §17 : une analyse principale par fiche + documents complémentaires typés.
export const DOC_TYPES = ["analyse-eurofins", "rapport-complementaire", "analyse-pollinique", "certificat", "fiche-technique", "autre"];
function docMeta(p, existing = {}) {
  const pick = (key, fn, fallback) => (p[key] !== undefined ? fn(p[key]) : existing[key] ?? fallback);
  const title = pick("title", (v) => str(v, 200), "");
  if (!title) throw new GestionError("Nom du document requis.");
  return {
    title,
    docType: pick("docType", (v) => (DOC_TYPES.includes(v) ? v : "autre"), "analyse-eurofins"),
    analysisRef: pick("analysisRef", (v) => str(v, 120), ""),
    analysisDate: pick("analysisDate", dateOrEmpty, ""),
    laboratory: pick("laboratory", (v) => str(v, 160), "Eurofins"),
    observations: pick("observations", (v) => str(v, 2000), ""),
    allowDownload: pick("allowDownload", Boolean, false),
    // MAY-02 : informations lues dans le rapport puis vérifiées par l'administrateur.
    sampleReference: pick("sampleReference", (v) => str(v, 120), ""),
    product: pick("product", (v) => str(v, 200), ""),
    receivedDate: pick("receivedDate", dateOrEmpty, ""),
    issuedDate: pick("issuedDate", dateOrEmpty, ""),
    results: pick("results", cleanResults, []),
    // Les résultats ne sont montrés au client qu'après validation explicite.
    resultsValidated: pick("resultsValidated", Boolean, false),
  };
}
function savePdf(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw new GestionError("Fichier PDF requis.");
  if (buffer.length > MAX_PDF_BYTES) throw new GestionError("PDF trop volumineux (25 Mo maximum).");
  if (buffer.subarray(0, 5).toString("latin1") !== "%PDF-") throw new GestionError("Le fichier n'est pas un PDF valide.");
  mkdirSync(docsDir(), { recursive: true });
  const fileName = `${randomUUID()}.pdf`;
  writeFileSync(join(docsDir(), fileName), buffer);
  return fileName;
}
// ── Images des miels (V2) ─────────────────────────────────────────────────
// Stockées hors de public/ (data/gestion-images/, jamais écrasé au
// déploiement) et servies par une route : visibles sans reconstruire le site.
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_RE = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;
export function imagesDir() {
  return join(dataDir(), "gestion-images");
}
function imageType(buffer) {
  if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpg";
  if (buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buffer.length > 12 && buffer.subarray(0, 4).toString("latin1") === "RIFF" && buffer.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  return null;
}
export const IMAGE_MIME = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };
export async function addVarietyImage(dataset, actor, varietyId, buffer, alt = "") {
  if (!buffer?.length) throw new GestionError("Image vide.");
  if (buffer.length > MAX_IMAGE_BYTES) throw new GestionError("Image trop lourde (8 Mo maximum).");
  const ext = imageType(buffer);
  if (!ext) throw new GestionError("Format refusé : JPEG, PNG ou WebP uniquement.");
  const file = `${randomUUID()}.${ext}`;
  mkdirSync(imagesDir(), { recursive: true });
  writeFileSync(join(imagesDir(), file), buffer);
  try {
    return await withStore(dataset, (store) => {
      if (varietyId === SPACE_IMAGE_TARGET) {
        const sp = spaceOf(store, true);
        if (sp.images.length >= 12) throw new GestionError("12 images maximum dans l'espace client.");
        const img = { id: randomUUID(), file, alt: str(alt, 160) || "Maya l'abdel", createdAt: now() };
        sp.images.push(img);
        markSpaceToSend(sp);
        audit(store, actor, "espace-client.image-ajout", img.alt);
        return img;
      }
      const v = need(find(store.varieties, varietyId), "Variété");
      v.images = Array.isArray(v.images) ? v.images : [];
      if (v.images.length >= 12) throw new GestionError("12 images maximum par miel.");
      const img = { id: randomUUID(), file, alt: str(alt, 160) || v.name, createdAt: now() };
      v.images.push(img);
      audit(store, actor, "variete.image-ajout", v.code);
      return img;
    });
  } catch (error) {
    try { unlinkSync(join(imagesDir(), file)); } catch { /* déjà absent */ }
    throw error;
  }
}
function removeVarietyImage(store, actor, p) {
  const v = need(find(store.varieties, p.varietyId), "Variété");
  const img = (v.images || []).find((x) => x.id === p.imageId);
  if (!img) throw new GestionError("Image introuvable.", 404);
  v.images = v.images.filter((x) => x.id !== img.id);
  quarantineFile(imagesDir(), img.file, "images");
  audit(store, actor, "variete.image-suppression", v.code);
  return { ok: true };
}
/** Lecture d'une image RÉFÉRENCÉE par un miel du jeu de données (sinon refus). */
export function readVarietyImage(dataset, file) {
  if (!IMAGE_RE.test(String(file))) throw new GestionError("Image introuvable.", 404);
  const store = readStore(dataset);
  if (!store.varieties.some((v) => (v.images || []).some((x) => x.file === file)) && !(store.clientSpace?.images || []).some((x) => x.file === file)) throw new GestionError("Image introuvable.", 404);
  const path = join(imagesDir(), file);
  if (!existsSync(path)) throw new GestionError("Image introuvable.", 404);
  return { buffer: readFileSync(path), type: IMAGE_MIME[file.split(".").pop()] };
}

export async function addDocument(dataset, actor, meta, buffer, originalName) {
  const fileName = savePdf(buffer);
  return withStore(dataset, (store) => {
    const d = { id: randomUUID(), ...docMeta(meta), status: "actif", version: 1, fileName, originalName: str(basename(String(originalName || "")), 160), size: buffer.length, history: [], createdAt: now(), updatedAt: now() };
    store.documents.push(d);
    audit(store, actor, "document.ajout", d.title, `v1, ${Math.round(buffer.length / 1024)} Ko`);
    return d;
  });
}
export async function replaceDocumentFile(dataset, actor, id, buffer, originalName) {
  const fileName = savePdf(buffer);
  return withStore(dataset, (store) => {
    const d = need(find(store.documents, id), "Document");
    // L'ancien fichier est CONSERVÉ (historique), jamais écrasé.
    d.history.push({ version: d.version, fileName: d.fileName, originalName: d.originalName, replacedAt: now(), by: actor });
    d.version += 1;
    d.fileName = fileName;
    d.originalName = str(basename(String(originalName || "")), 160);
    d.size = buffer.length;
    d.updatedAt = now();
    audit(store, actor, "document.remplacement", d.title, `v${d.version}`);
    return d;
  });
}
function updateDocument(store, actor, p) {
  const d = need(find(store.documents, p.id), "Document");
  Object.assign(d, docMeta(p, d), { updatedAt: now() });
  if (p.status !== undefined) d.status = p.status === "archive" ? "archive" : "actif";
  audit(store, actor, p.status === "archive" ? "document.archivage" : "document.modification", d.title);
  return d;
}
function linkDocument(store, actor, p) {
  const d = need(find(store.documents, p.documentId), "Document");
  if (!SCOPES.includes(p.scopeType)) throw new GestionError("Périmètre inconnu.");
  if (!scopeExists(store, p.scopeType, p.scopeId)) throw new GestionError("Périmètre introuvable.", 404);
  const varietyId = p.scopeType === "harvest" && p.varietyId ? need(find(store.varieties, p.varietyId), "Variété").id : null;
  if (varietyId && !linesOf(store, p.scopeId).some((l) => l.varietyId === varietyId)) {
    throw new GestionError("Cette variété n'a aucune ligne de production dans cette récolte.", 409);
  }
  if (store.documentLinks.some((l) => l.documentId === d.id && l.scopeType === p.scopeType && l.scopeId === p.scopeId && (l.varietyId || null) === varietyId)) {
    throw new GestionError("Ce document est déjà associé à ce périmètre.", 409);
  }
  const link = { id: randomUUID(), documentId: d.id, scopeType: p.scopeType, scopeId: p.scopeId, varietyId, createdAt: now(), createdBy: actor };
  store.documentLinks.push(link);
  const vLabel = varietyId ? ` (${find(store.varieties, varietyId).code})` : "";
  audit(store, actor, "document.association", d.title, `${scopeLabel(store, p.scopeType, p.scopeId)}${vLabel}`);
  return link;
}
function unlinkDocument(store, actor, p) {
  const link = need(find(store.documentLinks, p.id), "Association");
  store.documentLinks = store.documentLinks.filter((l) => l.id !== link.id);
  audit(store, actor, "document.dissociation", find(store.documents, link.documentId)?.title || link.documentId, scopeLabel(store, link.scopeType, link.scopeId));
  return { ok: true };
}
/** Fichier d'un document pour l'administrateur (version courante ou historique). */
export function readDocumentFile(dataset, id, version) {
  const store = readStore(dataset);
  const d = need(find(store.documents, id), "Document");
  const v = version ? Number(version) : d.version;
  const fileName = v === d.version ? d.fileName : d.history.find((h) => h.version === v)?.fileName;
  if (!fileName || fileName !== basename(fileName)) throw new GestionError("Version introuvable.", 404);
  const path = join(docsDir(), fileName);
  if (!existsSync(path)) throw new GestionError("Fichier absent du stockage privé.", 404);
  return { buffer: readFileSync(path), title: d.title };
}

// ── Paramètres ────────────────────────────────────────────────────────────
export const CLIENT_OTP_PHRASE = "réception des e-mails et des sms validée";
export const CLIENT_PREASSOC_PHRASE = "attribution sans contact préalable acceptée";
function updateSettings(store, actor, p) {
  const st = store.settings;
  if (p.referenceTemplate !== undefined && p.referenceTemplate !== st.referenceTemplate) {
    const check = validateTemplate(p.referenceTemplate);
    if (!check.ok) throw new GestionError(check.errors.join(" "));
    if (st.referenceFormatValidated) throw new GestionError("Le format est validé : dévalidez-le d'abord (les séries définitives existantes gardent leur format).", 409);
    st.referenceTemplate = p.referenceTemplate;
    st.referenceTemplateVersion += 1;
  }
  if (p.referenceFormatValidated !== undefined) {
    if (p.referenceFormatValidated && p.confirmation !== "format valide par Abdel") {
      throw new GestionError("Saisissez « format valide par Abdel » pour confirmer la validation.");
    }
    st.referenceFormatValidated = Boolean(p.referenceFormatValidated);
  }
  if (p.clientCodeFormat !== undefined) st.clientCodeFormat = sanitizeFormat(p.clientCodeFormat);
  if (p.allowDownload !== undefined) st.allowDownload = Boolean(p.allowDownload);
  // V5 §20 : parcours d'accès par e-mail vérifié ; activation seulement après validation de l'envoi
  // et de la réception des e-mails (phrase de confirmation exigée).
  if (p.clientOtp !== undefined) {
    if (p.clientOtp && !st.clientOtp && p.confirmation !== CLIENT_OTP_PHRASE) throw new GestionError(`Saisissez « ${CLIENT_OTP_PHRASE} » pour activer la double vérification e-mail + SMS.`);
    if (p.clientOtp && !st.clientOtp && !smsReady()) throw new GestionError("Aucun fournisseur de SMS n'est opérationnel : la double vérification ne peut pas être activée.", 409);
    st.clientOtp = Boolean(p.clientOtp);
  }
  if (p.clientPreassociation !== undefined) {
    if (!p.clientPreassociation && st.clientPreassociation !== false && p.confirmation !== CLIENT_PREASSOC_PHRASE) throw new GestionError(`Saisissez « ${CLIENT_PREASSOC_PHRASE} » pour autoriser l'activation d'un coffret sans contact enregistré.`);
    st.clientPreassociation = Boolean(p.clientPreassociation);
  }
  // MAY-04 : durée de validité des PROCHAINES premières connexions (les accès déjà ouverts gardent la leur).
  if (p.codeValidityMonths !== undefined) st.codeValidityMonths = intOrNull(p.codeValidityMonths, { min: 1, max: 60 }) ?? CODE_VALIDITY_MONTHS;
  if (p.weatherPlace !== undefined) st.weatherPlace = str(p.weatherPlace, 160);
  if (p.weatherLat !== undefined) st.weatherLat = p.weatherLat === "" || p.weatherLat === null ? null : numOrNull(p.weatherLat, { min: -90, max: 90 });
  if (p.weatherLon !== undefined) st.weatherLon = p.weatherLon === "" || p.weatherLon === null ? null : numOrNull(p.weatherLon, { min: -180, max: 180 });
  audit(store, actor, "parametres.modification", "paramètres", JSON.stringify({ template: st.referenceTemplate, valide: st.referenceFormatValidated, format: st.clientCodeFormat, telechargement: st.allowDownload, doubleVerification: Boolean(st.clientOtp), associationPrealable: st.clientPreassociation !== false }));
  return st;
}

// ── Météo relevée au moment de la récolte ─────────────────────────────────
// Le jour de la récolte, sur place : « ENREGISTRER LES INFORMATIONS MÉTÉO ».
// Le serveur interroge l'API Open-Meteo (gratuite, sans clé) et CONSIGNE le
// relevé horodaté (heure serveur + heure d'observation de l'API). Lors de la
// saisie de la récolte, ce relevé est rattaché : la météo de la fiche est
// celle du moment réel de la récolte, pas un souvenir saisi après coup.
// Position arrondie à 0,01° (~1 km) avant tout envoi.
const WMO_FR = {
  0: "Ciel dégagé", 1: "Plutôt dégagé", 2: "Partiellement nuageux", 3: "Couvert",
  45: "Brouillard", 48: "Brouillard givrant",
  51: "Bruine légère", 53: "Bruine", 55: "Bruine forte", 56: "Bruine verglaçante", 57: "Bruine verglaçante forte",
  61: "Pluie faible", 63: "Pluie", 65: "Pluie forte", 66: "Pluie verglaçante", 67: "Pluie verglaçante forte",
  71: "Neige faible", 73: "Neige", 75: "Neige forte", 77: "Grains de neige",
  80: "Averses faibles", 81: "Averses", 82: "Averses violentes", 85: "Averses de neige", 86: "Fortes averses de neige",
  95: "Orage", 96: "Orage avec grêle", 99: "Orage violent avec grêle",
};
export function weatherLabel(code) {
  return WMO_FR[code] ?? "Conditions inconnues";
}
export async function recordWeather(dataset, actor, p = {}) {
  const store0 = readStore(dataset);
  const st = store0.settings;
  let pos;
  const phoneLat = numOrNull(p.lat, { min: -90, max: 90 });
  const phoneLon = numOrNull(p.lon, { min: -180, max: 180 });
  if (p.siteId) {
    pos = weatherPosition(store0, { siteId: siteIdOf(store0, p.siteId) });
  } else if (phoneLat !== null && phoneLon !== null && p.lat !== "" && p.lon !== "") {
    pos = { lat: round6(phoneLat), lon: round6(phoneLon), altitudeM: null, positionSource: "gps", place: "", siteId: null };
  } else {
    pos = weatherPosition(store0);
  }
  if (!pos) throw new GestionError("Position inconnue : choisissez un lieu de récolte (Paramètres → Lieux de récolte) ou autorisez la localisation du téléphone.");
  const { lat, lon, positionSource } = pos;
  // Moment de la récolte (06/12, révisé) : « YYYY-MM-DDTHH:MM », heure de La
  // Réunion. Sans moment, ou à moins de 20 min de maintenant : relevé en
  // direct. Sinon : météo de CE moment précis (valeurs horaires interpolées
  // à la minute), pas celle du moment du clic.
  const at = parseHarvestMoment(p.at);
  if (p.at && at === null) throw new GestionError("Moment de la récolte invalide (date et heure attendues).", 422);
  if (at !== null && at > Date.now() + 20 * 60000) throw new GestionError("Le moment de la récolte est dans le futur : la météo ne peut pas encore être relevée.", 422);
  if (at !== null && Date.now() - at > 20 * 60000) return recordWeatherAt(dataset, actor, p, pos, at);
  // Point GPS exact du lieu (et son altitude si connue : le modèle corrige
  // température et humidité selon l'altitude, décisif à La Réunion).
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}${elevationParam(pos.altitudeM)}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,surface_pressure&timezone=auto`;
  let data;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
  } catch {
    throw new GestionError("Service météo injoignable pour le moment : réessayez dans quelques instants.", 502);
  }
  const c = data?.current;
  if (!c || typeof c.temperature_2m !== "number") throw new GestionError("Réponse météo incomplète : réessayez.", 502);
  return withStore(dataset, (store) => {
    store.weatherReadings = Array.isArray(store.weatherReadings) ? store.weatherReadings : [];
    const r = {
      id: randomUUID(), takenAt: now(), observedAt: str(c.time, 20), timezone: str(data.timezone, 60),
      lat, lon, positionSource, siteId: pos.siteId, altitudeM: pos.altitudeM ?? null, place: str(p.place, 160) || pos.place || (positionSource === "rucher" ? st.weatherPlace : ""),
      source: "Open-Meteo", weatherCode: c.weather_code ?? null, weather: weatherLabel(c.weather_code),
      temperatureC: c.temperature_2m, apparentC: c.apparent_temperature ?? null, humidityPct: c.relative_humidity_2m ?? null,
      precipitationMm: c.precipitation ?? null, cloudCoverPct: c.cloud_cover ?? null, windKmh: c.wind_speed_10m ?? null,
      windDirDeg: c.wind_direction_10m ?? null, pressureHpa: c.surface_pressure ?? null,
      note: str(p.note, 300), harvestId: null, createdBy: actor,
    };
    store.weatherReadings.unshift(r);
    audit(store, actor, "meteo.releve", `${r.weather} ${r.temperatureC} °C`, `${lat}, ${lon} (${positionSource})`);
    if (p.harvestId && find(store.harvests, p.harvestId)) attachWeather(store, actor, { readingId: r.id, harvestId: p.harvestId });
    return r;
  });
}

// Heure de La Réunion (UTC+4, sans heure d'été) pour le moment de la récolte.
const HARVEST_TZ = "Indian/Reunion";
function tzOffsetMs(tz, utcMs) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
    .formatToParts(new Date(utcMs)).map((x) => [x.type, x.value]));
  return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second) - utcMs;
}
/** « 2026-12-06T09:30 » (heure de La Réunion) → instant UTC en ms, ou null. */
export function parseHarvestMoment(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(v || "").trim());
  if (!m) return null;
  const naive = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  if (!Number.isFinite(naive) || new Date(naive).toISOString().slice(0, 16) !== `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`) return null;
  return naive - tzOffsetMs(HARVEST_TZ, naive);
}
/** Météo d'un moment passé précis : interpolation linéaire entre les deux heures qui l'encadrent. */
async function recordWeatherAt(dataset, actor, p, pos, at) {
  const { lat, lon } = pos;
  const local = new Date(at + tzOffsetMs(HARVEST_TZ, at));
  const date = local.toISOString().slice(0, 10);
  const next = new Date(at + 3600000 + tzOffsetMs(HARVEST_TZ, at + 3600000)).toISOString().slice(0, 10);
  if (Date.parse(`${date}T00:00:00Z`) < Date.parse("1940-01-01T00:00:00Z")) throw new GestionError("Date trop ancienne pour les archives météo (1940 minimum).", 422);
  const recent = (Date.now() - at) / 86400000 <= 60;
  const base = recent ? "https://api.open-meteo.com/v1/forecast" : "https://archive-api.open-meteo.com/v1/archive";
  const url = `${base}?latitude=${lat}&longitude=${lon}${elevationParam(pos.altitudeM)}&start_date=${date}&end_date=${next}&hourly=${HOURLY}&timezone=${encodeURIComponent(HARVEST_TZ)}`;
  let data;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
  } catch {
    throw new GestionError("Service météo injoignable pour le moment : réessayez dans quelques instants.", 502);
  }
  const H = data?.hourly;
  if (!H || !Array.isArray(H.time)) throw new GestionError("Données météo indisponibles pour ce moment.", 502);
  const key = local.toISOString().slice(0, 13);                // « YYYY-MM-DDTHH » local
  const i0 = H.time.findIndex((t) => String(t).slice(0, 13) === key);
  if (i0 < 0) throw new GestionError("Données météo indisponibles pour ce moment.", 502);
  const f = local.getUTCMinutes() / 60, i1 = Math.min(i0 + 1, H.time.length - 1);
  const lerp = (k) => { const a = H[k]?.[i0], b = H[k]?.[i1]; if (typeof a !== "number") return null; return typeof b === "number" ? Math.round((a + (b - a) * f) * 10) / 10 : a; };
  const temperatureC = lerp("temperature_2m");
  if (temperatureC === null) throw new GestionError("Données météo incomplètes pour ce moment : réessayez plus tard.", 502);
  const code = (f < 0.5 ? H.weather_code?.[i0] : H.weather_code?.[i1]) ?? H.weather_code?.[i0] ?? null;
  const st = readStore(dataset).settings;
  return withStore(dataset, (store) => {
    store.weatherReadings = Array.isArray(store.weatherReadings) ? store.weatherReadings : [];
    const r = {
      id: randomUUID(), kind: "moment", takenAt: now(), observedAt: local.toISOString().slice(0, 16), timezone: HARVEST_TZ,
      lat, lon, positionSource: pos.positionSource, siteId: pos.siteId, altitudeM: pos.altitudeM ?? null,
      place: str(p.place, 160) || pos.place || (pos.positionSource === "rucher" ? st.weatherPlace : ""),
      source: recent ? "Open-Meteo (heures passées, moment de la récolte)" : "Open-Meteo (archives, moment de la récolte)",
      weatherCode: code, weather: weatherLabel(code), temperatureC, apparentC: lerp("apparent_temperature"), humidityPct: lerp("relative_humidity_2m"),
      precipitationMm: typeof H.precipitation?.[i0] === "number" ? H.precipitation[i0] : null, cloudCoverPct: lerp("cloud_cover"),
      windKmh: lerp("wind_speed_10m"), windDirDeg: lerp("wind_direction_10m"), pressureHpa: lerp("surface_pressure"),
      note: str(p.note, 300) || "Météo du moment de la récolte", harvestId: null, createdBy: actor,
    };
    store.weatherReadings.unshift(r);
    audit(store, actor, "meteo.moment", r.observedAt.replace("T", " "), `${r.weather} ${r.temperatureC} °C`);
    if (p.harvestId && find(store.harvests, p.harvestId)) attachWeather(store, actor, { readingId: r.id, harvestId: p.harvestId });
    return r;
  });
}
/**
 * Météo POST-SAISIE (06/12) : quand la récolte est saisie après coup sans
 * relevé sur place, la météo réelle du jour et des heures de récolte est
 * reconstituée depuis les archives horaires Open-Meteo, à la position du
 * rucher (Paramètres), puis rattachée à la fiche avec la mention
 * « reconstituée ». Un relevé fait sur place n'est jamais remplacé.
 */
const HOURLY = "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,surface_pressure";
const avg = (xs) => { const v = xs.filter((x) => typeof x === "number"); return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null; };
function dominantCode(codes) {
  const n = new Map();
  for (const c of codes) if (typeof c === "number") n.set(c, (n.get(c) || 0) + 1);
  let best = null;
  for (const [c, k] of n) if (best === null || k > n.get(best) || (k === n.get(best) && c > best)) best = c;
  return best;
}
export async function reconstructWeather(dataset, actor, p = {}) {
  const store0 = readStore(dataset);
  const h0 = need(find(store0.harvests, p.harvestId), "Récolte");
  const current = h0.weatherReadingId && (store0.weatherReadings || []).find((x) => x.id === h0.weatherReadingId);
  if (current && current.kind !== "historique" && current.kind !== "moment") throw new GestionError("Cette récolte a déjà une météo relevée sur place : elle est conservée comme preuve.", 409);
  const date = String(h0.date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new GestionError("Renseignez d'abord la date de la récolte (Modifier la récolte).", 422);
  const day = Date.parse(`${date}T00:00:00Z`);
  const today = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  if (day > today) throw new GestionError("La date de la récolte est dans le futur : la météo ne peut pas encore être reconstituée.", 422);
  if (day < Date.parse("1940-01-01T00:00:00Z")) throw new GestionError("Date trop ancienne pour les archives météo (1940 minimum).", 422);
  const pos = weatherPosition(store0, { harvest: h0 });
  if (!pos) throw new GestionError("Choisissez d'abord le lieu de récolte de cette récolte (point GPS, Paramètres → Lieux de récolte) : il sert à retrouver la météo du jour.", 422);
  const { lat, lon } = pos;
  const hourOf = (t, d) => { const m = /^(\d{1,2}):/.exec(String(t || "")); return m ? Math.min(23, Number(m[1])) : d; };
  const startH = hourOf(h0.startTime, 9);
  const endH = Math.max(startH, hourOf(h0.endTime, h0.startTime ? startH : 12));
  // Archives (délai de quelques jours) ; pour les jours récents, l'API
  // de prévision donne aussi les heures passées.
  const recent = (today - day) / 86400000 <= 60;
  const base = recent ? "https://api.open-meteo.com/v1/forecast" : "https://archive-api.open-meteo.com/v1/archive";
  const url = `${base}?latitude=${lat}&longitude=${lon}${elevationParam(pos.altitudeM)}&start_date=${date}&end_date=${date}&hourly=${HOURLY}&timezone=auto`;
  let data;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
  } catch {
    throw new GestionError("Service météo injoignable pour le moment : réessayez dans quelques instants.", 502);
  }
  const H = data?.hourly;
  if (!H || !Array.isArray(H.time)) throw new GestionError("Archives météo indisponibles pour cette date.", 502);
  const idx = H.time.map((t, i) => ({ h: Number(String(t).slice(11, 13)), i })).filter((x) => x.h >= startH && x.h <= endH).map((x) => x.i);
  const pick = (k) => idx.map((i) => H[k]?.[i]);
  const temps = pick("temperature_2m").filter((x) => typeof x === "number");
  if (!temps.length) throw new GestionError("Archives météo incomplètes pour ces heures : réessayez plus tard.", 502);
  const code = dominantCode(pick("weather_code"));
  const rain = pick("precipitation").filter((x) => typeof x === "number");
  const pad = (n) => String(n).padStart(2, "0");
  return withStore(dataset, (store) => {
    store.weatherReadings = Array.isArray(store.weatherReadings) ? store.weatherReadings : [];
    const h = need(find(store.harvests, p.harvestId), "Récolte");
    const r = {
      id: randomUUID(), kind: "historique", takenAt: now(), observedAt: `${date}T${pad(startH)}:00`, period: `${pad(startH)}:00–${pad(endH)}:59`,
      timezone: str(data.timezone, 60), lat, lon, positionSource: pos.positionSource, siteId: pos.siteId, altitudeM: pos.altitudeM ?? null, place: pos.place || "",
      source: recent ? "Open-Meteo (heures passées)" : "Open-Meteo (archives)", weatherCode: code, weather: weatherLabel(code),
      temperatureC: avg(temps), apparentC: avg(pick("apparent_temperature")), humidityPct: avg(pick("relative_humidity_2m")),
      precipitationMm: rain.length ? Math.round(rain.reduce((a, b) => a + b, 0) * 10) / 10 : null, cloudCoverPct: avg(pick("cloud_cover")),
      windKmh: avg(pick("wind_speed_10m")), windDirDeg: avg(pick("wind_direction_10m")), pressureHpa: avg(pick("surface_pressure")),
      note: "Météo reconstituée après la récolte", harvestId: null, createdBy: actor,
    };
    // Une reconstitution précédente est remplacée (jamais un relevé sur place).
    store.weatherReadings = store.weatherReadings.filter((x) => !(x.harvestId === h.id && x.kind === "historique"));
    store.weatherReadings.unshift(r);
    attachWeather(store, actor, { readingId: r.id, harvestId: h.id });
    h.weatherNotes = [`Météo reconstituée (${r.source}) pour le ${date}, ${r.period}, ${pos.positionSource === "lieu" ? `lieu de récolte « ${pos.place} »` : "position par défaut"}`,
      r.windKmh !== null ? `vent ${r.windKmh} km/h` : "", r.precipitationMm !== null ? `pluie ${r.precipitationMm} mm` : "",
      r.cloudCoverPct !== null ? `nébulosité ${r.cloudCoverPct} %` : ""].filter(Boolean).join(" · ");
    audit(store, actor, "meteo.reconstitution", `${date} ${r.period}`, `${r.weather} ${r.temperatureC} °C`);
    return { reading: r, harvestId: h.id };
  });
}

/** Rattache un relevé à une récolte : la météo de la fiche devient celle du relevé. */
function attachWeather(store, actor, p) {
  const r = need((store.weatherReadings || []).find((x) => x.id === p.readingId), "Relevé météo");
  const h = need(find(store.harvests, p.harvestId), "Récolte");
  for (const x of store.weatherReadings) if (x.harvestId === h.id && x.id !== r.id) x.harvestId = null;
  r.harvestId = h.id;
  // La récolte prend le lieu du relevé : relief et climat du point passent dans l'espace client.
  if (r.siteId && (store.harvestSites || []).some((x) => x.id === r.siteId)) h.siteId = r.siteId;
  Object.assign(h, {
    weather: r.weather, temperatureC: r.temperatureC, humidityPct: r.humidityPct,
    weatherReadingId: r.id,
    weatherNotes: [
      r.kind === "moment" ? `Météo ${r.source} du ${r.observedAt.slice(8, 10)}/${r.observedAt.slice(5, 7)}/${r.observedAt.slice(0, 4)} à ${r.observedAt.slice(11, 16)} (heure de La Réunion)` : `Relevé ${r.source} du ${new Date(r.takenAt).toLocaleString("fr-FR", { timeZone: r.timezone || "Indian/Reunion" })}`,
      r.windKmh !== null ? `vent ${r.windKmh} km/h` : "", r.precipitationMm !== null ? `pluie ${r.precipitationMm} mm` : "",
      r.cloudCoverPct !== null ? `nébulosité ${r.cloudCoverPct} %` : "",
    ].filter(Boolean).join(" · "),
    updatedAt: now(),
  });
  // Le jour de la récolte est celui du relevé si la date n'est pas encore saisie.
  if (!h.date && r.observedAt) h.date = r.observedAt.slice(0, 10);
  const y = find(store.years, h.yearId);
  audit(store, actor, "meteo.rattachement", `${y?.year} R${h.number}`, `${r.weather} ${r.temperatureC} °C`);
  return h;
}
function deleteWeatherReading(store, actor, p) {
  const r = need((store.weatherReadings || []).find((x) => x.id === p.id), "Relevé météo");
  if (r.harvestId) throw new GestionError("Ce relevé est rattaché à une récolte : il est conservé comme preuve.", 409);
  store.weatherReadings = store.weatherReadings.filter((x) => x.id !== r.id);
  audit(store, actor, "meteo.suppression", `${r.weather} ${r.temperatureC} °C`);
  return { ok: true };
}

// ── Données de démonstration / données communiquées ──────────────────────
const COMMUNICATED_TAN_ROUGE = [
  { number: 1, date: "2026-02-02", startTime: "08:30", endTime: "11:38", weather: "Partiellement nuageux, avec soleil", temperatureC: 28, humidityPct: 61 },
  { number: 2, date: "2026-10-18", startTime: "07:10", endTime: "12:50", weather: "Ensoleillé", temperatureC: 34, humidityPct: 83 },
];
const DEMO_VARIETIES = [
  // Noms scientifiques de démonstration (Cannelle Blanche : à fournir par Abdel).
  { code: "TR", name: "Tan Rouge", scientificName: "Weinmannia tinctoria" },
  { code: "FJ", name: "Fleur Jaune", scientificName: "Hypericum lanceolatum" },
  { code: "CB", name: "Cannelle Blanche", scientificName: "" },
  { code: "BR", name: "Baie Rose", scientificName: "Schinus terebinthifolius" },
];

function ensureYear(store, actor, year) {
  return store.years.find((y) => y.year === year) || createYear(store, actor, { year });
}
function ensureVariety(store, actor, code, name, scientificName = "") {
  return store.varieties.find((v) => v.code === code) || createVariety(store, actor, { code, name, scientificName });
}

/**
 * Jeu de DÉMONSTRATION uniquement (refusé sur les données réelles) :
 * récoltes Tan Rouge 1 et 2 communiquées + récolte d'exemple n°3 portant le
 * tableau 345 produits, dont le rattachement réel N'EST PAS confirmé.
 */
function seedDemo(store, actor, _p, dataset) {
  if (dataset !== "demo") throw new GestionError("Le jeu de démonstration ne peut être chargé que dans l'espace démo.", 403);
  if (store.harvests.length) throw new GestionError("L'espace démo contient déjà des données : réinitialisez-le d'abord.", 409);
  const y = ensureYear(store, actor, 2026);
  const vs = DEMO_VARIETIES.map((v) => ensureVariety(store, actor, v.code, v.name, v.scientificName));
  for (const h of COMMUNICATED_TAN_ROUGE) {
    createHarvest(store, actor, { yearId: y.id, ...h, title: `Tan Rouge — récolte ${h.number}`, status: "realisee", observations: "Données communiquées (Tan Rouge uniquement)." });
  }
  const h3 = createHarvest(store, actor, { yearId: y.id, number: 3, title: "EXEMPLE — rattachement des 345 produits non confirmé", status: "conditionnee", observations: "Tableau de production communiqué ; année et numéro de récolte réels à confirmer (décision 3)." });
  [89, 56, 98, 102].forEach((q, i) => upsertLine(store, actor, { harvestId: h3.id, varietyId: vs[i].id, productType: "Bocal", quantity: q, unitWeightG: 50 }));
  audit(store, actor, "demo.chargement", "jeu de démonstration");
  return { ok: true };
}
function resetDemo(store, actor, _p, dataset) {
  if (dataset !== "demo") throw new GestionError("Opération réservée à l'espace démo.", 403);
  const fresh = { ...store, years: [], varieties: [], harvests: [], lines: [], series: [], instances: [], clientCodes: [], documents: [], documentLinks: [] };
  Object.assign(store, fresh);
  audit(store, actor, "demo.reinitialisation", "jeu de démonstration");
  return { ok: true };
}
/** Données réelles : import EXPLICITE (bouton) des récoltes Tan Rouge communiquées, sans quantités. */
function importCommunicatedTanRouge(store, actor) {
  const y = ensureYear(store, actor, 2026);
  const v = ensureVariety(store, actor, "TR", "Tan Rouge");
  const created = [];
  for (const h of COMMUNICATED_TAN_ROUGE) {
    if (store.harvests.some((x) => x.yearId === y.id && x.number === h.number)) continue;
    created.push(createHarvest(store, actor, { yearId: y.id, ...h, title: `${v.name} — récolte ${h.number}`, status: "realisee", observations: "Données communiquées lors des échanges : à vérifier par Abdel. Quantités non renseignées." }));
  }
  return { created: created.length };
}

/**
 * Assistant « Année | N° de récolte | nombre de produits récoltés », puis les
 * variétés une à une (nom + nombre), puis GÉNÉRER : tout est fait en une
 * seule transaction (année et récolte créées si besoin, variétés nouvelles
 * créées avec code et couleur automatiques, codes générés pour CETTE récolte).
 */
function createHarvestWithCodes(store, actor, p) {
  const yearN = intOrNull(p.year, { min: 2000, max: 2100 });
  if (yearN === null) throw new GestionError("Année requise.");
  const number = intOrNull(p.number, { min: 1, max: 99 });
  if (number === null) throw new GestionError("Numéro de récolte requis (1 à 99).");
  const total = intOrNull(p.total, { min: 1, max: 100000 });
  if (total === null) throw new GestionError("Nombre de produits récoltés requis.");
  const unitWeightG = numOrNull(p.unitWeightG ?? 50, { min: 0, max: 100000 }) ?? 50;
  const list = Array.isArray(p.varieties) ? p.varieties : [];
  if (!list.length) throw new GestionError("Ajoutez au moins une variété.");
  if (list.length > 30) throw new GestionError("30 variétés au maximum par récolte.");
  const seen = new Set();
  const rows = list.map((r, i) => {
    const name = str(r.name, 120);
    if (!name) throw new GestionError(`Variété ${i + 1} : nom requis.`);
    const key = normalizeName(name);
    if (seen.has(key)) throw new GestionError(`La variété « ${name} » est saisie deux fois.`);
    seen.add(key);
    const quantity = intOrNull(r.quantity, { min: 1, max: 100000 });
    if (quantity === null) throw new GestionError(`Variété « ${name} » : nombre de produits requis.`);
    return { name, key, quantity, scientificName: str(r.scientificName, 160) };
  });
  const sum = rows.reduce((n, r) => n + r.quantity, 0);
  if (sum !== total) throw new GestionError(`La somme des variétés (${sum}) ne correspond pas au nombre de produits récoltés (${total}).`);
  const y = ensureYear(store, actor, yearN);
  let h = store.harvests.find((x) => x.yearId === y.id && x.number === number);
  if (h && store.series.some((s) => s.harvestId === h.id && s.status !== "provisoire" && s.status !== "remplacee")) {
    throw new GestionError(`La ${number === 1 ? "1re" : `${number}e`} récolte ${yearN} a déjà des codes définitifs : utilisez « Gérer les codes » pour une réédition.`, 409);
  }
  if (!h) h = createHarvest(store, actor, { yearId: y.id, number, siteId: p.siteId });
  else if (p.siteId) h.siteId = siteIdOf(store, p.siteId);
  const created = [];
  const items = rows.map((r) => {
    let v = store.varieties.find((x) => normalizeName(x.name) === r.key || x.code === r.name.toUpperCase());
    if (!v) {
      v = createVariety(store, actor, { name: r.name, scientificName: r.scientificName });
      created.push({ code: v.code, name: v.name, colorCode: v.colorCode });
    } else {
      if (v.status === "archived") v.status = "active";
      // Le nom scientifique saisi dans le formulaire fait foi.
      if (r.scientificName && r.scientificName !== v.scientificName) v.scientificName = r.scientificName;
    }
    return { varietyId: v.id, quantity: r.quantity, unitWeightG };
  });
  const res = generateHarvest(store, actor, { harvestId: h.id, items });
  if (p.weatherReadingId) attachWeather(store, actor, { readingId: p.weatherReadingId, harvestId: h.id });
  return { ...res, harvestId: h.id, year: yearN, number, total, createdVarieties: created };
}

// ── Fiches de miel (08/12) ────────────────────────────────────────────────
// Ordre de travail : récolte (année, ordre, bocaux) + miels (noms, noms
// scientifiques, bocaux par variété, point GPSGM) -> GÉNÉRER LES FICHES (une
// par miel, sans code) -> GÉNÉRER LES CODES (le bouton s'allume après les
// fiches ; même procédé de codes qu'avant) -> envoi des fiches choisies vers
// l'espace client.
const fichesOf = (store) => { if (!Array.isArray(store.fiches)) store.fiches = []; return store.fiches; };
// Formulaire de récolte enregistré tel quel (brouillon et reprise de la saisie).
function cleanForm(p = {}) {
  const t = (v, m = 160) => str(v, m);
  const rows = (Array.isArray(p.varieties) ? p.varieties : []).slice(0, 60).map((r) => ({
    name: t(r?.name, 120), scientificName: t(r?.scientificName), botanicalOrigin: t(r?.botanicalOrigin, 300),
    quantity: t(r?.quantity, 8), unitWeightG: t(r?.unitWeightG, 10), siteId: t(r?.siteId, 40), info: t(r?.info, 1500),
  }));
  const weather = {};
  for (const [k, w] of Object.entries(p.weather && typeof p.weather === "object" ? p.weather : {}).slice(0, 30)) {
    if (/^[0-9a-f-]{36}$/.test(k)) weather[k] = Object.fromEntries([...WEATHER_KEYS, "temperatureC", "humidityPct", "rainMm"].map((x) => [x, t(w?.[x], x === "notes" || x === "particular" ? 1500 : 160)]));
  }
  // Observation météo CHOISIE pour chaque point (V4 : jamais automatique).
  const weatherObs = {};
  for (const [k, v] of Object.entries(p.weatherObs && typeof p.weatherObs === "object" ? p.weatherObs : {}).slice(0, 30)) {
    if (/^[0-9a-f-]{36}$/.test(k) && /^[0-9a-f-]{36}$/.test(String(v))) weatherObs[k] = String(v);
  }
  return {
    year: t(p.year, 4), number: t(p.number, 4), total: t(p.total, 8), date: t(p.date, 10), period: t(p.period, 120),
    unitWeightG: t(p.unitWeightG, 10), rawHoneyKg: t(p.rawHoneyKg, 12), hivesVisited: t(p.hivesVisited, 8), hivesProductive: t(p.hivesProductive, 8),
    observations: t(p.observations, 3000), siteId: t(p.siteId, 40), varieties: rows, weather, weatherObs,
  };
}
function harvestOfForm(store, actor, p) {
  const yearN = intOrNull(p.year, { min: 2000, max: 2100 });
  if (yearN === null) throw new GestionError("Année de la récolte requise.");
  const number = intOrNull(p.number, { min: 1, max: 999 });
  if (number === null) throw new GestionError("Ordre de la récolte requis (1re, 2e, 3e…).");
  const y = ensureYear(store, actor, yearN);
  const h = store.harvests.find((x) => x.yearId === y.id && x.number === number) || createHarvest(store, actor, { yearId: y.id, number });
  return { h, yearN, number };
}
/** Enregistre la saisie en brouillon (aucun contrôle de répartition) pour la reprendre plus tard. */
function saveHarvestDraft(store, actor, p) {
  const { h, yearN, number } = harvestOfForm(store, actor, p);
  h.form = cleanForm(p);
  h.draftSavedAt = now();
  if (!h.stage) h.stage = "brouillon";
  h.updatedAt = now();
  audit(store, actor, "recolte.brouillon", `${yearN} R${number}`);
  return { harvestId: h.id, stage: h.stage };
}
function generateFiches(store, actor, p) {
  const total = intOrNull(p.total, { min: 1, max: 100000 });
  if (total === null) throw new GestionError("Nombre total de bocaux récoltés requis.");
  const unitWeightG = numOrNull(p.unitWeightG ?? 50, { min: 0, max: 100000 }) ?? 50;
  const defaultSite = siteIdOf(store, p.siteId || null);
  const list = Array.isArray(p.varieties) ? p.varieties : [];
  if (!list.length) throw new GestionError("Ajoutez au moins une variété de miel.");
  if (list.length > 60) throw new GestionError("60 variétés au maximum par récolte.");
  const seen = new Set();
  const rows = list.map((r, i) => {
    const name = str(r.name, 120);
    if (!name) throw new GestionError(`Variété ${i + 1} : nom du miel requis.`);
    const key = normalizeName(name);
    if (seen.has(key)) throw new GestionError(`Le miel « ${name} » est saisi deux fois.`);
    seen.add(key);
    const quantity = intOrNull(r.quantity, { min: 1, max: 100000 });
    if (quantity === null) throw new GestionError(`Miel « ${name} » : nombre de bocaux requis.`);
    return {
      name, key, quantity, scientificName: str(r.scientificName, 160), botanicalOrigin: str(r.botanicalOrigin, 300),
      unitWeightG: numOrNull(r.unitWeightG, { min: 0, max: 100000 }) ?? unitWeightG,
      siteId: siteIdOf(store, r.siteId || null) || defaultSite, info: str(r.info, 1500),
    };
  });
  const sum = rows.reduce((n, r) => n + r.quantity, 0);
  if (sum !== total) throw new GestionError(sum < total ? `Répartition incomplète : ${sum} bocaux attribués sur ${total} (reste ${total - sum}).` : `Dépassement : ${sum} bocaux attribués pour ${total} récoltés (${sum - total} de trop).`);
  const { h, yearN, number } = harvestOfForm(store, actor, p);
  if (store.series.some((s) => s.harvestId === h.id && ["definitive", "cloturee"].includes(s.status))) {
    throw new GestionError(`La ${number === 1 ? "1re" : `${number}e`} récolte ${yearN} a déjà des codes définitifs : ses fiches ne peuvent plus être régénérées (les codes gravés ne changent jamais).`, 409);
  }
  Object.assign(h, harvestFields({ date: p.date ?? h.date, period: p.period ?? h.period, observations: p.observations ?? h.observations, production: { rawHoneyKg: p.rawHoneyKg ?? "", hivesVisited: p.hivesVisited ?? "", hivesProductive: p.hivesProductive ?? "" } }, h));
  if (defaultSite) h.siteId = defaultSite;
  // Météo saisie à la main pour CETTE récolte, point par point.
  for (const [sid, w] of Object.entries(p.weather && typeof p.weather === "object" ? p.weather : {})) {
    if ((store.harvestSites || []).some((x) => x.id === sid)) h.gpsgmWeather = { ...(h.gpsgmWeather || {}), [sid]: { ...cleanHarvestWeather(w), updatedAt: now() } };
  }
  // Observation météo choisie explicitement pour un point : copie figée dans la récolte.
  for (const [sid, oid] of Object.entries(p.weatherObs && typeof p.weatherObs === "object" ? p.weatherObs : {})) {
    const o = observationsOf(store).find((x) => x.id === oid && x.siteId === sid);
    if (o) h.gpsgmWeather = { ...(h.gpsgmWeather || {}), [sid]: weatherSnapshot(o) };
  }
  // Les quantités changent : les codes provisoires de cette récolte sont retirés (à régénérer).
  for (const s of store.series.filter((x) => x.harvestId === h.id && x.status === "provisoire")) deleteProvisionalSeries(store, actor, { id: s.id });
  const created = [];
  const items = rows.map((r) => {
    let v = store.varieties.find((x) => normalizeName(x.name) === r.key || x.code === r.name.toUpperCase());
    if (!v) {
      v = createVariety(store, actor, { name: r.name, scientificName: r.scientificName, botanicalOrigin: r.botanicalOrigin });
      created.push({ code: v.code, name: v.name, colorCode: v.colorCode });
    } else {
      if (v.status === "archived") v.status = "active";
      // Nom scientifique saisi ou validé par le propriétaire : jamais inventé.
      if (r.scientificName && r.scientificName !== v.scientificName) v.scientificName = r.scientificName;
      if (r.botanicalOrigin && r.botanicalOrigin !== v.botanicalOrigin) v.botanicalOrigin = r.botanicalOrigin;
    }
    return { ...r, varietyId: v.id };
  });
  const keep = new Set(items.map((it) => it.varietyId));
  store.lines = store.lines.filter((l) => l.harvestId !== h.id || keep.has(l.varietyId) || store.series.some((s) => s.lineId === l.id));
  store.fiches = fichesOf(store).filter((f) => f.harvestId !== h.id || keep.has(f.varietyId));
  const out = items.map((it) => {
    const existing = store.lines.find((l) => l.harvestId === h.id && l.varietyId === it.varietyId);
    const l = upsertLine(store, actor, { id: existing?.id, harvestId: h.id, varietyId: it.varietyId, productType: existing?.productType, quantity: it.quantity, unitWeightG: it.unitWeightG });
    // Une variété d'une récolte = une fiche ; régénérer ne crée pas de doublon
    // et ne touche jamais aux compléments déjà saisis (details).
    let f = store.fiches.find((x) => x.harvestId === h.id && x.varietyId === it.varietyId);
    if (f) Object.assign(f, { lineId: l.id, siteId: it.siteId, generatedAt: now(), updatedAt: now() });
    else { f = { id: randomUUID(), harvestId: h.id, varietyId: it.varietyId, lineId: l.id, siteId: it.siteId, details: {}, published: false, publishedAt: null, generatedAt: now(), updatedAt: now() }; store.fiches.push(f); }
    f.details = f.details || {};
    if (it.info && !f.details.extra) f.details.extra = it.info;
    return f;
  });
  h.form = cleanForm(p);
  h.stage = store.series.some((s) => s.harvestId === h.id && s.status !== "remplacee") ? "codes" : "fiches";
  h.fichesGeneratedAt = now();
  h.updatedAt = now();
  audit(store, actor, "fiches.generation", `${yearN} R${number}`, `${out.length} fiche(s), ${total} bocaux`);
  return { harvestId: h.id, year: yearN, number, total, fiches: out, createdVarieties: created };
}
/** « Générer les codes » : uniquement après les fiches ; même procédé de codes qu'avant (001-049/312). */
function generateFicheCodes(store, actor, p) {
  const h = need(find(store.harvests, p.harvestId), "Récolte");
  if (!fichesOf(store).some((f) => f.harvestId === h.id)) throw new GestionError("Générez d'abord la ou les fiches de cette récolte.", 409);
  const items = linesOf(store, h.id).map((l) => ({ varietyId: l.varietyId, quantity: l.quantity, unitWeightG: l.unitWeightG, productType: l.productType }));
  const res = generateHarvest(store, actor, { harvestId: h.id, items });
  h.codesGeneratedAt = now();
  h.stage = "codes";
  return res;
}
/** Envoie (ou retire) des fiches vers l'espace client. */
function publishFiches(store, actor, p) {
  const ids = Array.isArray(p.ids) ? p.ids.slice(0, 500) : [];
  if (!ids.length) throw new GestionError("Aucune fiche sélectionnée.");
  const value = p.value !== false;
  const done = ids.map((id) => {
    const f = need(fichesOf(store).find((x) => x.id === id), "Fiche");
    f.published = value; if (value) { f.publishedAt = now(); f.unpublishedAt = null; } else if (f.publishedAt) { f.unpublishedAt = now(); } f.updatedAt = now();
    return f;
  });
  if (value) markSpaceToSend(spaceOf(store, true));
  audit(store, actor, value ? "fiches.envoi-espace-client" : "fiches.retrait-espace-client", `${done.length} fiche(s)`);
  return { count: done.length, value };
}
/** Complète une fiche (identification, présentation) ou change son point GPSGM. */
const FICHE_TEXT = { collection: 160, essence: 160, boxEssence: 160, origin: 300, vintage: 20, description: 4000, characteristics: 3000, botanical: 2000, extra: 3000 };
const FICHE_TR = ["description", "characteristics", "extra"];
function updateFiche(store, actor, p) {
  const f = need(fichesOf(store).find((x) => x.id === p.id), "Fiche");
  if (p.siteId !== undefined) f.siteId = siteIdOf(store, p.siteId || null);
  if (p.details && typeof p.details === "object") {
    const d = { ...(f.details || {}) };
    for (const [k, max] of Object.entries(FICHE_TEXT)) if (p.details[k] !== undefined) d[k] = str(p.details[k], max);
    if (p.details.translations && typeof p.details.translations === "object") {
      d.translations = Object.fromEntries(["en", "ar", "zh", "ja", "ko"].map((l) => [l, Object.fromEntries(FICHE_TR.map((k) => [k, str(p.details.translations?.[l]?.[k], FICHE_TEXT[k])]).filter(([, v]) => v))]).filter(([, o]) => Object.keys(o).length));
    }
    f.details = d;
  }
  if (p.scientificName !== undefined || p.botanicalOrigin !== undefined) {
    const v = need(find(store.varieties, f.varietyId), "Variété");
    if (p.scientificName !== undefined) v.scientificName = str(p.scientificName, 160);
    if (p.botanicalOrigin !== undefined) v.botanicalOrigin = str(p.botanicalOrigin, 300);
    v.updatedAt = now();
  }
  f.updatedAt = now();
  if (f.published) markSpaceToSend(spaceOf(store, true));
  audit(store, actor, "fiche.modification", find(store.varieties, f.varietyId)?.name || f.id);
  return f;
}

// ── V4 (08/12/2026) : observations météo manuelles, suppressions contrôlées ──
// Une observation météo est une ENTITÉ rattachée à un point GPSGM (date, heure,
// conditions…). Une récolte la choisit EXPLICITEMENT (jamais d'association
// automatique par année) : une copie datée est figée dans la récolte
// (h.gpsgmWeather[siteId]) pour que l'historique ne change jamais après coup.
const OBS_TEXT = { period: 120, conditions: 160, sunshine: 160, windDir: 40, intensity: 80, season: 160, description: 2000, notes: 2000 };
const observationsOf = (store) => { if (!Array.isArray(store.observations)) store.observations = []; return store.observations; };
function saveObservation(store, actor, p) {
  const siteId = siteIdOf(store, p.siteId);
  if (!siteId) throw new GestionError("Point GPSGM requis pour une observation météo.");
  const fields = {
    siteId, date: dateOrEmpty(p.date), time: timeOrEmpty(p.time),
    ...Object.fromEntries(Object.entries(OBS_TEXT).map(([k, m]) => [k, str(p[k], m)])),
    temperatureC: numOrNull(p.temperatureC, { min: -30, max: 60 }),
    humidityPct: numOrNull(p.humidityPct, { min: 0, max: 100 }),
    rainMm: numOrNull(p.rainMm, { min: 0, max: 10000 }),
    windKmh: numOrNull(p.windKmh, { min: 0, max: 400 }),
    updatedAt: now(),
  };
  if (!fields.date && !fields.conditions && fields.temperatureC === null && !fields.description) throw new GestionError("Observation vide : indiquez au moins une date, des conditions, une température ou une description.");
  let o = p.id ? need(observationsOf(store).find((x) => x.id === p.id), "Observation météo") : null;
  if (o) Object.assign(o, fields);
  else { o = { id: randomUUID(), ...fields, createdAt: now() }; observationsOf(store).unshift(o); }
  audit(store, actor, p.id ? "meteo.observation-modification" : "meteo.observation-creation", find(store.harvestSites, siteId)?.name || "", `${fields.date} ${fields.conditions}`.trim());
  return o;
}
/** Copie figée d'une observation dans une récolte (clés lues par l'espace client). */
function weatherSnapshot(o) {
  const wind = [o.windKmh !== null && o.windKmh !== undefined ? `${o.windKmh} km/h` : "", o.windDir, o.intensity].filter(Boolean).join(", ");
  return {
    observationId: o.id, date: o.date, time: o.time, period: o.period,
    conditions: o.conditions, season: o.season, sunshine: o.sunshine, wind, particular: o.period, notes: [o.description, o.notes].filter(Boolean).join("\n"),
    temperatureC: o.temperatureC, humidityPct: o.humidityPct, rainMm: o.rainMm, updatedAt: now(),
  };
}
function harvestsUsingObservation(store, id) {
  return store.harvests.filter((h) => Object.values(h.form?.weatherObs || {}).includes(id) || Object.values(h.gpsgmWeather || {}).some((w) => w?.observationId === id));
}
/** Choisit (ou retire, observationId vide) l'observation météo d'une récolte pour un point. */
function linkObservation(store, actor, p) {
  const h = need(find(store.harvests, p.harvestId), "Récolte");
  const siteId = siteIdOf(store, p.siteId);
  if (!siteId) throw new GestionError("Point GPSGM requis.");
  const form = h.form || {};
  form.weatherObs = { ...(form.weatherObs || {}) };
  const gw = { ...(h.gpsgmWeather || {}) };
  if (p.observationId) {
    const o = need(observationsOf(store).find((x) => x.id === p.observationId), "Observation météo");
    if (o.siteId !== siteId) throw new GestionError("Cette observation appartient à un autre point GPSGM.", 409);
    form.weatherObs[siteId] = o.id;
    gw[siteId] = weatherSnapshot(o);
  } else { delete form.weatherObs[siteId]; delete gw[siteId]; }
  h.form = form; h.gpsgmWeather = gw; h.updatedAt = now();
  audit(store, actor, p.observationId ? "meteo.observation-association" : "meteo.observation-retrait", `R${h.number}`, find(store.harvestSites, siteId)?.name || "");
  return { harvestId: h.id, siteId, weather: gw[siteId] || null };
}
/**
 * 22/12 — formulaire « Observation météo de la récolte » (onglet 1) : point GPSGM ET météo d'une récolte.
 * Le point devient celui de la récolte, sauf s'il est déjà le point propre d'une de ses variétés.
 * Les fiches suivent, sauf celles dont la variété a son propre point.
 */
function setHarvestWeather(store, actor, p) {
  const h = need(find(store.harvests, p.harvestId), "Récolte");
  const siteId = siteIdOf(store, p.siteId);
  if (!siteId) throw new GestionError("Point GPSGM requis.");
  const o = p.observationId ? need(observationsOf(store).find((x) => x.id === p.observationId), "Observation météo") : null;
  if (o && o.siteId !== siteId) throw new GestionError("Cette observation appartient à un autre point GPSGM.", 409);
  const own = (h.form?.varieties || []).filter((r) => r.siteId);
  if (!own.some((r) => r.siteId === siteId)) {
    const ownNames = new Set(own.map((r) => normalizeName(r.name)));
    for (const f of fichesOf(store).filter((x) => x.harvestId === h.id)) {
      if (!ownNames.has(normalizeName(find(store.varieties, f.varietyId)?.name || ""))) f.siteId = siteId;
    }
    h.siteId = siteId;
    if (h.form) h.form.siteId = siteId;
  }
  // Une récolte ancienne sans saisie V4 garde form vide : l'éditeur la reconstruit depuis ses lignes.
  const gw = { ...(h.gpsgmWeather || {}) }, wo = { ...(h.form?.weatherObs || {}) };
  if (o) { gw[siteId] = weatherSnapshot(o); wo[siteId] = o.id; } else { delete gw[siteId]; delete wo[siteId]; }
  h.gpsgmWeather = gw;
  if (h.form) h.form.weatherObs = wo;
  h.updatedAt = now();
  audit(store, actor, o ? "meteo.observation-association" : "meteo.observation-retrait", `R${h.number}`, find(store.harvestSites, siteId)?.name || "");
  return { harvestId: h.id, siteId, weather: gw[siteId] || null };
}

// Plan de suppression : ce qui serait supprimé, ce qui bloque. Aucune écriture.
// Règles : jamais de donnée orpheline ; un code client remis, utilisé ou ouvert
// à l'espace client protège sa récolte ; une fiche publiée doit d'abord être
// retirée de l'espace client ; un fichier partagé n'est jamais retiré en douce.
export const DELETE_KINDS = ["site", "observation", "reading", "harvest", "variety", "fiche", "document", "image", "series", "instance", "spaceBlock", "spaceImage"];
// Code produit « vivant » : ouvert à l'espace client ou attribué à un client — jamais supprimé tant
// que l'accès n'a pas été explicitement retiré / bloqué. Un code seulement envoyé est supprimable,
// avec la conséquence affichée (son accès est coupé).
const instanceLive = (i) => Boolean(i.clientAccess && instanceState(i) !== "expire") || instanceState(i) === "active";
const instancesOfHarvest = (store, hId) => { const sIds = new Set(store.series.filter((s) => s.harvestId === hId).map((s) => s.id)); return store.instances.filter((i) => sIds.has(i.seriesId)); };
function planOne(store, kind, id) {
  const blockers = []; const effects = [];
  if (kind === "spaceBlock" || kind === "spaceImage") {
    const item=need((spaceOf(store)[kind === "spaceBlock" ? "blocks" : "images"] || []).find(x=>x.id===id),"Contenu de l’espace client");
    return {kind,id,label:item.title?.fr || item.alt || "Contenu client",blockers,effects:["Retiré de l’espace client publié ; le fichier image d’origine est conservé."]};
  }
  const fiches = fichesOf(store);
  if (kind === "site") {
    const s = need((store.harvestSites || []).find((x) => x.id === id), "Point GPSGM");
    // V5.4.34.8 : une récolte qui conserve la météo figée de ce point (gpsgmWeather[siteId]) en dépend aussi.
    const hs = store.harvests.filter((h) => h.siteId === s.id || (h.form?.varieties || []).some((r) => r.siteId === s.id) || h.form?.siteId === s.id || Object.prototype.hasOwnProperty.call(h.gpsgmWeather || {}, s.id));
    const fs = fiches.filter((f) => f.siteId === s.id);
    const obs = observationsOf(store).filter((o) => o.siteId === s.id);
    const usedObs = obs.filter((o) => harvestsUsingObservation(store, o.id).length);
    if (hs.length) blockers.push(`${hs.length} récolte(s) utilisent ce point : changez-le d'abord dans « Descriptions des récoltes, fiches/codes produits ».`);
    if (fs.length) blockers.push(`${fs.length} fiche(s) de miel affichent ce point.`);
    if (usedObs.length) blockers.push(`${usedObs.length} observation(s) météo de ce point sont choisies par une récolte.`);
    const hv = hivesOf(store).filter((x) => x.siteId === s.id);
    if (hv.length) blockers.push(`${hv.length} ruche(s) GPSR appartiennent à ce rucher : supprimez-les d'abord (une ruche citée par une récolte se passe à l'état « retirée »).`);
    if (obs.length) effects.push(`${obs.length} observation(s) météo de ce point`);
    if ((store.weatherReadings || []).some((r) => r.siteId === s.id)) effects.push("relevés automatiques de ce point (détachés du point, conservés)");
    return { kind, id, label: s.name, blockers, effects };
  }
  if (kind === "observation") {
    const o = need(observationsOf(store).find((x) => x.id === id), "Observation météo");
    const hs = harvestsUsingObservation(store, o.id);
    if (hs.length) blockers.push(`Choisie par ${hs.length} récolte(s) : retirez-la d'abord de la récolte (section météo).`);
    return { kind, id, label: `${o.date || "sans date"} ${o.conditions || ""}`.trim(), blockers, effects };
  }
  if (kind === "reading") {
    const r = need((store.weatherReadings || []).find((x) => x.id === id), "Relevé météo");
    if (r.harvestId) blockers.push("Rattaché à une récolte : conservé comme preuve.");
    return { kind, id, label: `${r.weather || ""} ${r.temperatureC ?? ""} °C`.trim(), blockers, effects };
  }
  if (kind === "harvest") {
    const h = need(find(store.harvests, id), "Récolte");
    const y = find(store.years, h.yearId);
    const inst = instancesOfHarvest(store, h.id);
    const live = inst.filter((i) => i.clientAccess || i.usedAt || i.status === "distribue");
    if (live.length) blockers.push(`${live.length} code(s) client remis, utilisé(s) ou ouverts à l'espace client : la récolte est protégée.`);
    const lIds = new Set(linesOf(store, h.id).map((l) => l.id));
    const ss = store.series.filter((s) => s.harvestId === h.id);
    const sIds = new Set(ss.map((s) => s.id)); const iIds = new Set(inst.map((i) => i.id));
    const inScope = (x) => (x.scopeType === "harvest" && x.scopeId === h.id) || (x.scopeType === "line" && lIds.has(x.scopeId)) || (x.scopeType === "series" && sIds.has(x.scopeId)) || (x.scopeType === "instance" && iIds.has(x.scopeId));
    const codes = store.clientCodes.filter(inScope);
    if (codes.some((c) => c.usageCount > 0)) blockers.push("Des codes d'accès ont déjà été utilisés par des clients.");
    const fs = fiches.filter((f) => f.harvestId === h.id);
    if (fs.some((f) => f.published)) blockers.push("Des fiches de cette récolte sont publiées : retirez-les d'abord de l'espace client.");
    if (lIds.size) effects.push(`${lIds.size} ligne(s) de production (variétés de la récolte)`);
    if (fs.length) effects.push(`${fs.length} fiche(s) de miel`);
    if (ss.length) effects.push(`${ss.length} série(s) de codes (${inst.length} code(s) produit${ss.some((s) => s.status !== "provisoire") ? ", dont définitifs" : ""})`);
    if (codes.length) effects.push(`${codes.length} code(s) d'accès`);
    const links = store.documentLinks.filter(inScope);
    if (links.length) effects.push(`${links.length} association(s) de documents (les PDF restent dans « Analyses »)`);
    if ((store.weatherReadings || []).some((r) => r.harvestId === h.id)) effects.push("rattachement des relevés météo (relevés conservés)");
    return { kind, id, label: `${y?.year || ""} R${h.number}`, blockers, effects };
  }
  if (kind === "variety") {
    const v = need(find(store.varieties, id), "Variété");
    const ls = store.lines.filter((l) => l.varietyId === v.id);
    const ss = store.series.filter((s) => s.varietyId === v.id);
    if (ls.length) blockers.push(`Utilisée par ${new Set(ls.map((l) => l.harvestId)).size} récolte(s) : supprimez ou modifiez d'abord ces récoltes, ou archivez la variété.`);
    if (ss.length) blockers.push(`${ss.length} série(s) de codes portent cette variété.`);
    if (store.documentLinks.some((l) => l.varietyId === v.id)) blockers.push("Des documents sont associés à cette variété.");
    if ((v.images || []).length) effects.push(`${v.images.length} image(s)`);
    return { kind, id, label: `${v.code} — ${v.name}`, blockers, effects };
  }
  if (kind === "fiche") {
    const f = need(fiches.find((x) => x.id === id), "Fiche");
    if (f.published) blockers.push("Fiche publiée : retirez-la d'abord de l'espace client.");
    effects.push("la fiche et ses compléments (la récolte, ses bocaux et ses codes sont conservés ; « Générer la fiche » la recrée)");
    return { kind, id, label: find(store.varieties, f.varietyId)?.name || "Fiche", blockers, effects };
  }
  if (kind === "document") {
    const d = need(find(store.documents, id), "Document");
    const links = store.documentLinks.filter((l) => l.documentId === d.id);
    const pubLines = new Set(fiches.filter((f) => f.published).map((f) => f.lineId));
    const pubHv = new Set(fiches.filter((f) => f.published).map((f) => `${f.harvestId}|${f.varietyId}`));
    if (links.some((l) => (l.scopeType === "line" && pubLines.has(l.scopeId)) || (l.scopeType === "harvest" && (l.varietyId ? pubHv.has(`${l.scopeId}|${l.varietyId}`) : fiches.some((f) => f.published && f.harvestId === l.scopeId))))) blockers.push("Ce PDF est visible par des clients (fiche publiée) : retirez d'abord la fiche de l'espace client, ou remplacez le PDF.");
    if (links.length > 1) effects.push(`fichier partagé : ${links.length} associations seront retirées`);
    else if (links.length) effects.push("1 association");
    effects.push(`${1 + (d.history || []).length} version(s) du PDF (stockage privé)`);
    return { kind, id, label: d.title, blockers, effects };
  }
  if (kind === "image") {
    const [varietyId, imageId] = String(id).split(":");
    const v = need(find(store.varieties, varietyId), "Variété");
    const img = need((v.images || []).find((x) => x.id === imageId), "Image");
    return { kind, id, label: `${v.name} — ${img.alt || "image"}`, blockers, effects: ["le fichier image"] };
  }
  if (kind === "series") {
    const se = need(find(store.series, id), "Série de codes");
    const inst = store.instances.filter((i) => i.seriesId === se.id);
    const iIds = new Set(inst.map((i) => i.id));
    const live = inst.filter(instanceLive);
    const codes = store.clientCodes.filter((c) => (c.scopeType === "series" && c.scopeId === se.id) || (c.scopeType === "instance" && iIds.has(c.scopeId)));
    if (live.length) blockers.push(`${live.length} code(s) de cette série sont ouverts ou attribués à un client : retirez ou bloquez d'abord l'accès client, ou supprimez les autres codes un par un.`);
    if (inst.some((i) => i.status === "distribue")) effects.push(`${inst.filter((i) => i.status === "distribue").length} code(s) déjà envoyé(s) à des clients ne fonctionneront plus`);
    if (codes.some((c) => c.usageCount > 0)) blockers.push("Des codes d'accès de cette série ont déjà été utilisés par des clients.");
    effects.push(`${inst.length} code(s) produit${se.status !== "provisoire" ? " (série définitive : ces codes gravés ne seront plus reconnus)" : " provisoires"}`);
    if (codes.length) effects.push(`${codes.length} code(s) d'accès client`);
    const links = store.documentLinks.filter((l) => (l.scopeType === "series" && l.scopeId === se.id) || (l.scopeType === "instance" && iIds.has(l.scopeId)));
    if (links.length) effects.push(`${links.length} association(s) de documents (les PDF restent dans « Analyses »)`);
    const sn = se.snapshot || {};
    return { kind, id, label: `${sn.varietyCode || ""} ${sn.year || ""} R${sn.harvestNumber || ""}`.trim(), blockers, effects };
  }
  if (kind === "instance") {
    const i = need(find(store.instances, id), "Code produit");
    if (i.status === "annule") blockers.push("Ce code est déjà supprimé.");
    if (instanceLive(i)) blockers.push("Code ouvert ou attribué à un client : retirez ou bloquez d'abord l'accès client.");
    if (i.status === "distribue") effects.push("code déjà envoyé à un client : il ne fonctionnera plus");
    effects.push("le code est retiré (sa référence gravée n'est jamais réattribuée ; les autres codes de la série ne changent pas)");
    const codes = store.clientCodes.filter((c) => c.scopeType === "instance" && c.scopeId === i.id && c.status === "active");
    if (codes.length) effects.push(`${codes.length} code(s) d'accès client révoqué(s)`);
    return { kind, id, label: i.commercialReference || i.id, blockers, effects };
  }
  throw new GestionError("Type de suppression inconnu.");
}
function idsOfKind(store, kind) {
  if (kind === "spaceBlock" || kind === "spaceImage") return (spaceOf(store)[kind === "spaceBlock" ? "blocks" : "images"] || []).map(x=>x.id);
  if (kind === "site") return (store.harvestSites || []).map((x) => x.id);
  if (kind === "observation") return observationsOf(store).map((x) => x.id);
  if (kind === "reading") return (store.weatherReadings || []).map((x) => x.id);
  if (kind === "harvest") return store.harvests.map((x) => x.id);
  if (kind === "variety") return store.varieties.filter((v) => !store._onlyArchived || v.status === "archived").map((x) => x.id);
  if (kind === "fiche") return fichesOf(store).map((x) => x.id);
  if (kind === "document") return store.documents.map((x) => x.id);
  if (kind === "image") return store.varieties.flatMap((v) => (v.images || []).map((img) => `${v.id}:${img.id}`));
  if (kind === "series") return store.series.filter((x) => !store._harvestId || x.harvestId === store._harvestId).map((x) => x.id);
  if (kind === "instance") return store.instances.filter((i) => i.status !== "annule" && (!store._seriesId || i.seriesId === store._seriesId)).map((x) => x.id);
  throw new GestionError("Type de suppression inconnu.");
}
const MAX_SELECTION = 5000;
function selectionIds(p) {
  const ids = Array.isArray(p.ids) ? [...new Set(p.ids.map(String))] : [];
  if (!ids.length) throw new GestionError("Aucun élément sélectionné.");
  if (ids.length > MAX_SELECTION) throw new GestionError(`Sélection limitée à ${MAX_SELECTION} éléments.`);
  return ids;
}
// Plan d'un élément sélectionné : un identifiant inconnu (déjà supprimé ailleurs) est signalé, jamais fatal.
function planSafe(store, kind, id) {
  try { return planOne(store, kind, id); } catch (e) { return { kind, id, label: id, blockers: [e.message || "Élément introuvable."], effects: [] }; }
}
/** Lecture seule : plan de suppression d'un élément ou de toute une table. */
export function planDeletion(dataset, p = {}) {
  const store = readStore(dataset);
  const kind = String(p.kind || "");
  if (!DELETE_KINDS.includes(kind)) throw new GestionError("Type de suppression inconnu.");
  if (Array.isArray(p.ids)) {
    const items = selectionIds(p).map((id) => planSafe(store, kind, id));
    return { kind, selection: true, total: items.length, deletable: items.filter((x) => !x.blockers.length).length, blocked: items.filter((x) => x.blockers.length), items };
  }
  if (p.all) {
    store._onlyArchived = p.scope === "archived";
    store._harvestId = p.harvestId || null; store._seriesId = p.seriesId || null;
    const items = idsOfKind(store, kind).map((id) => planOne(store, kind, id));
    return { kind, all: true, total: items.length, deletable: items.filter((x) => !x.blockers.length).length, blocked: items.filter((x) => x.blockers.length), items };
  }
  return planOne(store, kind, String(p.id || ""));
}
/**
 * V6.2 — Un fichier (PDF Eurofins, image de variété) n'est jamais effacé définitivement par une
 * suppression : il est déplacé dans data/sauvegardes-gestion/fichiers-supprimes/<jour>/<rubrique>/
 * (la sauvegarde JSON ne contient pas les fichiers). Restauration manuelle possible.
 */
export function quarantineFile(dir, name, tag = "fichiers") {
  if (!name || name !== basename(name)) return null;
  const src = join(dir, name);
  if (!existsSync(src)) return null;
  const dest = join(dataDir(), "sauvegardes-gestion", "fichiers-supprimes", new Date().toISOString().slice(0, 10), tag);
  mkdirSync(dest, { recursive: true });
  let target = join(dest, name);
  if (existsSync(target)) target = join(dest, `${Date.now()}-${name}`);
  try { renameSync(src, target); } catch { copyFileSync(src, target); unlinkSync(src); }
  return target;
}
function removeFile(dir, name, tag) { quarantineFile(dir, name, tag); }
function applyDelete(store, actor, kind, id) {
  if (kind === "spaceBlock" || kind === "spaceImage") {
    const sp=spaceOf(store,true);const key=kind === "spaceBlock" ? "blocks" : "images";
    sp[key]=sp[key].filter(x=>x.id!==id);markSpaceToSend(sp);audit(store,actor,"espace-client.suppression",kind);return;
  }
  if (kind === "site") {
    const s = find(store.harvestSites, id);
    store.observations = observationsOf(store).filter((o) => o.siteId !== s.id);
    for (const r of store.weatherReadings || []) if (r.siteId === s.id) r.siteId = null;
    store.harvestSites = store.harvestSites.filter((x) => x.id !== s.id);
    audit(store, actor, "gpsgm.suppression", s.name);
  } else if (kind === "observation") {
    store.observations = observationsOf(store).filter((o) => o.id !== id);
    audit(store, actor, "meteo.observation-suppression", id);
  } else if (kind === "reading") {
    store.weatherReadings = store.weatherReadings.filter((x) => x.id !== id);
    audit(store, actor, "meteo.suppression", id);
  } else if (kind === "harvest") {
    const h = find(store.harvests, id);
    const lIds = new Set(linesOf(store, h.id).map((l) => l.id));
    const sIds = new Set(store.series.filter((s) => s.harvestId === h.id).map((s) => s.id));
    const iIds = new Set(store.instances.filter((i) => sIds.has(i.seriesId)).map((i) => i.id));
    const inScope = (x) => (x.scopeType === "harvest" && x.scopeId === h.id) || (x.scopeType === "line" && lIds.has(x.scopeId)) || (x.scopeType === "series" && sIds.has(x.scopeId)) || (x.scopeType === "instance" && iIds.has(x.scopeId));
    store.clientCodes = store.clientCodes.filter((c) => !inScope(c));
    store.documentLinks = store.documentLinks.filter((l) => !inScope(l));
    store.instances = store.instances.filter((i) => !iIds.has(i.id));
    store.series = store.series.filter((s) => !sIds.has(s.id));
    store.lines = store.lines.filter((l) => !lIds.has(l.id));
    store.fiches = fichesOf(store).filter((f) => f.harvestId !== h.id);
    for (const r of store.weatherReadings || []) if (r.harvestId === h.id) r.harvestId = null;
    store.harvests = store.harvests.filter((x) => x.id !== h.id);
    audit(store, actor, "recolte.suppression", `${find(store.years, h.yearId)?.year || ""} R${h.number}`, `${lIds.size} ligne(s), ${sIds.size} série(s), ${iIds.size} code(s) produit`);
  } else if (kind === "variety") {
    const v = find(store.varieties, id);
    for (const img of v.images || []) removeFile(imagesDir(), img.file, "images");
    store.varieties = store.varieties.filter((x) => x.id !== v.id);
    audit(store, actor, "variete.suppression", `${v.code} — ${v.name}`);
  } else if (kind === "fiche") {
    const f = fichesOf(store).find((x) => x.id === id);
    store.fiches = store.fiches.filter((x) => x.id !== f.id);
    audit(store, actor, "fiche.suppression", find(store.varieties, f.varietyId)?.name || f.id);
  } else if (kind === "document") {
    const d = find(store.documents, id);
    for (const name of [d.fileName, ...(d.history || []).map((x) => x.fileName)]) removeFile(docsDir(), name, "eurofins");
    store.documentLinks = store.documentLinks.filter((l) => l.documentId !== d.id);
    store.documents = store.documents.filter((x) => x.id !== d.id);
    audit(store, actor, "document.suppression", d.title, `${1 + (d.history || []).length} version(s)`);
  } else if (kind === "image") {
    const [varietyId, imageId] = String(id).split(":");
    removeVarietyImage(store, actor, { varietyId, imageId });
  } else if (kind === "series") {
    const se = find(store.series, id);
    const iIds = new Set(store.instances.filter((i) => i.seriesId === se.id).map((i) => i.id));
    const inScope = (x) => (x.scopeType === "series" && x.scopeId === se.id) || (x.scopeType === "instance" && iIds.has(x.scopeId));
    store.clientCodes = store.clientCodes.filter((c) => !inScope(c));
    store.documentLinks = store.documentLinks.filter((l) => !inScope(l));
    store.instances = store.instances.filter((i) => !iIds.has(i.id));
    store.series = store.series.filter((x) => x.id !== se.id);
    const sn = se.snapshot || {};
    audit(store, actor, "serie.suppression", `${sn.varietyCode || ""} ${sn.year || ""} R${sn.harvestNumber || ""}`.trim(), `${iIds.size} code(s) produit, statut ${se.status}`);
  } else if (kind === "instance") {
    const i = find(store.instances, id);
    i.status = "annule"; i.clientAccess = false; i.updatedAt = now();
    for (const c of store.clientCodes.filter((x) => x.scopeType === "instance" && x.scopeId === i.id && x.status === "active")) {
      c.status = "revoked"; c.revokedAt = now(); c.revokeReason = "code produit supprimé";
    }
    audit(store, actor, "code-produit.suppression", i.commercialReference || i.id);
  }
}
/** Supprime UN élément après contrôle des dépendances (refus motivé sinon). */
function deleteItem(store, actor, p, dataset) {
  const kind = String(p.kind || "");
  if (!DELETE_KINDS.includes(kind)) throw new GestionError("Type de suppression inconnu.");
  const plan = planOne(store, kind, String(p.id || ""));
  if (plan.blockers.length) throw new GestionError(`Suppression refusée — ${plan.label} : ${plan.blockers.join(" ")}`, 409);
  const backup = verifiedBackup(dataset, `${kind}-un`);
  applyDelete(store, actor, kind, plan.id);
  return { deleted: 1, label: plan.label, effects: plan.effects, backup };
}
/**
 * « Supprimer la sélection » : chaque élément est contrôlé ; les éléments protégés sont conservés
 * et listés avec leur raison ; les autres sont supprimés dans la même écriture atomique.
 * Au-delà d'un élément, la route exige le mot de passe administrateur.
 */
function deleteMany(store, actor, p, dataset) {
  const kind = String(p.kind || "");
  if (!DELETE_KINDS.includes(kind)) throw new GestionError("Type de suppression inconnu.");
  const ids = selectionIds(p);
  const deleted = []; const blocked = [];
  const backup = verifiedBackup(dataset, `${kind}-selection`);
  for (const id of ids) {
    const plan = planSafe(store, kind, id);
    if (plan.blockers.length) { blocked.push({ label: plan.label, reasons: plan.blockers }); continue; }
    applyDelete(store, actor, kind, id);
    deleted.push(plan.label);
  }
  if (ids.length > 1) audit(store, actor, "suppression.selection", kind, `${deleted.length} supprimé(s), ${blocked.length} conservé(s) (protégés)${backup ? ` ; sauvegarde ${backup}` : ""}`);
  return { kind, deleted: deleted.length, labels: deleted, blocked, backup };
}
export const DELETE_ALL_PHRASE = "je supprime tout";
/** « Tout supprimer » : phrase exacte + mot de passe (route) ; les éléments protégés sont conservés et listés. */
function deleteAll(store, actor, p, dataset) {
  const kind = String(p.kind || "");
  if (!DELETE_KINDS.includes(kind)) throw new GestionError("Type de suppression inconnu.");
  if (String(p.phrase || "").trim().toLowerCase() !== DELETE_ALL_PHRASE) throw new GestionError(`Confirmation refusée : saisissez exactement « ${DELETE_ALL_PHRASE} ».`, 400);
  store._onlyArchived = p.scope === "archived";
  store._harvestId = p.harvestId || null; store._seriesId = p.seriesId || null;
  const ids = idsOfKind(store, kind);
  delete store._onlyArchived; delete store._harvestId; delete store._seriesId;
  const deleted = []; const blocked = [];
  const backup = ids.length ? verifiedBackup(dataset, `${kind}-tout`) : null;
  for (const id of ids) {
    const plan = planOne(store, kind, id);
    if (plan.blockers.length) { blocked.push({ label: plan.label, reasons: plan.blockers }); continue; }
    applyDelete(store, actor, kind, id);
    deleted.push(plan.label);
  }
  audit(store, actor, "suppression.totale", kind, `${deleted.length} supprimé(s), ${blocked.length} conservé(s) (protégés)${backup ? ` ; sauvegarde ${backup}` : ""}`);
  return { kind, deleted: deleted.length, blocked, backup };
}

// ── Ruches GPSR (V9.1-04) ─────────────────────────────────────────────────
const hiveAction = (fn) => (store, actor, p) => {
  try { return fn(store, actor, p, { audit }); } catch (e) { if (e instanceof HiveError) throw new GestionError(e.message, e.status); throw e; }
};
const saveHive = hiveAction(saveHiveRaw);
const deleteHive = hiveAction(deleteHiveRaw);
const setHarvestHives = hiveAction(setHarvestHivesRaw);

// ── Aiguillage des actions ────────────────────────────────────────────────
const ACTIONS = {
  createYear, updateYear,
  createVariety, updateVariety,
  createHarvest, updateHarvest, deleteHarvest,
  upsertLine, deleteLine,
  // count/replaces sont réservés à la réédition interne : jamais pris de l'API.
  generateSeries: (store, actor, p) => generateSeries(store, actor, { ...p, count: undefined, replaces: undefined }),
  deleteProvisionalSeries, closeSeries, reissueSeries, setInstanceStatus, linkSeriesProduct,
  generateHarvest, createHarvestWithCodes,
  saveHarvestDraft, generateFiches, generateFicheCodes, publishFiches, updateFiche, saveHarvestWeather,
  saveObservation, linkObservation, setHarvestWeather, deleteItem, deleteMany, deleteAll, resetInformation,
  blockClientAccess, unblockClientAccess, renewClientAccess,
  updateInstance, deleteInstances, mailPrepare, mailFinalize, removeVarietyImage, grantClientAccess, reactivateCodes, saveHarvestSite, saveGpsPoint, saveSiteSynthesis, deleteHarvestSite, attachWeather, deleteWeatherReading,
  saveHive, deleteHive, setHarvestHives,
  saveClientSpace, removeSpaceImage, markClientSpaceSent,
  issueCodes, resetSeriesCodes, deleteSeriesCodes, revokeCode,
  updateDocument, linkDocument, unlinkDocument,
  updateSettings,
  seedDemo, resetDemo, importCommunicatedTanRouge,
};
export const ACTION_NAMES = Object.keys(ACTIONS);
/** Actions qui exigent en plus la vérification du mot de passe administrateur. */
export const PASSWORD_ACTIONS = new Set(["deleteSeriesCodes", "resetDemo", "deleteAll", "resetInformation"]);
/** Actions réservées à la route d'envoi d'e-mails (refusées par la route générique). */
export const INTERNAL_ACTIONS = new Set(["mailPrepare", "mailFinalize", "markClientSpaceSent"]);

export function runAction(dataset, actor, action, payload) {
  const fn = ACTIONS[action];
  if (!fn) return Promise.reject(new GestionError("Action inconnue.", 400));
  return withStore(dataset, (store) => {
    normalizeVarietyColors(store);
    return fn(store, actor, payload || {}, dataset);
  });
}
