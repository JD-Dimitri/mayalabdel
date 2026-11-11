import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifySession } from "@/lib/admin-auth";
import { getProduct } from "@/cms/services/productService";
import { getProductAdminNote, saveProductAdminNote } from "@/cms/mock/productNotesRepository";

async function checkAuth(): Promise<boolean> {
  const cookieStore = await cookies();
  return verifySession(cookieStore.get("maya-admin")?.value);
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await checkAuth())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const { id } = await context.params;
  if (!(await getProduct(id))) return NextResponse.json({ error: "Fiche produit introuvable." }, { status: 404 });
  const entry = getProductAdminNote(id);
  return NextResponse.json({ note: entry?.note ?? "", updatedAt: entry?.updatedAt ?? null });
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await checkAuth())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const { id } = await context.params;
  if (!(await getProduct(id))) return NextResponse.json({ error: "Fiche produit introuvable." }, { status: 404 });
  const body = await request.json().catch(() => null) as { note?: unknown } | null;
  if (!body || typeof body.note !== "string") return NextResponse.json({ error: "Note invalide." }, { status: 422 });
  if (body.note.length > 4000) return NextResponse.json({ error: "La note est limitée à 4 000 caractères." }, { status: 422 });
  return NextResponse.json({ ok: true, ...saveProductAdminNote(id, body.note) });
}
