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

  // Ni identifiant ni mot de passe dans un cookie ou une adresse : Admin les saisit lui-même.
  return NextResponse.json({ ok: true });
}
