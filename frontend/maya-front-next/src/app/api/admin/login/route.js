import { NextResponse } from "next/server";
import { verifyPassword, adminResetEmail } from "@/lib/admin-auth";
import { cookieOptions } from "@/lib/admin-session.mjs";
import { startChallenge, cancelChallenge, logEvent, pendingToken, PENDING_COOKIE, AdminCodeError } from "@/lib/admin-2fa.mjs";
import { sendAdminCode, mailReady } from "@/lib/accounts/mail.mjs";
import { maskEmail } from "@/lib/accounts/accounts.mjs";
import { mailOrigin } from "@/lib/email/luxury.js";
import { hit, clientIp } from "@/lib/rateLimit";

// SEC-00 (V6.5) : 10 tentatives par IP et par quart d'heure (en plus du délai de 800 ms).
// Pas de limite globale : elle permettrait à un tiers de bloquer la connexion d'Abdel.
// V9.2 : le mot de passe seul n'ouvre AUCUNE session. Il déclenche l'envoi d'un code
// XXXX-XXXX-XXXX-XXXX à l'adresse Admin ; la session naît dans /api/admin/login/code.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function tooMany(r) {
  return NextResponse.json({ error: "Trop de tentatives. Réessayez dans quelques minutes." }, { status: 429, headers: { "Retry-After": String(r.retryAfterSec || 60) } });
}

export async function POST(request) {
  const ip = clientIp(request);
  const limited = hit(`admin-login:${ip}`, { limit: 10, windowMs: 15 * 60 * 1000 });
  if (!limited.allowed) return tooMany(limited);
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }
  const { username, password } = body || {};

  let challenge;
  try {
    const validUser = typeof username === "string" && username === process.env.ADMIN_USERNAME;
    const validPass = typeof password === "string" && verifyPassword(password);

    if (!validUser || !validPass) {
      logEvent("mot-de-passe.refuse", { ip });
      // Délai volontaire pour ralentir les tentatives brute-force
      await new Promise((r) => setTimeout(r, 800));
      return NextResponse.json({ error: "Identifiants incorrects" }, { status: 401 });
    }
    challenge = startChallenge({ ip });
  } catch (error) {
    if (error instanceof AdminCodeError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    // Configuration incomplète (ex. ADMIN_SECRET absent en production) : échec explicite, sans détail sensible.
    console.error("[admin/login]", error?.message || error);
    return NextResponse.json({ error: "Connexion administrateur indisponible : configuration du serveur à compléter." }, { status: 503 });
  }

  const email = adminResetEmail();
  let delivered = false;
  if (email && mailReady()) {
    try {
      await sendAdminCode(email, challenge.code, mailOrigin(request));
      delivered = true;
    } catch (e) {
      console.error("[admin/login] envoi du code en échec :", e?.code || e?.responseCode || "erreur");
    }
  }
  if (!delivered) logEvent("code.envoi-impossible", { ip });

  // La demande reste ouverte même si l'envoi a échoué : la procédure de secours par SSH
  // (scripts/admin-secours-code.mjs) peut alors fournir un code. Aucun code dans la réponse.
  const response = NextResponse.json({
    ok: true,
    step: "code",
    channel: "email",
    masked: email ? maskEmail(email) : "",
    delivered,
    expiresAt: challenge.expiresAt,
    resendAt: challenge.resendAt,
  });
  response.cookies.set(PENDING_COOKIE, pendingToken(challenge.id, challenge.expiresAt), cookieOptions(request, 30 * 60));
  return response;
}

/** Retour à la connexion : la demande en cours est annulée. */
export async function DELETE(request) {
  try { cancelChallenge("code.abandonne", { ip: clientIp(request) }); } catch { /* rien en cours */ }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(PENDING_COOKIE, "", cookieOptions(request, 0));
  return response;
}
