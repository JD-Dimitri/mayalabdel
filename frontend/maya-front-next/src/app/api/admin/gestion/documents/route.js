import { NextResponse } from "next/server";
import { isAdmin, sameOrigin, datasetOf } from "@/lib/gestion/http";
import { addDocument, replaceDocumentFile, GestionError } from "@/lib/gestion/service.mjs";

// Envoi (ou remplacement versionné) d'un PDF d'analyse — stockage privé.
export async function POST(request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origine refusée" }, { status: 403 });
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Fichier PDF requis." }, { status: 422 });
  const dataset = datasetOf(form.get("dataset"));
  const buffer = Buffer.from(await file.arrayBuffer());
  try {
    const replaceId = form.get("replaceId");
    if (replaceId) return NextResponse.json({ document: await replaceDocumentFile(dataset, "maya-admin", String(replaceId), buffer, file.name) });
    const meta = JSON.parse(String(form.get("meta") || "{}"));
    return NextResponse.json({ document: await addDocument(dataset, "maya-admin", meta, buffer, file.name) });
  } catch (error) {
    const status = error instanceof GestionError ? error.status : 500;
    return NextResponse.json({ error: error instanceof GestionError ? error.message : "Erreur interne." }, { status });
  }
}
