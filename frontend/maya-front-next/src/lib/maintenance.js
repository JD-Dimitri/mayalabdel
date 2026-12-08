import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { join } from "path";

// MAINTENANCE_FILE : chemin de remplacement réservé aux tests isolés.
const FILE = process.env.MAINTENANCE_FILE || join(process.cwd(), "data", "maintenance.json");

const DEFAULT_EXTRA_PATHS = [];

export function getMaintenanceState() {
  try {
    const data = JSON.parse(readFileSync(FILE, "utf8"));
    return {
      enabled: Boolean(data.enabled),
      extraPaths: Array.isArray(data.extraPaths) ? data.extraPaths : DEFAULT_EXTRA_PATHS,
    };
  } catch {
    return { enabled: false, extraPaths: DEFAULT_EXTRA_PATHS };
  }
}

export function setMaintenanceState(enabled, extraPaths) {
  try {
    mkdirSync(join(process.cwd(), "data"), { recursive: true });
    const current = getMaintenanceState();
    const paths = Array.isArray(extraPaths) ? extraPaths : current.extraPaths;
    writeFileSync(
      FILE,
      JSON.stringify({ enabled: Boolean(enabled), extraPaths: paths }, null, 2),
      "utf8"
    );
    return true;
  } catch {
    return false;
  }
}

// Encode l'état dans un cookie lisible par le middleware (Edge Runtime, pas de fs)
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
