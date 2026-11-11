import { readJsonArray, writeJsonArray } from "./jsonStore";

const NOTES_FILE = "product-admin-notes.json";

interface ProductAdminNote {
  productId: string;
  note: string;
  updatedAt: string;
}

export function getProductAdminNote(productId: string): ProductAdminNote | null {
  return readJsonArray<ProductAdminNote>(NOTES_FILE).find((entry) => entry.productId === productId) ?? null;
}

export function saveProductAdminNote(productId: string, note: string): ProductAdminNote {
  const entries = readJsonArray<ProductAdminNote>(NOTES_FILE);
  const nextEntry = { productId, note: note.slice(0, 4000), updatedAt: new Date().toISOString() };
  const index = entries.findIndex((entry) => entry.productId === productId);
  if (index === -1) entries.push(nextEntry);
  else entries[index] = nextEntry;
  writeJsonArray(NOTES_FILE, entries);
  return nextEntry;
}

export function deleteProductAdminNote(productId: string): boolean {
  const entries = readJsonArray<ProductAdminNote>(NOTES_FILE);
  const remaining = entries.filter((entry) => entry.productId !== productId);
  if (remaining.length === entries.length) return false;
  writeJsonArray(NOTES_FILE, remaining);
  return true;
}

export function deleteAllProductAdminNotes(): number {
  const entries = readJsonArray<ProductAdminNote>(NOTES_FILE);
  writeJsonArray<ProductAdminNote>(NOTES_FILE, []);
  return entries.length;
}
