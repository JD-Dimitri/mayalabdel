import { readFileSync, writeFileSync, mkdirSync, renameSync, unlinkSync } from "fs";
import { join, dirname } from "path";
import { randomUUID } from "node:crypto";
import { areValidMaintenancePaths } from "../data/siteRoutes.js";

// MAINTENANCE_FILE : chemin de remplacement réservé aux tests isolés.
const FILE = process.env.MAINTENANCE_FILE || join(process.cwd(), "data", "maintenance.json");

const DEFAULT_EXTRA_PATHS = [];

export function getMaintenanceState() {
  try {
    const data = JSON.parse(readFileSync(FILE, "utf8"));
    if (typeof data.enabled !== "boolean" ||
        !areValidMaintenancePaths(data.extraPaths)) {
      throw new Error("Configuration maintenance invalide");
    }
    return {
      enabled: data.enabled,
      extraPaths: data.extraPaths,
    };
  } catch {
    return { enabled: process.env.NODE_ENV === "production", extraPaths: DEFAULT_EXTRA_PATHS };
  }
}

export function setMaintenanceState(enabled, extraPaths) {
  if (typeof enabled !== "boolean") return false;
  if (extraPaths !== undefined &&
      !areValidMaintenancePaths(extraPaths)) return false;
  const temp = FILE + "." + randomUUID() + ".tmp";
  try {
    mkdirSync(dirname(FILE), { recursive: true });
    const current = getMaintenanceState();
    const paths = Array.isArray(extraPaths) ? extraPaths : current.extraPaths;
    writeFileSync(
      temp,
      JSON.stringify({ enabled, extraPaths: paths }, null, 2),
      { encoding: "utf8", mode: 0o600, flag: "wx" }
    );
    renameSync(temp, FILE);
    return true;
  } catch {
    try { unlinkSync(temp); } catch {}
    return false;
  }
}

// Cookie historique conserve pour compatibilite, non utilise pour autoriser les acces.
// Format : "0" (off) | "1|/path1|/path2|..." (on + chemins autorisés)
export function encodeCookieValue(enabled, extraPaths) {
  if (!enabled) return "0";
  const paths = Array.isArray(extraPaths) ? extraPaths : DEFAULT_EXTRA_PATHS;
  return "1|" + paths.join("|");
}

export function decodeCookieValue(value) {
  if (!value || value === "0") return { enabled: false, extraPaths: [] };
  const parts = value.split("|");
  if (parts[0] !== "1") return { enabled: false, extraPaths: [] };
  return { enabled: true, extraPaths: parts.slice(1) };
}
