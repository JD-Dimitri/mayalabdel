import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifySession } from "@/lib/admin-auth";
import { getProduct, updateProduct, deleteProduct } from "@/cms/services/productService";
import type { ProductInput } from "@/cms/types/product";
import { deleteProductAdminNote } from "@/cms/mock/productNotesRepository";

async function checkAuth(): Promise<boolean> {
  const cookieStore = await cookies();
  return verifySession(cookieStore.get("maya-admin")?.value);
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  const { id } = await context.params;
  const product = await getProduct(id);
  if (!product) return NextResponse.json({ error: "Fiche produit introuvable" }, { status: 404 });
  return NextResponse.json({ product });
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  const { id } = await context.params;

  let input: ProductInput;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }

  try {
    const product = await updateProduct(id, input);
    return NextResponse.json({ product });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur inconnue";
    return NextResponse.json({ error: message }, { status: 404 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  const { id } = await context.params;
  try {
    await deleteProduct(id);
    deleteProductAdminNote(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur inconnue";
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
