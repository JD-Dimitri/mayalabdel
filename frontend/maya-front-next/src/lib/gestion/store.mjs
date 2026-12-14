// Persistance JSON du module de gestion (récoltes, variétés, séries, codes,
// analyses, historique) — même principe que le reste du projet (data/,
// jamais public/), avec trois garanties supplémentaires :
//
//  1. ÉCRITURE ATOMIQUE : fichier temporaire puis renommage. Un arrêt brutal
//     pendant l'écriture laisse l'ancien fichier intact, jamais un JSON tronqué.
//  2. SÉRIALISATION : toutes les modifications passent par withStore(), une
//     file d'attente en mémoire. Deux requêtes simultanées ne peuvent pas
//     s'écraser mutuellement (dans un même processus Node — voir limite
//     ci-dessous).
//  3. SAUVEGARDES : copie .bak avant chaque écriture + un instantané par jour
//     dans data/sauvegardes-gestion/ (30 derniers conservés).
//
// LIMITE CONNUE : si l'hébergeur lance plusieurs processus Node en parallèle,
// la file d'attente ne les coordonne pas. Pour des écritures concurrentes
// fortes (plusieurs administrateurs), une base relationnelle (SQLite /
// MySQL o2switch) serait préférable — migration NON faite sans validation.
//
// Deux jeux de données strictement séparés : "real" (production) et "demo"
// (démonstration). Rien n'est jamais copié automatiquement de l'un à l'autre.

import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync, copyFileSync, readdirSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { DEFAULT_TEMPLATE, LEGACY_TEMPLATE } from "./referenceFormat.mjs";
import { DEFAULT_CODE_FORMAT } from "./clientCodes.mjs";

export const DATASETS = ["real", "demo"];
const FILES = { real: "gestion-tracabilite.json", demo: "gestion-demo.json" };
export const SCHEMA_VERSION = 1;

export function dataDir() {
  return process.env.GESTION_DATA_DIR || join(process.cwd(), "data");
}

export function emptyStore() {
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: {
      referenceTemplate: DEFAULT_TEMPLATE,
      referenceTemplateVersion: 1,
      // Tant que le format n'est pas validé par Abdel, seules des séries
      // PROVISOIRES peuvent être générées (supprimables, jamais imprimées).
      referenceFormatValidated: false,
      clientCodeFormat: { ...DEFAULT_CODE_FORMAT },
      // Décision 8 : consultation seule par défaut → ACTIVÉ par défaut (D6).
      // L'administrateur peut le désactiver depuis /admin/gestion > Paramètres.
      allowDownload: true,
      // MAY-04 : validité d'un code à compter de la première connexion (mois).
      codeValidityMonths: 6,
      // Position par défaut du rucher pour le relevé météo (si le GPS du
      // téléphone n'est pas disponible). Vide tant qu'Abdel ne l'a pas réglée.
      weatherPlace: "",
      weatherLat: null,
      weatherLon: null,
    },
    years: [],
    varieties: [],
    harvests: [],
    lines: [],
    series: [],
    instances: [],
    clientCodes: [],
    documents: [],
    documentLinks: [],
    weatherReadings: [],
    // Points GPSGM (GPS géo-météorologiques) : point GPS + météo et relief saisis à la main.
    harvestSites: [],
    // Fiches de miel (08/12) : une par variété d'une récolte, générées AVANT les codes,
    // envoyées une à une vers l'espace client (published).
    fiches: [],
    audit: [],
  };
}

function filePath(dataset) {
  if (!DATASETS.includes(dataset)) throw new Error("Jeu de données inconnu.");
  return join(dataDir(), FILES[dataset]);
}

export function readStore(dataset) {
  const path = filePath(dataset);
  if (!existsSync(path)) return emptyStore();
  const raw = JSON.parse(readFileSync(path, "utf8"));
  const base = emptyStore();
  // Complète les collections absentes (évolutions futures du schéma) sans
  // jamais retirer de données existantes.
  const merged = { ...base, ...raw, settings: { ...base.settings, ...(raw.settings || {}) } };
  for (const key of Object.keys(base)) {
    if (Array.isArray(base[key]) && !Array.isArray(merged[key])) merged[key] = [];
  }
  // Format officiel 001-049/312 (validé le 06/12/2026) : l'ancien gabarit par
  // défaut (TR001-089/345), jamais validé, est remplacé pour les PROCHAINES
  // séries. Les codes déjà générés restent inchangés (chaînes enregistrées).
  if (merged.settings.referenceTemplate === LEGACY_TEMPLATE && !merged.settings.referenceFormatValidated) merged.settings.referenceTemplate = DEFAULT_TEMPLATE;
  return merged;
}

