// V9.1-04 (§030-§039, §041) — ruches GPSR d'un rucher GPSGM.
//
// GPSGM : point global du rucher (météo, relief, climat) — inchangé.
// GPSR  : position stricte de chaque ruche. Aucune collecte météo par ruche.
// Identifiant permanent GPSR-001, GPSR-002… jamais réattribué, jamais déduit des coordonnées
// (deux ruches peuvent avoir le même point à la précision du téléphone : jamais fusionnées).
// Une ruche déplacée garde son identifiant ; l'ancienne position est conservée dans `positions`.
// Les coordonnées GPSR sont réservées à Admin : jamais copiées dans une réponse client.
import { randomUUID } from "node:crypto";

export class HiveError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
const nowIso = () => new Date().toISOString();
const text = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const r6 = (n) => Math.round(Number(n) * 1e6) / 1e6;
const coord = (v, lim) => {
  const n = Number(String(v ?? "").trim().replace(",", "."));
  return String(v ?? "").trim() !== "" && Number.isFinite(n) && Math.abs(n) <= lim ? r6(n) : null;
};
export const HIVE_STATUSES = ["active", "retiree"];

export const hivesOf = (store) => (Array.isArray(store.hives) ? store.hives : (store.hives = []));
const codeOf = (n) => `GPSR-${String(n).padStart(3, "0")}`;
function nextCode(store) {
  // Compteur jamais décrémenté : un identifiant supprimé n'est pas réattribué.
  const used = hivesOf(store).map((h) => Number(String(h.code).slice(5)) || 0);
  const n = Math.max(Number(store.settings?.hiveSeq) || 0, ...used, 0) + 1;
  store.settings = { ...(store.settings || {}), hiveSeq: n };
  return codeOf(n);
}
function position(p, by) {
  const lat = coord(p.lat, 90), lon = coord(p.lon, 180);
  if (lat === null || lon === null) throw new HiveError("Point GPSR requis : latitude et longitude (ex. -21.1234, 55.5678).");
  const acc = Number(p.accuracyM);
  const capturedAt = text(p.capturedAt, 40);
  return {
    lat, lon,
    accuracyM: Number.isFinite(acc) && acc >= 0 && acc <= 100000 ? Math.round(acc) : null,
    source: p.source === "telephone" ? "telephone" : "saisie",
    capturedAt: capturedAt && !Number.isNaN(Date.parse(capturedAt)) ? new Date(capturedAt).toISOString() : nowIso(),
    by,
  };
}

/** Création ou modification d'une ruche. Une nouvelle position archive l'ancienne. */
export function saveHive(store, actor, p, { audit } = {}) {
  const site = (store.harvestSites || []).find((s) => s.id === p.siteId);
  if (!site) throw new HiveError("Rucher (point GPSGM) introuvable : enregistrez d'abord le point GPSGM.", 404);
  const list = hivesOf(store);
  const name = text(p.name, 80);
  const status = HIVE_STATUSES.includes(p.status) ? p.status : null;
  let h = p.id ? list.find((x) => x.id === p.id) : null;
  if (p.id && !h) throw new HiveError("Ruche introuvable.", 404);
  const hasPos = p.lat !== undefined || p.lon !== undefined;
  if (!h) {
    const pos = position(p, actor);
    h = { id: randomUUID(), code: nextCode(store), siteId: site.id, name, status: status || "active", ...pos, positions: [], createdAt: nowIso(), updatedAt: nowIso() };
    list.push(h);
    audit?.(store, actor, "gpsr.creation", `${h.code} ${site.name}`, `${pos.source}${pos.accuracyM !== null ? ` ± ${pos.accuracyM} m` : ""}`);
    return h;
  }
  if (h.siteId !== site.id) throw new HiveError("Une ruche reste rattachée à son rucher : créez-la dans l'autre rucher.", 409);
  if (p.name !== undefined) h.name = name;
  if (status) h.status = status;
  if (hasPos) {
    const pos = position(p, actor);
    if (pos.lat !== h.lat || pos.lon !== h.lon || pos.accuracyM !== h.accuracyM) {
      h.positions = [...(h.positions || []), { lat: h.lat, lon: h.lon, accuracyM: h.accuracyM, source: h.source, capturedAt: h.capturedAt, by: h.by, replacedAt: nowIso() }].slice(-50);
      Object.assign(h, pos);
      audit?.(store, actor, "gpsr.nouvelle-position", h.code, `${pos.source}${pos.accuracyM !== null ? ` ± ${pos.accuracyM} m` : ""}`);
    }
  }
  h.updatedAt = nowIso();
  audit?.(store, actor, "gpsr.modification", h.code, h.name || "");
  return h;
}

/** Récoltes qui citent une ruche (visitée ou récoltée). */
export const harvestsUsingHive = (store, hiveId) =>
  (store.harvests || []).filter((x) => (x.hives?.visited || []).includes(hiveId) || (x.hives?.harvested || []).includes(hiveId));

/** Suppression : refusée si une récolte cite la ruche (la retirer du service à la place). */
export function deleteHive(store, actor, p, { audit } = {}) {
  const list = hivesOf(store);
  const h = list.find((x) => x.id === p.id);
  if (!h) throw new HiveError("Ruche introuvable.", 404);
  const used = harvestsUsingHive(store, h.id);
  if (used.length) throw new HiveError(`Suppression refusée : ${used.length} récolte(s) citent ${h.code}. Passez-la plutôt à l'état « retirée » : son historique est conservé.`, 409);
  store.hives = list.filter((x) => x.id !== h.id);
  audit?.(store, actor, "gpsr.suppression", h.code, h.name || "");
  return { ok: true };
}

/**
 * Ruches d'une récolte (§037) : visitées et effectivement récoltées.
 * Une ruche récoltée est forcément visitée. Seules des ruches existantes sont acceptées.
 */
export function setHarvestHives(store, actor, p, { audit } = {}) {
  const h = (store.harvests || []).find((x) => x.id === p.harvestId);
  if (!h) throw new HiveError("Récolte introuvable.", 404);
  const known = new Set(hivesOf(store).map((x) => x.id));
  const clean = (arr) => [...new Set((Array.isArray(arr) ? arr : []).map(String))].filter((id) => known.has(id)).slice(0, 500);
  const harvested = clean(p.harvested);
  const visited = [...new Set([...clean(p.visited), ...harvested])];
  h.hives = { visited, harvested, updatedAt: nowIso() };
  h.updatedAt = nowIso();
  audit?.(store, actor, "recolte.ruches", `R${h.number}`, `${visited.length} visitée(s), ${harvested.length} récoltée(s)`);
  return h.hives;
}

/** Résumé d'un rucher : nombre de ruches actives et retirées. */
export function siteHiveCount(store, siteId) {
  const l = hivesOf(store).filter((x) => x.siteId === siteId);
  return { total: l.length, active: l.filter((x) => x.status !== "retiree").length };
}
