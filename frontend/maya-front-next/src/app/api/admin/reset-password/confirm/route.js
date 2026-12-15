import { NextResponse } from "next/server";
import { consumeResetToken, setPassword } from "@/lib/admin-auth";
import { revokeAllSessions } from "@/lib/admin-session.mjs";
import { cancelChallenge } from "@/lib/admin-2fa.mjs";
import { hit, clientIp } from "@/lib/rateLimit";

export async function POST(request) {
  // V9.1-01 (§018) : limite les essais de jeton.
  const perIp = hit(`reset-confirm:${clientIp(request)}`, { limit: 10, windowMs: 60 * 60 * 1000 });
  if (!perIp.allowed) {
    return NextResponse.json({ error: "Trop de tentatives. Réessayez dans quelques minutes." }, { status: 429, headers: { "Retry-After": String(perIp.retryAfterSec || 60) } });
  }
  let token, password;
  try { ({ token, password } = await request.json()); } catch { return NextResponse.json({ error: "Requête invalide" }, { status: 400 }); }

  if (typeof token !== "string" || typeof password !== "string" || password.length < 8) {
    return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  }

  const email = consumeResetToken(token);
  if (!email) {
    return NextResponse.json({ error: "Lien invalide ou expiré." }, { status: 400 });
  }

  setPassword(password);
  // Toute session Admin ouverte (éventuellement par un tiers) est fermée : nouvelle connexion obligatoire.
  revokeAllSessions();
  // V9.2 : la réinitialisation annule aussi toute demande de code en cours.
  try { cancelChallenge("code.annule-reinitialisation", { ip: clientIp(request) }); } catch { /* rien en cours */ }

  // Ni identifiant ni mot de passe dans un cookie ou une adresse : Admin les saisit lui-même.
  return NextResponse.json({ ok: true });
}
