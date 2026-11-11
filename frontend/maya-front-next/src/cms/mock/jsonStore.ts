import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { join } from "path";

// Petit magasin JSON typé, même principe que src/lib/eurofins.js /
// src/lib/maintenance.js (fichiers sous data/, jamais public/) — mais
// autonome : le module src/cms/** ne dépend d'aucun fichier de l'ancien
// système Eurofins, pour rester swappable indépendamment (voir
// ProductRepository/AccessCodeRepository, destinés à être remplacés par de
// vrais appels Symfony sans toucher au reste du CMS).

const DATA_DIR = join(process.cwd(), "data");

export function readJsonArray<T>(fileName: string): T[] {
  try {
    const data = JSON.parse(readFileSync(join(DATA_DIR, fileName), "utf8"));
    return Array.isArray(data) ? (data as T[]) : [];
  } catch {
    return [];
  }
}

export function writeJsonArray<T>(fileName: string, rows: T[]): void {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(join(DATA_DIR, fileName), JSON.stringify(rows, null, 2), "utf8");
}
