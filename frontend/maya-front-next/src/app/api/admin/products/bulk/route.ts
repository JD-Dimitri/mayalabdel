import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifySession } from "@/lib/admin-auth";
import {
  deleteAllAccessGrants,
  listAllAccessGrants,
  resetAllAccessGrants,
} from "@/cms/services/accessCodeService";
import { deleteAllProducts, listProducts } from "@/cms/services/productService";
import { deleteAllProductAdminNotes } from "@/cms/mock/productNotesRepository";

async function checkAuth(): Promise<boolean> {
  const cookieStore = await cookies();
  return verifySession(cookieStore.get("maya-admin")?.value);
}

async function counts() {
  const [products, grants] = await Promise.all([listProducts(), listAllAccessGrants()]);
  return { productCount: products.length, codeCount: grants.length };
}

export async function GET() {
  if (!(await checkAuth())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  return NextResponse.json(await counts());
}

export async function POST(request: Request) {
  if (!(await checkAuth())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

  let body: { action?: string; confirmation?: string; productCount?: number; codeCount?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }

  const current = await counts();
  if (body.productCount !== current.productCount || body.codeCount !== current.codeCount) {
    return NextResponse.json(
      { error: "Les décomptes ont changé. Rechargez la confirmation avant de continuer.", ...current },
      { status: 409 }
    );
  }

  if (body.action === "reset_codes") {
    if (body.confirmation !== "TOUT REINITIALISER") {
      return NextResponse.json({ error: "Phrase de confirmation incorrecte." }, { status: 422 });
    }
    const resetCodeCount = await resetAllAccessGrants();
    return NextResponse.json({ ok: true, resetCodeCount });
  }

  if (body.action === "delete_all") {
    if (body.confirmation !== "TOUT SUPPRIMER") {
      return NextResponse.json({ error: "Phrase de confirmation incorrecte." }, { status: 422 });
    }
    // Les documents sous private/eurofins-docs ne sont volontairement jamais supprimés.
    const deletedCodeCount = await deleteAllAccessGrants();
    const deletedProductCount = await deleteAllProducts();
    const deletedNoteCount = deleteAllProductAdminNotes();
    return NextResponse.json({ ok: true, deletedProductCount, deletedCodeCount, deletedNoteCount });
  }

  return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
}
