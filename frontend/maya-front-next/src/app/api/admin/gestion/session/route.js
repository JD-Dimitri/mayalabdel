import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/gestion/http";

// Indique seulement si la personne est l'administrateur connecté : sert à
// afficher le bouton « Modifier l'espace » sur l'espace client public.
export async function GET() {
  return NextResponse.json({ admin: await isAdmin() }, { headers: { "Cache-Control": "no-store" } });
}
