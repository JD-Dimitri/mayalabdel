import { NextResponse } from "next/server";
import { signSession, verifyPassword } from "@/lib/admin-auth";
import { getMaintenanceState, encodeCookieValue } from "@/lib/maintenance";

export async function POST(request) {
  const { username, password } = await request.json();

  const validUser = username === process.env.ADMIN_USERNAME;
  const validPass = verifyPassword(password);

  if (!validUser || !validPass) {
    // Délai volontaire pour ralentir les tentatives brute-force
    await new Promise((r) => setTimeout(r, 800));
    return NextResponse.json({ error: "Identifiants incorrects" }, { status: 401 });
  }

  const session = signSession();
  const response = NextResponse.json({ ok: true });

  response.cookies.set("maya-admin", session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 30 * 60, // 30 minutes (renouvelé automatiquement par middleware)
    path: "/",
  });

  // Repose le cookie maintenance au login pour survivre aux redémarrages serveur
  const { enabled, extraPaths } = getMaintenanceState();
  response.cookies.set("maya-maintenance", encodeCookieValue(enabled, extraPaths), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });

  return response;
}
