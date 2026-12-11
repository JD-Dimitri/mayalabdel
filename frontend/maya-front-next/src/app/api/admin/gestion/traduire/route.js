import { NextResponse } from "next/server";
import { isAdmin, sameOrigin } from "@/lib/gestion/http";
import { TARGET_LANGS, resolveText, requestTranslations, within, humanOnly } from "@/lib/i18n/translationEngine.mjs";

// Traduction d'un texte de la Gestion (variété, fiche, espace client) demandée par l'admin
// (11/12/2026). Même contrat que /api/admin/translate ({ text, targetLang } → { translatedText }),
// mais par le moteur commun : correction manuelle > dictionnaire métier > cache > fournisseur
// filtré. /api/admin/translate reste réservé à la correspondance privée (jamais mise en cache ici).
export async function POST(request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origine refusée" }, { status: 403 });
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Requête invalide" }, { status: 400 }); }
  const text = String(body?.text || "").trim().slice(0, 5000);
  const lang = String(body?.targetLang || "");
  if (!text || (lang !== "fr" && !TARGET_LANGS.includes(lang))) return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  if (lang === "fr") return NextResponse.json({ translatedText: text });
  let r = resolveText(text, lang);
  if (!r.translated && humanOnly()) {
    return NextResponse.json({ error: "Traduction humaine : à saisir dans Gestion → 5. Traductions des fiches.", human: true }, { status: 409 });
  }
  if (!r.translated) {
    await within(requestTranslations([text], [lang]), 15000);
    r = resolveText(text, lang);
  }
  if (!r.translated) return NextResponse.json({ error: "Le service n'a pas fourni de traduction fiable. Réessayez plus tard ou saisissez-la dans « Traductions des fiches »." }, { status: 502 });
  return NextResponse.json({ translatedText: r.value, status: r.status });
}
