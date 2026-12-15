import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyClientCode, verifyProductCode, resumeClientAccess, resumeClientEmail, clientOtpEnabled, clientSpacePreview, previewCodeSpace } from "@/lib/gestion/service.mjs";
import { isAdmin } from "@/lib/gestion/http";
import { CLIENT_COOKIE, makeClientSession, readClientSession } from "@/lib/gestion/clientSession.mjs";
import { makeDocToken } from "@/lib/eurofinsDocs";
import { hit, clientIp } from "@/lib/rateLimit";
import { openCommerceDb } from "@/lib/commerce/db.mjs";
import { readSession } from "@/lib/accounts/accounts.mjs";
import { translateClientPayload, requestLang, collectTexts, warmTranslations, TARGET_LANGS } from "@/lib/gestion/contentTranslate.mjs";

// Espace client /client/informations-gestion (V2 du module /gestion) :
// le CODE GRAVÉ (format officiel 001-049/312), une fois l'accès donné depuis
// /admin/gestion, donne accès UNIQUEMENT aux informations de son miel
// (miel, année, récolte, codes produit, images, analyses). Aucune donnée ni
// action d'administration n'est exposée. Données réelles uniquement.
//
// MAY-01 (06/12/2026) : le code vérifié ouvre une session signée (cookie
// HttpOnly, Path=/) commune à toutes les langues. GET relit l'espace sans
// compter de nouvelle utilisation ; DELETE ferme la session.

const NO_STORE = { "Cache-Control": "no-store" };

function cookieOptions(maxAge) {
  return { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge };
}

const imageUrl = (x) => ({ alt: x.alt, url: `/api/eurofins/image?f=${encodeURIComponent(x.file)}` });
function docOut(d) {
  return {
    label: d.title,
    date: d.issuedDate || d.analysisDate,
    laboratory: d.laboratory,
    reference: d.reportReference || "",
    results: Array.isArray(d.results) ? d.results : [],
    url: `/api/eurofins/pdf?k=${makeDocToken(d.fileName, d.title)}`,
    downloadUrl: d.allowDownload ? `/api/eurofins/pdf?k=${makeDocToken(d.fileName, "dl")}&dl=1` : null,
  };
}

/**
 * 11/12/2026 : textes saisis en français (fiche, rucher, récolte, espace) traduits dans la
 * langue du client, sauf le nom scientifique, les codes, les dates et les résultats d'analyse.
 */
async function localized(payload, lang, { warmAll = false } = {}) {
  if (warmAll) warmTranslations(collectTexts(payload), TARGET_LANGS);
  return lang === "fr" ? payload : translateClientPayload(payload, lang);
}

function publicPayload(r) {
  return {
    ok: true,
    preview: Boolean(r.preview),
    previewCode: r.previewCode || null,
    // Fiches de miel envoyées vers l'espace client et associées au code (08/12) :
    // point GPS publiable uniquement (filtré côté serveur), analyses par fiche.
    fiches: (r.fiches || []).map((f) => ({ ...f, images: f.images.map(imageUrl), documents: f.documents.map(docOut) })),
    // Section VII : première connexion et date de fin d'accès (6 mois).
    access: r.access ? { firstAccessAt: r.access.firstAccessAt, expiresAt: r.access.expiresAt, validityMonths: r.access.validityMonths } : null,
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
      images: p.images.map(imageUrl),
      year: p.year,
      harvestNumber: p.harvestNumber,
      harvestDate: p.harvestDate,
      harvest: p.harvest,
      apiary: p.apiary || null,
      production: p.production || null,
      productType: p.productType,
      references: p.references,
      referenceCount: p.referenceCount,
    })),
    documents: r.documents.map(docOut),
    // V5.1 : sommaire « VOS MIELS » d'un client identifié par son adresse vérifiée.
    honeys: Array.isArray(r.honeys) ? r.honeys : null,
  };
}

