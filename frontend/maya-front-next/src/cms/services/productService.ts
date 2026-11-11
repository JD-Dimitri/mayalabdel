import { MockProductRepository } from "../mock/productsRepository";
import type { ProductRepository } from "../mock/productsRepository";
import type { Product, ProductInput } from "../types/product";

// Seule ligne à changer pour brancher Symfony plus tard : remplacer
// MockProductRepository par un ApiProductRepository implémentant la même
// interface ProductRepository. Rien d'autre dans le CMS n'a besoin de bouger.
const repository: ProductRepository = new MockProductRepository();

export async function listProducts(): Promise<Product[]> {
  return repository.list();
}

export async function getProduct(id: string): Promise<Product | null> {
  return repository.getById(id);
}

export async function createProduct(input: ProductInput): Promise<Product> {
  if (!input.identification?.commercialName?.trim()) {
    throw new Error("Le nom commercial est requis.");
  }
  return repository.create(input);
}

export async function updateProduct(id: string, input: ProductInput): Promise<Product> {
  const updated = await repository.update(id, input);
  if (!updated) throw new Error("Fiche produit introuvable.");
  return updated;
}

export async function deleteProduct(id: string): Promise<void> {
  const ok = await repository.remove(id);
  if (!ok) throw new Error("Fiche produit introuvable.");
}

export async function deleteAllProducts(): Promise<number> {
  return repository.removeAll();
}
