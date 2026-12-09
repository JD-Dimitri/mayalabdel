import { NextResponse } from "next/server";
import { isAdmin, sameOrigin } from "@/lib/gestion/http";
import { verifyPassword } from "@/lib/admin-auth";
import { snapshot, runAction, SurveillanceError } from "@/lib/surveillance/service.mjs";

// Module Surveillance : vue d'ensemble (GET) et actions (POST), admin seulement.
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  return NextResponse.json(snapshot(), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origine refusée" }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.action !== "string") return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  try {
    if(body.action === "deleteSelection" && !verifyPassword(String(body.password || ""))) return NextResponse.json({error:"Mot de passe administrateur incorrect."},{status:403});
    const result = await runAction("maya-admin", body.action, body.payload);
    return NextResponse.json({ ok: true, result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const status = error instanceof SurveillanceError ? error.status : 500;
    return NextResponse.json({ error: error instanceof SurveillanceError ? error.message : "Erreur interne." }, { status });
  }
}
