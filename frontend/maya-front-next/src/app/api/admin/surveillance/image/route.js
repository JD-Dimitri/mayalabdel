import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/gestion/http";
import { readImage } from "@/lib/surveillance/service.mjs";

// Image d'une caméra : réservée à l'administrateur, jamais mise en cache public.
export async function GET(request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const url = new URL(request.url);
  try {
    const { buffer, type } = readImage(String(url.searchParams.get("cam") || ""), String(url.searchParams.get("f") || ""));
    return new NextResponse(buffer, { headers: { "Content-Type": type, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return NextResponse.json({ error: "Image introuvable." }, { status: 404 });
  }
}
