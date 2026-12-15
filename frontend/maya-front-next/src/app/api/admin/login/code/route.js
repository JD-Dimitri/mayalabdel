import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { signSession, adminResetEmail } from "@/lib/admin-auth";
import { COOKIE_NAME, cookieOptions } from "@/lib/admin-session.mjs";
import { verifyChallenge, resendChallenge, pendingState, readPendingToken, PENDING_COOKIE, AdminCodeError, logEvent } from "@/lib/admin-2fa.mjs";
import { sendAdminCode, mailReady } from "@/lib/accounts/mail.mjs";
import { maskEmail } from "@/lib/accounts/accounts.mjs";
import { getMaintenanceState, encodeCookieValue } from "@/lib/maintenance";
import { mailOrigin } from "@/lib/email/luxury.js";
import { hit, clientIp } from "@/lib/rateLimit";

// V9.2 — deuxième étape de la connexion Admin : code XXXX-XXXX-XXXX-XXXX.
// L'identifiant de la demande vient uniquement du cookie httpOnly signé posé à l'étape 1.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const pendingId = async () => readPendingToken((await cookies()).get(PENDING_COOKIE)?.value);
const fail = (e) => {
  if (e instanceof AdminCodeError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
  console.error("[admin/login/code]", e?.message || e);
  return NextResponse.json({ error: "Connexion administrateur indisponible." }, { status: 503 });
};

/** État de la demande en cours (rafraîchissement de page : aucun nouveau code n'est envoyé). */
export async function GET() {
  const state = pendingState(await pendingId());
  if (!state) return NextResponse.json({ ok: true, pending: false });
  const email = adminResetEmail();
  return NextResponse.json({ ok: true, pending: true, channel: "email", masked: email ? maskEmail(email) : "", ...state });
}

export async function POST(request) {
  const ip = clientIp(request);
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Requête invalide" }, { status: 400 }); }
  const id = await pendingId();
  if (!id) return NextResponse.json({ error: "Demande expirée : reconnectez-vous.", code: "CODE_EXPIRE" }, { status: 401 });

  if (body?.action === "renvoyer") {
    if (!hit(`admin-code-renvoi:${ip}`, { limit: 8, windowMs: 15 * 60 * 1000 }).allowed) return NextResponse.json({ error: "Trop de demandes. Réessayez plus tard." }, { status: 429 });
    try {
      const r = resendChallenge(id, { ip });
      const email = adminResetEmail();
      let delivered = false;
      if (email && mailReady()) {
        try { await sendAdminCode(email, r.code, mailOrigin(request)); delivered = true; } catch (e) { console.error("[admin/login/code] renvoi en échec :", e?.code || e?.responseCode || "erreur"); }
      }
      if (!delivered) logEvent("code.envoi-impossible", { ip });
      return NextResponse.json({ ok: true, delivered, expiresAt: r.expiresAt, resendAt: r.resendAt });
    } catch (e) { return fail(e); }
  }

  if (!hit(`admin-code:${ip}`, { limit: 30, windowMs: 15 * 60 * 1000 }).allowed) return NextResponse.json({ error: "Trop de tentatives. Réessayez plus tard." }, { status: 429 });
  let session;
  try {
    verifyChallenge(id, typeof body?.code === "string" ? body.code : "", { ip });
    // Session exclusive : la session précédente est révoquée (voir src/lib/admin-session.mjs).
    session = signSession();
  } catch (e) { return fail(e); }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE_NAME, session, cookieOptions(request));
  response.cookies.set(PENDING_COOKIE, "", cookieOptions(request, 0));
  // Repose le cookie maintenance à la connexion pour survivre aux redémarrages serveur
  const { enabled, extraPaths } = getMaintenanceState();
  response.cookies.set("maya-maintenance", encodeCookieValue(enabled, extraPaths), cookieOptions(request, 60 * 60 * 24 * 365));
  return response;
}
