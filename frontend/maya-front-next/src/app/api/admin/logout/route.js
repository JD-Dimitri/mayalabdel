import { NextResponse } from "next/server";
import { COOKIE_NAME, cookieOptions, revokeSession } from "@/lib/admin-session.mjs";

// Déconnexion volontaire : la session est révoquée côté serveur (si c'est bien
// la session active) puis le cookie est effacé. Un formulaire HTML (bouton
// « Déconnecter » de Gestion) est renvoyé vers la page de connexion ; un appel
// fetch reçoit { ok: true }.
export async function POST(request) {
  try {
    revokeSession(request.cookies.get(COOKIE_NAME)?.value);
  } catch (error) {
    console.error("[admin/logout]", error?.message || error);
  }
  const isForm = (request.headers.get("accept") || "").includes("text/html");
  const response = isForm
    ? NextResponse.redirect(new URL("/admin/login", request.url), 303)
    : NextResponse.json({ ok: true });
  response.cookies.set(COOKIE_NAME, "", cookieOptions(request, 0));
  return response;
}
