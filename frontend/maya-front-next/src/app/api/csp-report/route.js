// SEC-00 (V6.5) — Réception des rapports de la CSP en mode observation.
// Données minimales : date, chemin de la page SANS paramètres, directive, hôte bloqué.
// Jamais d'adresse IP, de cookie ni d'URL complète. Journal plafonné à 256 Ko (data/, hors Git).
import { NextResponse } from "next/server";
import { appendFileSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { hit, clientIp } from "@/lib/rateLimit";
import { summarize } from "@/lib/cspReport.mjs";

const MAX_BYTES = 256 * 1024;

function logFile() {
  return join(process.env.GESTION_DATA_DIR || join(process.cwd(), "data"), "csp-reports.log");
}

export async function POST(request) {
  if (!hit(`csp:${clientIp(request)}`, { limit: 30, windowMs: 10 * 60 * 1000 }).allowed) {
    return new NextResponse(null, { status: 204 });
  }
  let body;
  try {
    const text = await request.text();
    if (text.length > 20000) return new NextResponse(null, { status: 204 });
    body = JSON.parse(text);
  } catch {
    return new NextResponse(null, { status: 204 });
  }
  try {
    const file = logFile();
    let size = 0;
    try { size = statSync(file).size; } catch { /* absent */ }
    if (size < MAX_BYTES) {
      mkdirSync(join(file, ".."), { recursive: true });
      const at = new Date().toISOString();
      const lines = summarize(body).map((r) => JSON.stringify({ at, ...r })).join("\n");
      if (lines) appendFileSync(file, `${lines}\n`, { mode: 0o600 });
    }
  } catch { /* le rapport est facultatif : jamais d'erreur renvoyée */ }
  return new NextResponse(null, { status: 204 });
}