function dailyBackup(dataset, path) {
  const dir = join(dataDir(), "sauvegardes-gestion");
  mkdirSync(dir, { recursive: true });
  const day = new Date().toISOString().slice(0, 10);
  const target = join(dir, `${dataset}-${day}.json`);
  if (!existsSync(target)) copyFileSync(path, target);
  const mine = readdirSync(dir).filter((f) => f.startsWith(`${dataset}-`)).sort();
  for (const old of mine.slice(0, Math.max(0, mine.length - 30))) {
    try { unlinkSync(join(dir, old)); } catch { /* déjà supprimé */ }
  }
}

/**
 * V6.2 — Sauvegarde VÉRIFIÉE avant toute suppression : copie exclusive du
 * fichier actuel dans data/sauvegardes-gestion/avant-suppression/, puis
 * relecture et comparaison SHA-256 avec l'original. En cas d'échec, l'erreur
 * remonte et la suppression n'a pas lieu (withStore n'écrit rien).
 * Renvoie le nom du fichier de sauvegarde, ou null si le jeu est encore vide sur disque.
 */
export function verifiedBackup(dataset, reason = "suppression") {
  const path = filePath(dataset);
  if (!existsSync(path)) return null;
  const dir = join(dataDir(), "sauvegardes-gestion", "avant-suppression");
  mkdirSync(dir, { recursive: true });
  const tag = String(reason).replace(/[^a-z0-9-]/gi, "").slice(0, 30) || "suppression";
  const name = `${dataset}-${new Date().toISOString().replace(/[:.]/g, "-")}-${tag}-${randomUUID().slice(0, 8)}.json`;
  const original = readFileSync(path);
  writeFileSync(join(dir, name), original, { flag: "wx", mode: 0o600 });
  const sha = (b) => createHash("sha256").update(b).digest("hex");
  if (sha(readFileSync(join(dir, name))) !== sha(original)) {
    throw new Error("Sauvegarde préalable non vérifiée : suppression annulée.");
  }
  const mine = readdirSync(dir).filter((f) => f.startsWith(`${dataset}-`)).sort();
  for (const old of mine.slice(0, Math.max(0, mine.length - 60))) {
    try { unlinkSync(join(dir, old)); } catch { /* déjà supprimé */ }
  }
  return name;
}

function writeStoreAtomic(dataset, store) {
  const path = filePath(dataset);
  mkdirSync(dataDir(), { recursive: true });
  if (existsSync(path)) {
    copyFileSync(path, `${path}.bak`);
    dailyBackup(dataset, path);
  }
  const tmp = `${path}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, JSON.stringify(store, null, 2), "utf8");
  renameSync(tmp, path);
}

// File d'attente par jeu de données, portée par globalThis pour survivre au
// rechargement à chaud en développement.
function queues() {
  if (!globalThis.__mayaGestionQueues) globalThis.__mayaGestionQueues = new Map();
  return globalThis.__mayaGestionQueues;
}

/**
 * Exécute `mutator(store)` en exclusion mutuelle, puis écrit le résultat.
 * Si `mutator` lève une erreur, RIEN n'est écrit (transaction annulée).
 * @template T
 * @param {"real"|"demo"} dataset
 * @param {(store:any)=>T|Promise<T>} mutator
 * @returns {Promise<T>}
 */
export function withStore(dataset, mutator) {
  const q = queues();
  const previous = q.get(dataset) || Promise.resolve();
  const run = previous.catch(() => {}).then(async () => {
    const store = readStore(dataset);
    const result = await mutator(store);
    // V9-03 : une ligne de récolte engagée dans le stock commercial ne peut ni disparaître ni
    // descendre sous ses bocaux engagés. Contrôle AVANT écriture : en cas de refus, rien n'est écrit.
    if (dataset === "real") {
      const { assertGestionCompatible } = await import("../commerce/gestionLink.mjs");
      await assertGestionCompatible(store);
    }
    writeStoreAtomic(dataset, store);
    return result;
  });
  q.set(dataset, run.catch(() => {}));
  return run;
}
