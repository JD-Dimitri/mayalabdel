import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { openCommerceDb } from "@/lib/commerce/db.mjs";
import { autoSync } from "@/lib/commerce/service.mjs";
import { spacesOpen, startLogin, resendCode, finishLogin, startRecovery, setPasswordWithToken, readSession, logout, cancelChallenge, CODE_TTL_MS, CODE_RESEND_MS } from "@/lib/accounts/accounts.mjs";
import { portalView, portalAction } from "@/lib/accounts/portal.mjs";
import { sendCode, sendRecovery } from "@/lib/accounts/mail.mjs";
import { mailOrigin } from "@/lib/email/luxury.js";
import { sameOrigin } from "@/lib/gestion/http";
import { hit, clientIp } from "@/lib/rateLimit";

// V9-05 — espaces individuels (collaborateurs, partenaires, clients). Espaces fermés : 404, comme
// si la route n'existait pas. L'identité et le rôle viennent de la session relue en base.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const COOKIE = "maya-compte";
const NO_STORE = { "Cache-Control": "no-store" };
const json = (body, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });
const safe = (data) => JSON.parse(JSON.stringify(data ?? null, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));
const cookieOptions = (maxAge) => ({ httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge });
const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");

function fail(e) {
  const status = e?.status || (e?.code ? 400 : 500);
  if (status >= 500) console.error("[compte]", e?.message || e);
  return json({ ok: false, code: status >= 500 && !e?.status ? "ERREUR" : e?.code || "ERREUR" }, status);
}

const ROLES = ["collaborateur", "partenaire", "client"];

export async function GET(request) {
  try {
    const db = openCommerceDb();
    if (!spacesOpen(db)) return json({ ok: false }, 404);
    const session = readSession(db, (await cookies()).get(COOKIE)?.value);
    // Chaque page n'affiche que l'espace de son rôle.
    if (!session || session.who.role !== new URL(request.url).searchParams.get("espace")) return json({ ok: false, code: "NON_AUTHENTIFIE" }, 401);
    await autoSync();
    return json({ ok: true, data: safe(portalView(db, session)) });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(request) {
  if (!sameOrigin(request)) return json({ ok: false }, 403);
  let db;
  try { db = openCommerceDb(); if (!spacesOpen(db)) return json({ ok: false }, 404); } catch (e) { return fail(e); }
  const body = await request.json().catch(() => null);
  if (!body || typeof body.action !== "string") return json({ ok: false, code: "REQUETE" }, 400);
  const ip = clientIp(request);
  const limited = (name, limit) => !hit(`compte-${name}:${ip}`, { limit, windowMs: 15 * 60 * 1000 }).allowed;
  const tooMany = () => json({ ok: false, code: "TROP_D_ESSAIS" }, 429);
  const origin = mailOrigin(request);
  const value = (await cookies()).get(COOKIE)?.value;
  const role = ROLES.includes(body.espace) ? body.espace : "";

  try {
    switch (body.action) {
      case "connexion": {
        if (limited("connexion", 20)) return tooMany();
        const r = await startLogin(db, { email: str(body.email, 254), password: str(body.password, 200), role });
        try { await sendCode(r.send, origin); } catch (e) {
          console.error("[compte] envoi du code en échec :", e?.code || e?.responseCode || "erreur");
          cancelChallenge(db, r.challengeId);
          return json({ ok: false, code: "ENVOI_IMPOSSIBLE" }, 502);
        }
        const at = Date.now();
        return json({ ok: true, challenge: r.challengeId, masked: r.masked, channel: "email", expiresAt: at + CODE_TTL_MS, resendAt: at + CODE_RESEND_MS });
      }
      case "renvoi": {
        if (limited("renvoi", 10)) return tooMany();
        const r = resendCode(db, str(body.challenge, 80));
        try { await sendCode(r.send, origin); } catch (e) {
          console.error("[compte] renvoi du code en échec :", e?.code || e?.responseCode || "erreur");
          cancelChallenge(db, str(body.challenge, 80));
          return json({ ok: false, code: "ENVOI_IMPOSSIBLE" }, 502);
        }
        const at = Date.now();
        return json({ ok: true, expiresAt: at + CODE_TTL_MS, resendAt: at + CODE_RESEND_MS });
      }
      case "code": {
        if (limited("code", 30)) return tooMany();
        const r = finishLogin(db, { challengeId: str(body.challenge, 80), code: str(body.code, 40) });
        if (value) logout(db, value); // rotation : l'ancienne session de ce navigateur est fermée
        const res = json({ ok: true });
        res.cookies.set(COOKIE, r.session, cookieOptions(r.maxAge));
        return res;
      }
      case "recuperation": {
        if (limited("recuperation", 5)) return tooMany();
        const r = startRecovery(db, str(body.email, 254));
        // Envoi sans attendre : ni la réponse ni sa durée ne révèlent si l'adresse existe.
        if (r.send) sendRecovery(r.send, origin).catch((e) => console.error("[compte] envoi de récupération en échec :", e?.code || e?.responseCode || "erreur"));
        return json({ ok: true });
      }
      case "mot-de-passe": {
        if (limited("mot-de-passe", 10)) return tooMany();
        await setPasswordWithToken(db, str(body.token, 100), str(body.password, 200));
        return json({ ok: true });
      }
      case "deconnexion": {
        logout(db, value, { everywhere: body.partout === true });
        const res = json({ ok: true });
        res.cookies.set(COOKIE, "", cookieOptions(0));
        return res;
      }
      case "operation": {
        const session = readSession(db, value);
        if (!session) return json({ ok: false, code: "NON_AUTHENTIFIE" }, 401);
        if (!hit(`compte-operation:${session.accountId}`, { limit: 60, windowMs: 10 * 60 * 1000 }).allowed) return tooMany();
        const payload = body.payload && typeof body.payload === "object" ? body.payload : {};
        return json({ ok: true, data: safe(await portalAction(db, session.who, str(body.operation, 40), payload)) });
      }
      default: return json({ ok: false, code: "REQUETE" }, 400);
    }
  } catch (e) {
    return fail(e);
  }
}
