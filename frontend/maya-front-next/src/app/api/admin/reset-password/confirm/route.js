import { NextResponse } from "next/server";
import { consumeResetToken, setPassword } from "@/lib/admin-auth";

export async function POST(request) {
  const { token, password } = await request.json();

  if (!token || !password || password.length < 8) {
    return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  }

  const email = consumeResetToken(token);
  if (!email) {
    return NextResponse.json({ error: "Lien invalide ou expiré." }, { status: 400 });
  }

  setPassword(password);

  const username = process.env.ADMIN_USERNAME || "";
  // Cookie de pré-remplissage (non-httpOnly pour lecture JS) — expire dans 90 secondes
  const prefillValue = Buffer.from(`${username}|${password}`).toString("base64");

  const response = NextResponse.json({ ok: true });
  response.cookies.set("maya-reset-prefill", prefillValue, {
    httpOnly: false,
    sameSite: "strict",
    maxAge: 90,
    path: "/admin",
  });

  return response;
}
