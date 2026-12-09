import { NextResponse } from "next/server";
import { readVarietyImage } from "@/lib/gestion/service.mjs";

// Image publique d'un miel (espace client) : uniquement les images référencées
// par un miel des données RÉELLES ; jamais l'espace démo.
export async function GET(request) {
  const f = new URL(request.url).searchParams.get("f") || "";
  try {
    const { buffer, type } = readVarietyImage("real", f);
    return new NextResponse(buffer, { headers: { "Content-Type": type, "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return NextResponse.json({ error: "Image introuvable." }, { status: 404 });
  }
}