/** Reprise de l'espace par la session (changement de langue, retour sur la page). */
export async function GET(request) {
  const limit = hit(`client-session:${clientIp(request)}`, { limit: 120, windowMs: 10 * 60 * 1000 });
  if (!limit.allowed) return NextResponse.json({ ok: false, reason: "too_many" }, { status: 429, headers: NO_STORE });
  // Aperçu administrateur (08/12) : toutes les fiches envoyées, sans code.
  // Refusé à tout visiteur non authentifié comme administrateur.
  const params = new URL(request.url).searchParams;
  const lang = requestLang(request, params.get("lang"));
  if (params.get("apercu") === "1") {
    if (!(await isAdmin())) return NextResponse.json({ ok: false, reason: "no_session" }, { status: 403, headers: NO_STORE });
    // L'aperçu administrateur prépare aussi les traductions des cinq langues.
    return NextResponse.json(await localized(publicPayload(clientSpacePreview("real")), lang, { warmAll: true }), { headers: NO_STORE });
  }
  const jar = await cookies();
  // V9.2 (demande de Dimitri, 16/12) : collaborateurs, partenaires et leurs clients consultent les fiches
  // produits et leurs analyses telles que les voit un client (vue publiée, lecture seule, point GPS publiable
  // seulement). La session de compte est relue en base à chaque requête ; aucun code produit n'est consommé.
  if (params.get("espace") === "1") {
    let compte = null;
    try { compte = readSession(openCommerceDb(), jar.get("maya-compte")?.value); } catch (e) { console.error("[client-infos] compte :", e?.message || e); }
    if (!compte) return NextResponse.json({ ok: false, reason: "no_session" }, { status: 401, headers: NO_STORE });
    return NextResponse.json({ ...(await localized(publicPayload(clientSpacePreview("real")), lang)), preview: false, accountView: true }, { headers: NO_STORE });
  }
  const session = readClientSession(jar.get(CLIENT_COOKIE)?.value);
  if (!session) return NextResponse.json({ ok: false, reason: "no_session" }, { headers: NO_STORE });
  // V5.1 : session « email » = tous les coffrets actifs de l'adresse vérifiée (état relu à chaque requête :
  // un accès bloqué ou expiré referme aussitôt l'espace).
  const r = session.kind === "email" ? await resumeClientEmail("real", session.id, { count: true }) : resumeClientAccess("real", session.kind, session.id);
  if (!r.ok) {
    const res = NextResponse.json({ ok: false, reason: r.reason === "expired" ? "expired" : "no_session" }, { headers: NO_STORE });
    res.cookies.set(CLIENT_COOKIE, "", cookieOptions(0));
    return res;
  }
  return NextResponse.json(await localized(publicPayload(r), lang), { headers: NO_STORE });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true }, { headers: NO_STORE });
  res.cookies.set(CLIENT_COOKIE, "", cookieOptions(0));
  return res;
}

export async function POST(request) {
  const limit = hit(`client-infos:${clientIp(request)}`, { limit: 10, windowMs: 10 * 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json({ ok: false, reason: "too_many" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
  }
  // MAY-10 : le format gravé est prévisible ; en plus de la limite par adresse IP,
  // un plafond global freine une énumération répartie sur de nombreuses adresses.
  const global = hit("client-infos:global", { limit: 300, windowMs: 60 * 60 * 1000 });
  if (!global.allowed) {
    console.warn("[client-infos] plafond global de tentatives atteint");
    return NextResponse.json({ ok: false, reason: "too_many" }, { status: 429, headers: { "Retry-After": String(global.retryAfterSec) } });
  }
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, reason: "invalid" }, { status: 400 }); }
  const code = typeof body?.code === "string" ? body.code.trim().slice(0, 64) : "";
  const lang = requestLang(request, typeof body?.lang === "string" ? body.lang : "");
  if (!code) return NextResponse.json({ ok: false, reason: "not_found" }, { status: 422 });
  // Aperçu administrateur d'un code donné : aucune utilisation comptée, aucune session client ouverte.
  if (body?.apercu === true) {
    if (!(await isAdmin())) return NextResponse.json({ ok: false, reason: "not_found" }, { status: 403, headers: NO_STORE });
    const pv = previewCodeSpace("real", code, typeof body?.choice === "string" ? body.choice.slice(0, 64) : null);
    if (pv.ok && pv.ambiguous) return NextResponse.json({ ok: true, ambiguous: true, choices: pv.choices }, { headers: NO_STORE });
    if (!pv.ok) return NextResponse.json({ ok: false, reason: "not_found" }, { headers: NO_STORE });
    return NextResponse.json({ ...(await localized(publicPayload(pv), lang, { warmAll: true })), clientAccess: pv.clientAccess }, { headers: NO_STORE });
  }
  // V5.1 §12 : avec la double vérification active, le code gravé seul n'ouvre jamais de session ;
  // le client est dirigé vers le parcours e-mail + SMS (/api/client/acces).
  if (clientOtpEnabled("real") && !/^MLC[-\s]?/i.test(code)) return NextResponse.json({ ok: false, reason: "verification_required" }, { headers: NO_STORE });
  // Compatibilité : les anciens codes d'accès MLC-XXXX-XXXX-XXXX restent lus.
  const choice = typeof body?.choice === "string" ? body.choice.slice(0, 64) : null;
  const r = /^MLC[-\s]?[A-Z0-9]{4}[-\s]?[A-Z0-9]{4}/i.test(code) ? await verifyClientCode("real", code) : await verifyProductCode("real", code, choice);
  if (r.ok && r.ambiguous) {
    return NextResponse.json({ ok: true, ambiguous: true, choices: r.choices }, { headers: NO_STORE });
  }
  if (!r.ok) return NextResponse.json({ ok: false, reason: r.reason === "already_used" || r.reason === "expired" ? r.reason : "not_found" }, { status: 200 });
  const res = NextResponse.json(await localized(publicPayload(r), lang), { headers: NO_STORE });
  if (r.access?.id) {
    const s = makeClientSession({ kind: r.access.kind, id: r.access.id }, r.access.expiresAt);
    res.cookies.set(CLIENT_COOKIE, s.value, cookieOptions(s.maxAge));
  }
  return res;
}
