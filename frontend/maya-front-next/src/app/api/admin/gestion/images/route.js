import { NextResponse } from "next/server";
import { isAdmin, sameOrigin, datasetOf } from "@/lib/gestion/http";
import { addVarietyImage, readVarietyImage, GestionError } from "@/lib/gestion/service.mjs";

// Images des miels (V2) : envoi et aperçu côté administration.
export async function POST(request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origine refusée" }, { status: 403 });
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Image requise." }, { status: 422 });
  try {
    const image = await addVarietyImage(datasetOf(form.get("dataset")), "maya-admin", String(form.get("varietyId") || ""), Buffer.from(await file.arrayBuffer()), String(form.get("alt") || ""));
    return NextResponse.json({ ok: true, image });
  } catch (error) {
    const status = error instanceof GestionError ? error.status : 500;
    return NextResponse.json({ error: error instanceof GestionError ? error.message : "Erreur interne." }, { status });
  }
}

export async function GET(request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const url = new URL(request.url);
  try {
    const { buffer, type } = readVarietyImage(datasetOf(url.searchParams.get("dataset")), url.searchParams.get("f") || "");
    return new NextResponse(buffer, { headers: { "Content-Type": type, "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return NextResponse.json({ error: "Image introuvable." }, { status: 404 });
  }
}
