import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifySession } from "@/lib/admin-auth";
import { getMaintenanceState, setMaintenanceState, encodeCookieValue } from "@/lib/maintenance";

async function checkAuth() {
  const cookieStore = await cookies();
  const session = cookieStore.get("maya-admin")?.value;
  return verifySession(session);
}

function applyMaintenanceCookie(response, enabled, extraPaths) {
  response.cookies.set("maya-maintenance", encodeCookieValue(enabled, extraPaths), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    // Pas de maxAge → cookie de session : expire à la fermeture du navigateur
    // On le repose à chaque toggle pour le rafraîchir
    maxAge: 60 * 60 * 24 * 365, // 1 an (persistant)
    path: "/",
  });
}

export async function GET() {
  const isAdmin = await checkAuth();
  if (!isAdmin) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  const state = getMaintenanceState();
  const response = NextResponse.json(state);
  // Rafraîchit le cookie à chaque visite admin pour survivre aux redémarrages serveur
  applyMaintenanceCookie(response, state.enabled, state.extraPaths);
  return response;
}

export async function POST(request) {
  const isAdmin = await checkAuth();
  if (!isAdmin) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const body = await request.json();
  const enabled = Boolean(body.enabled);
  const extraPaths = Array.isArray(body.extraPaths) ? body.extraPaths : undefined;

  const ok = setMaintenanceState(enabled, extraPaths);
  if (!ok) {
    return NextResponse.json({ error: "Impossible d'écrire l'état" }, { status: 500 });
  }

  const state = getMaintenanceState();
  const response = NextResponse.json(state);
  applyMaintenanceCookie(response, state.enabled, state.extraPaths);
  return response;
}
