import { NextResponse } from "next/server";
import { isAdmin, sameOrigin } from "@/lib/gestion/http";
import { verifyPassword } from "@/lib/admin-auth";
import { hit, clientIp } from "@/lib/rateLimit";
import { view, action, autoRefresh, autoSync, STEP_UP_ACTIONS } from "@/lib/commerce/service.mjs";
import { mailOrigin } from "@/lib/email/luxury.js";

// V9 §032 — API du Suivi de production (Admin). Session administrateur + même origine exigées.
// Le rôle est fixé ici, côté serveur : aucune donnée du navigateur ne peut l'élever.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ADMIN = { role: "admin", id: "admin" };

function fail(e) {
  const status = e?.status || (e?.code ? 400 : 500);
  if (status >= 500) console.error("[suivi-production]", e?.message || e);
  const body = { ok: false, code: e?.code || "ERREUR", error: status >= 500 ? "Erreur interne." : e.message };
  if (e?.duplicates !== undefined) body.duplicates = e.duplicates;
  if (e?.checks !== undefined) body.checks = e.checks;
  return NextResponse.json(body, { status });
}

const safe = (data) => JSON.parse(JSON.stringify(data ?? null, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));

export async function GET(request) {
  if (!(await isAdmin())) return NextResponse.json({ ok: false }, { status: 403 });
  const url = new URL(request.url);
  try {
    const name = url.searchParams.get("vue") || "dashboard";
    if (name === "devises" || name === "dashboard") await autoRefresh();
    if (["dashboard", "stock", "gestion", "ouverture", "etat"].includes(name) || name.startsWith("rapport-")) await autoSync();
    return NextResponse.json({ ok: true, data: safe(view(name, ADMIN, Object.fromEntries(url.searchParams))) });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(request) {
  if (!sameOrigin(request) || !(await isAdmin())) return NextResponse.json({ ok: false }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.action !== "string") return NextResponse.json({ ok: false, error: "Requête invalide." }, { status: 400 });
  if (STEP_UP_ACTIONS.has(body.action)) {
    const limited = hit(`suivi-stepup:${clientIp(request)}`, { limit: 10, windowMs: 15 * 60 * 1000 });
    if (!limited.allowed) return NextResponse.json({ ok: false, error: "Trop de tentatives." }, { status: 429 });
    if (!verifyPassword(String(body.password || ""))) return NextResponse.json({ ok: false, code: "MOT_DE_PASSE", error: "Mot de passe administrateur requis pour cette opération." }, { status: 401 });
  }
  try {
    return NextResponse.json({ ok: true, data: safe(await action(body.action, ADMIN, body.payload || {}, { origin: mailOrigin(request) })) });
  } catch (e) {
    return fail(e);
  }
}
