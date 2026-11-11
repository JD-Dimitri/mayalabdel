import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifySession } from "@/lib/admin-auth";
import { deleteAccessGrant, listAccessGrants, generateAccessGrants } from "@/cms/services/accessCodeService";

async function checkAuth(): Promise<boolean> {
  const cookieStore = await cookies();
  return verifySession(cookieStore.get("maya-admin")?.value);
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  const { id } = await context.params;
  return NextResponse.json({ grants: await listAccessGrants(id) });
}

// Génère `count` "grants" (code fiche + code document, voir accessCodeService)
// pour la fiche produit `id` — bouton "Lier avec un code d'accès" du CMS.
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  const { id } = await context.params;

  let body: { count?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }

  try {
    const grants = await generateAccessGrants(id, Number(body.count));
    return NextResponse.json({ grants });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur inconnue";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const { id: productId } = await context.params;
  const grantId = new URL(request.url).searchParams.get("grantId")?.trim();
  if (!grantId) {
    return NextResponse.json({ error: "Identifiant du code requis" }, { status: 422 });
  }

  const deleted = await deleteAccessGrant(productId, grantId);
  if (!deleted) {
    return NextResponse.json({ error: "Paire de codes introuvable" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
