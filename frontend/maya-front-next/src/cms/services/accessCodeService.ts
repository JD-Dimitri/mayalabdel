import { MockAccessCodeRepository } from "../mock/accessCodesRepository";
import type { AccessCodeRepository } from "../mock/accessCodesRepository";
import { MockProductRepository } from "../mock/productsRepository";
import type { ProductRepository } from "../mock/productsRepository";
import type { AccessGrant } from "../types/accessCode";
import type { Product } from "../types/product";

const repository: AccessCodeRepository = new MockAccessCodeRepository();
const products: ProductRepository = new MockProductRepository();

export async function listAccessGrants(productId: string): Promise<AccessGrant[]> {
  return repository.listByProduct(productId);
}

export async function listAllAccessGrants(): Promise<AccessGrant[]> {
  return repository.listAll();
}

export async function getAccessGrant(productId: string, grantId: string): Promise<AccessGrant | null> {
  const grant = await repository.findById(grantId);
  return grant?.productId === productId ? grant : null;
}

export async function resetAllAccessGrants(): Promise<number> {
  return repository.resetAll();
}

export async function deleteAllAccessGrants(): Promise<number> {
  return repository.removeAll();
}

export async function deleteAccessGrant(productId: string, grantId: string): Promise<boolean> {
  return repository.remove(productId, grantId);
}

export async function generateAccessGrants(productId: string, count: number): Promise<AccessGrant[]> {
  if (!Number.isInteger(count) || count < 1 || count > 500) {
    throw new Error("Le nombre de codes à générer doit être un entier entre 1 et 500.");
  }
  const product = await products.getById(productId);
  if (!product) throw new Error("Fiche produit introuvable.");
  return repository.generate(product, count);
}

export type FicheAccessResult =
  | { ok: true; product: Product }
  | { ok: false; reason: "not_found" | "already_used" };

// Étape 1 du parcours public : le code fiche (ex. "22-037/500"), saisi seul,
// donne accès à la fiche descriptive (voir /acces-analyses-eurofins).
export async function validateFicheCode(ficheCode: string): Promise<FicheAccessResult> {
  const grant = await repository.findByFicheCode(ficheCode.trim());
  if (!grant) return { ok: false, reason: "not_found" };
  if (grant.ficheCodeStatus === "used") return { ok: false, reason: "already_used" };

  const product = await products.getById(grant.productId);
  if (!product) return { ok: false, reason: "not_found" };

  await repository.markFicheUsed(grant.id);
  return { ok: true, product };
}

export type DocumentAccessResult =
  | { ok: true; documents: Product["documents"] }
  | { ok: false; reason: "not_found" | "already_used" | "no_document" };

// Étape 2 : depuis la fiche déjà affichée, le bouton "Accéder au document
// Eurofins" demande le code document (alphanumérique) — indépendant du
// statut du code fiche, peut être saisi bien plus tard.
export async function validateDocumentCode(
  ficheCode: string,
  documentCode: string
): Promise<DocumentAccessResult> {
  const grant = await repository.findByFicheCode(ficheCode.trim());
  if (!grant || grant.documentCode !== documentCode.trim()) {
    return { ok: false, reason: "not_found" };
  }
  if (grant.documentCodeStatus === "used") return { ok: false, reason: "already_used" };

  const product = await products.getById(grant.productId);
  if (!product) return { ok: false, reason: "not_found" };

  const { eurofinsPdf, certificate, additionalDocuments } = product.documents;
  if (!eurofinsPdf && !certificate && additionalDocuments.length === 0) {
    return { ok: false, reason: "no_document" };
  }

  await repository.markDocumentUsed(grant.id);
  return { ok: true, documents: product.documents };
}
