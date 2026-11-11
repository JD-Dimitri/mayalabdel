import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifySession } from "@/lib/admin-auth";
import { saveUploadedPdf } from "@/lib/eurofinsDocs";
import { saveProductImage } from "@/cms/mock/fileStorage";
import { getProduct, updateProduct } from "@/cms/services/productService";
import type { ProductDocumentFile, ProductGalleryImage } from "@/cms/types/product";

async function checkAuth(): Promise<boolean> {
  const cookieStore = await cookies();
  return verifySession(cookieStore.get("maya-admin")?.value);
}

const DOCUMENT_SLOTS = ["eurofinsPdf", "certificate", "additionalDocuments"] as const;
const IMAGE_SLOTS = ["mainImage", "gallery", "photographs"] as const;
type DocumentSlot = (typeof DOCUMENT_SLOTS)[number];
type ImageSlot = (typeof IMAGE_SLOTS)[number];

// Un seul point d'upload pour la section 5 (Documents, privé — PDF Eurofins/
// certificat/compléments, stockage réutilisé de private/eurofins-docs/ via
// eurofinsDocs.js) et la section 6 (Galerie, public — public/uploads/products/).
// `kind` distingue les deux ; `slot` la sous-catégorie dans chaque section.
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  const { id } = await context.params;
  const product = await getProduct(id);
  if (!product) return NextResponse.json({ error: "Fiche produit introuvable" }, { status: 404 });

  const form = await request.formData();
  const kind = form.get("kind");
  const slot = form.get("slot");
  const file = form.get("file");

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Fichier requis" }, { status: 422 });
  }
  const buffer = Buffer.from(await file.arrayBuffer());

  if (kind === "document") {
    if (!DOCUMENT_SLOTS.includes(slot as DocumentSlot)) {
      return NextResponse.json({ error: "Emplacement document invalide" }, { status: 422 });
    }
    const fileName = saveUploadedPdf(buffer, file.name);
    const doc: ProductDocumentFile = { fileName, url: "", uploadedAt: new Date().toISOString() };

    if (slot === "additionalDocuments") {
      const next = [...product.documents.additionalDocuments, doc];
      const updated = await updateProduct(id, { identification: product.identification, documents: { additionalDocuments: next } });
      return NextResponse.json({ product: updated });
    }
    const updated = await updateProduct(id, { identification: product.identification, documents: { [slot as DocumentSlot]: doc } });
    return NextResponse.json({ product: updated });
  }

  if (kind === "image") {
    if (!IMAGE_SLOTS.includes(slot as ImageSlot)) {
      return NextResponse.json({ error: "Emplacement image invalide" }, { status: 422 });
    }
    const { fileName, url } = saveProductImage(buffer, file.name);
    const image: ProductGalleryImage = { fileName, url };

    if (slot === "mainImage") {
      const updated = await updateProduct(id, { identification: product.identification, gallery: { mainImage: image } });
      return NextResponse.json({ product: updated });
    }
    const list = slot === "gallery" ? product.gallery.gallery : product.gallery.photographs;
    const next = [...list, image];
    const updated = await updateProduct(id, {
      identification: product.identification,
      gallery: { [slot as "gallery" | "photographs"]: next },
    });
    return NextResponse.json({ product: updated });
  }

  return NextResponse.json({ error: "kind doit être 'document' ou 'image'" }, { status: 422 });
}
