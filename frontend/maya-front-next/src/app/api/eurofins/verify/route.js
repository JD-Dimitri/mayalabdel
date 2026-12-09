import { NextResponse } from "next/server";
import { validateFicheCode } from "@/cms/services/accessCodeService";
import { verifyClientCode, verifyProductCode, clientOtpEnabled } from "@/lib/gestion/service.mjs";
import { makeDocToken } from "@/lib/eurofinsDocs";
import { CLIENT_COOKIE, makeClientSession } from "@/lib/gestion/clientSession.mjs";
import { hit, clientIp } from "@/lib/rateLimit";

function sanitizeCode(value) {
  if (typeof value !== "string") return "";
  return value.trim().toUpperCase().slice(0, 40);
}

// Étape 1 du parcours public /acces-analyses-eurofins : le code fiche
// (ancien format numéroté du CMS, voir src/cms/services/accessCodeService.js)
// donne accès à la fiche descriptive du produit — pas encore au document
// Eurofins lui-même, débloqué séparément par /api/eurofins/verify-document.
export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }

  const limit = hit(`eurofins-verify:${clientIp(request)}`, { limit: 10, windowMs: 10 * 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json({ ok: false, reason: "too_many" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
  }

  const code = sanitizeCode(body.code);
  if (!code) {
    return NextResponse.json({ ok: false, reason: "not_found" }, { status: 422 });
  }

  // Parcours cible : CODE CLIENT unique (module /gestion), vérifié en premier.
  // S'il ne correspond à aucun code client, le parcours historique
  // (code fiche puis code document) reste appliqué tel quel.
  // Puis le CODE PRODUIT (ex. TR001-089/345) dont l'accès a été donné.
  // Un code est utilisable 6 mois après sa première utilisation, puis « expired ».
  const choice = typeof body.choice === "string" ? body.choice.slice(0, 64) : null;
  // V5.1 : double vérification active → le code produit seul n'ouvre plus rien ; tout code non reconnu
  // comme code fiche historique est dirigé vers le parcours e-mail + SMS de l'espace client (réponse
  // identique que le code existe ou non ; le code n'est jamais placé dans l'adresse).
  const otp = clientOtpEnabled("real");
  let client = await verifyClientCode("real", code);
  if (!otp && !client.ok && client.reason !== "already_used" && client.reason !== "expired") client = await verifyProductCode("real", code, choice);
  if (client.reason === "already_used" || client.reason === "expired") return NextResponse.json({ ok: false, reason: client.reason }, { status: 200 });
  if (client.ok && client.ambiguous) return NextResponse.json({ ok: true, kind: "choice", choices: client.choices });
  if (client.ok) {
    // 08/12 — Accès Eurofins = espace client complet : le code vérifié ouvre
    // LA MÊME session signée que /client/informations-gestion (cookie HttpOnly,
    // commun à toutes les langues) ; la page redirige vers l'espace client.
    const res = NextResponse.json({
      ok: true,
      kind: "client",
      redirect: "/client/informations-gestion",
      products: client.products.map((p) => ({ ...p, images: p.images.map((x) => ({ alt: x.alt, url: `/api/eurofins/image?f=${encodeURIComponent(x.file)}` })) })),
      documents: client.documents.map((d) => ({
        label: d.title,
        date: d.analysisDate,
        laboratory: d.laboratory,
        url: `/api/eurofins/pdf?k=${makeDocToken(d.fileName, d.title)}`,
        downloadUrl: d.allowDownload ? `/api/eurofins/pdf?k=${makeDocToken(d.fileName, "dl")}&dl=1` : null,
      })),
    }, { headers: { "Cache-Control": "no-store" } });
    if (client.access?.id) {
      const sess = makeClientSession({ kind: client.access.kind, id: client.access.id }, client.access.expiresAt);
      res.cookies.set(CLIENT_COOKIE, sess.value, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: sess.maxAge });
    }
    return res;
  }

  const result = await validateFicheCode(code);
  if (!result.ok && otp) return NextResponse.json({ ok: true, kind: "verify", redirect: "/client/informations-gestion" }, { headers: { "Cache-Control": "no-store" } });
  if (!result.ok) {
    return NextResponse.json({ ok: false, reason: result.reason }, { status: 200 });
  }

  const { product } = result;
  return NextResponse.json({
    ok: true,
    fiche: {
      commercialName: product.identification.commercialName,
      // Nom scientifique (nomenclature latine) : toujours affiché tel quel,
      // jamais traduit (contrairement au reste de la fiche, qui suit la
      // langue courante du visiteur) — signalé explicitement par le client.
      scientificName: product.details.scientificName,
      summary: product.presentation.summary,
      detailedPresentation: product.presentation.detailedPresentation,
      notes: product.presentation.notes,
      advice: product.presentation.advice,
      origin: product.provenance.origin,
      harvestLocation: product.provenance.harvestLocation,
      zone: product.provenance.zone,
      altitude: product.provenance.altitude,
      commune: product.provenance.commune,
      country: product.provenance.country,
      unescoClassification: product.provenance.unescoClassification,
      endemicSpecies: product.provenance.endemicSpecies,
      provenanceDescription: product.provenance.provenanceDescription,
      mainImage: product.gallery.mainImage,
    },
  });
}
