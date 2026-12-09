import { NextResponse } from "next/server";
import { validateDocumentCode } from "@/cms/services/accessCodeService";
import { makeDocToken } from "@/lib/eurofinsDocs";
import { hit, clientIp } from "@/lib/rateLimit";

function sanitize(value, max) {
  if (typeof value !== "string") return "";
  return value.trim().toUpperCase().slice(0, max);
}

// Étape 2 du parcours public : depuis la fiche descriptive déjà affichée
// (voir /api/eurofins/verify), le bouton "Accéder au document Eurofins"
// demande le code document (alphanumérique) — indépendant du code fiche,
// débloque le PDF Eurofins/certificat/compléments via des liens signés
// (même mécanisme éprouvé que l'ancien système, voir src/lib/eurofinsDocs.js).
export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }

  const limit = hit(`eurofins-doc:${clientIp(request)}`, { limit: 10, windowMs: 10 * 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json({ ok: false, reason: "too_many" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
  }

  const ficheCode = sanitize(body.ficheCode, 40);
  const documentCode = sanitize(body.documentCode, 20);
  if (!ficheCode || !documentCode) {
    return NextResponse.json({ ok: false, reason: "not_found" }, { status: 422 });
  }

  const result = await validateDocumentCode(ficheCode, documentCode);
  if (!result.ok) {
    return NextResponse.json({ ok: false, reason: result.reason }, { status: 200 });
  }

  const { eurofinsPdf, certificate, additionalDocuments } = result.documents;
  const documents = [];
  if (eurofinsPdf) {
    documents.push({ label: "PDF Eurofins", url: `/api/eurofins/pdf?k=${makeDocToken(eurofinsPdf.fileName, "PDF Eurofins")}` });
  }
  if (certificate) {
    documents.push({ label: "Certificat", url: `/api/eurofins/pdf?k=${makeDocToken(certificate.fileName, "Certificat")}` });
  }
  additionalDocuments.forEach((doc, i) => {
    documents.push({ label: `Document complémentaire ${i + 1}`, url: `/api/eurofins/pdf?k=${makeDocToken(doc.fileName, "Document complémentaire")}` });
  });

  return NextResponse.json({ ok: true, documents });
}
