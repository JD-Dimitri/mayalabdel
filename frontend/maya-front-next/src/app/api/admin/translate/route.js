import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifySession } from "@/lib/admin-auth";
import { translate } from "@/lib/translate";

const SUPPORTED_LANGS = new Set(["fr", "en", "ja", "zh", "ar", "ko"]);

export async function POST(request) {
  const cookieStore = await cookies();
  if (!verifySession(cookieStore.get("maya-admin")?.value)) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const { text, targetLang } = await request.json();
  const sourceText = String(text || "").trim();

  if (!sourceText || !SUPPORTED_LANGS.has(targetLang)) {
    return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  }

  try {
    const translatedText = targetLang === "fr"
      ? sourceText
      : await translate(sourceText, "fr", targetLang);
    return NextResponse.json({ translatedText });
  } catch {
    return NextResponse.json(
      { error: "Le service n'a pas fourni de traduction fiable. Réessayez avant l'envoi." },
      { status: 502 }
    );
  }
}
