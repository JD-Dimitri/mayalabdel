import { NextResponse } from "next/server";
import { verifyClientCode, verifyProductCode } from "@/lib/gestion/service.mjs";
import { makeDocToken } from "@/lib/eurofinsDocs";
import { hit, clientIp } from "@/lib/rateLimit";

// Espace client /client/informations-gestion (V2 du module /gestion) :
// le CODE PRODUIT imprimé (ex. TR001-089/345), une fois l'accès donné depuis
// /admin/gestion, donne accès UNIQUEMENT aux informations de son miel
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
  // Compatibilité : les anciens codes d'accès MLC-XXXX-XXXX-XXXX restent lus.
  const choice = typeof body?.choice === "string" ? body.choice.slice(0, 64) : null;
  const r = /^MLC[-\s]?[A-Z0-9]{4}[-\s]?[A-Z0-9]{4}/i.test(code) ? await verifyClientCode("real", code) : await verifyProductCode("real", code, choice);
  if (r.ok && r.ambiguous) {
    return NextResponse.json({ ok: true, ambiguous: true, choices: r.choices }, { headers: { "Cache-Control": "no-store" } });
  }
  if (!r.ok) return NextResponse.json({ ok: false, reason: r.reason === "already_used" || r.reason === "expired" ? r.reason : "not_found" }, { status: 200 });
  return NextResponse.json({
    ok: true,
    // Espace modifié depuis /admin/gestion (accueil, images, informations supplémentaires).
    space: r.space ? {
      welcome: r.space.welcome,
      images: r.space.images.map((x) => ({ alt: x.alt, url: `/api/eurofins/image?f=${encodeURIComponent(x.file)}` })),
      blocks: r.space.blocks,
    } : null,
    products: r.products.map((p) => ({
      variety: p.variety,
      scientificName: p.scientificName,
      description: p.description,
      terroir: p.terroir,
      translations: p.translations,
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
