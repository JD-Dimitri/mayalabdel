import { NextResponse } from "next/server";
import { signSession, verifyPassword } from "@/lib/admin-auth";
import { COOKIE_NAME, cookieOptions } from "@/lib/admin-session.mjs";
import { getMaintenanceState, encodeCookieValue } from "@/lib/maintenance";
import { hit, clientIp } from "@/lib/rateLimit";

// SEC-00 (V6.5) : 10 tentatives par IP et par quart d'heure (en plus du délai de 800 ms).
// Pas de limite globale : elle permettrait à un tiers de bloquer la connexion d'Abdel.
function tooMany(r) {
  return NextResponse.json({ error: "Trop de tentatives. Réessayez dans quelques minutes." }, { status: 429, headers: { "Retry-After": String(r.retryAfterSec || 60) } });
}

export async function POST(request) {
  const limited = hit(`admin-login:${clientIp(request)}`, { limit: 10, windowMs: 15 * 60 * 1000 });
  if (!limited.allowed) return tooMany(limited);
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }
  const { username, password } = body || {};

  let session;
  try {
    const validUser = typeof username === "string" && username === process.env.ADMIN_USERNAME;
    const validPass = typeof password === "string" && verifyPassword(password);

    if (!validUser || !validPass) {
      // Délai volontaire pour ralentir les tentatives brute-force
      await new Promise((r) => setTimeout(r, 800));
      return NextResponse.json({ error: "Identifiants incorrects" }, { status: 401 });
    }

    // Session exclusive : nouvel identifiant aléatoire enregistré comme session
    // active ; la session précédente est révoquée (voir src/lib/admin-session.mjs).
    session = signSession();
  } catch (error) {
    // Configuration incomplète (ex. ADMIN_SECRET absent en production) : échec explicite, sans détail sensible.
    console.error("[admin/login]", error?.message || error);
    return NextResponse.json({ error: "Connexion administrateur indisponible : configuration du serveur à compléter." }, { status: 503 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE_NAME, session, cookieOptions(request));

  // Repose le cookie maintenance au login pour survivre aux redémarrages serveur
  const { enabled, extraPaths } = getMaintenanceState();
  response.cookies.set("maya-maintenance", encodeCookieValue(enabled, extraPaths), cookieOptions(request, 60 * 60 * 24 * 365));

  return response;
}
