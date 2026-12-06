import { NextResponse } from "next/server";
import { verifyClientCode } from "@/lib/gestion/service.mjs";
import { makeDocToken } from "@/lib/eurofinsDocs";
import { hit, clientIp } from "@/lib/rateLimit";

// Espace client /client/informations-gestion (V2 du module /gestion) :
// un code client donne accès UNIQUEMENT aux informations de son miel
// (miel, année, récolte, codes produit, images, analyses). Aucune donnée ni
// action d'administration n'est exposée. Données réelles uniquement.
export async function POST(request) {
  const limit = hit(`client-infos:${clientIp(request)}`, { limit: 10, windowMs: 10 * 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json({ ok: false, reason: "too_many" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
  }
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, reason: "invalid" }, { status: 400 }); }
  const code = typeof body?.code === "string" ? body.code.trim().slice(0, 64) : "";
  if (!code) return NextResponse.json({ ok: false, reason: "not_found" }, { status: 422 });
  const r = await verifyClientCode("real", code);
  if (!r.ok) return NextResponse.json({ ok: false, reason: "not_found" }, { status: 200 });
  return NextResponse.json({
    ok: true,
    products: r.products.map((p) => ({
      variety: p.variety,
      scientificName: p.scientificName,
      description: p.description,
      terroir: p.terroir,
      color: p.color,
      images: p.images.map((x) => ({ alt: x.alt, url: `/api/eurofins/image?f=${encodeURIComponent(x.file)}` })),
      year: p.year,
      harvestNumber: p.harvestNumber,
      harvestDate: p.harvestDate,
      harvest: p.harvest,
      productType: p.productType,
      references: p.references,
      referenceCount: p.referenceCount,
    })),
    documents: r.documents.map((d) => ({
      label: d.title,
      date: d.analysisDate,
      laboratory: d.laboratory,
      url: `/api/eurofins/pdf?k=${makeDocToken(d.fileName, d.title)}`,
      downloadUrl: d.allowDownload ? `/api/eurofins/pdf?k=${makeDocToken(d.fileName, "dl")}&dl=1` : null,
    })),
  }, { headers: { "Cache-Control": "no-store" } });
}
