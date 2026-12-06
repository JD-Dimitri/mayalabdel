import { NextResponse } from "next/server";
import { ingestImage, SurveillanceError } from "@/lib/surveillance/service.mjs";
import { hit, clientIp } from "@/lib/rateLimit";

// Réception des images envoyées par les caméras des ruchers (module
// Surveillance). Clé secrète propre à chaque caméra :
//   en-tête « Authorization: Bearer <clé> »  (recommandé)
//   ou paramètre « ?key=<clé> » pour les caméras qui ne savent pas envoyer
//   d'en-tête (la clé circule alors dans l'adresse : HTTPS obligatoire).
// Corps : l'image JPEG/PNG brute, ou un formulaire multipart (champ « file »
// ou premier fichier). Toujours accessible, même en maintenance (/api).
export async function POST(request, { params }) {
  const { camera } = await params;
  const limit = hit(`surv-ingest:${clientIp(request)}`, { limit: 120, windowMs: 60 * 1000 });
  if (!limit.allowed) return NextResponse.json({ error: "Trop d'envois." }, { status: 429 });
  const url = new URL(request.url);
  const auth = request.headers.get("authorization") || "";
  const key = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : url.searchParams.get("key") || "";
  let buffer;
  try {
    const type = request.headers.get("content-type") || "";
    if (type.startsWith("multipart/form-data")) {
      const form = await request.formData();
      const f = form.get("file") || [...form.values()].find((v) => v instanceof File);
      if (!(f instanceof File)) return NextResponse.json({ error: "Aucune image." }, { status: 400 });
      buffer = Buffer.from(await f.arrayBuffer());
    } else {
      buffer = Buffer.from(await request.arrayBuffer());
    }
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  try {
    const r = await ingestImage(String(camera || ""), key, buffer, { trigger: url.searchParams.get("trigger") || "", note: url.searchParams.get("note") || "" });
    return NextResponse.json(r, { status: 201 });
  } catch (error) {
    const status = error instanceof SurveillanceError ? error.status : 500;
    return NextResponse.json({ error: error instanceof SurveillanceError ? error.message : "Erreur interne." }, { status });
  }
}
