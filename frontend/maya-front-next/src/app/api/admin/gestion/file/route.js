import { NextResponse } from "next/server";
import { isAdmin, datasetOf } from "@/lib/gestion/http";
import { readDocumentFile, GestionError } from "@/lib/gestion/service.mjs";

// Consultation d'un PDF par l'administrateur (version courante ou ancienne).
export async function GET(request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const url = new URL(request.url);
  try {
    const { buffer } = readDocumentFile(datasetOf(url.searchParams.get("dataset")), url.searchParams.get("id") || "", url.searchParams.get("version"));
    return new NextResponse(buffer, { headers: { "Content-Type": "application/pdf", "Content-Disposition": "inline; filename=\"analyse.pdf\"", "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof GestionError ? error.message : "Erreur" }, { status: error.status || 500 });
  }
}
