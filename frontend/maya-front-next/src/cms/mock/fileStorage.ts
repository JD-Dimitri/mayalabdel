import { randomUUID } from "crypto";
import { writeFileSync, mkdirSync } from "fs";
import { join, extname } from "path";

// Stockage des images de galerie — publiques (contrairement aux documents
// Eurofins/certificats, confidentiels, voir src/lib/eurofinsDocs.js et
// private/eurofins-docs/), donc simplement servies depuis public/.
const UPLOADS_DIR = join(process.cwd(), "public", "uploads", "products");

export function saveProductImage(buffer: Buffer, originalName: string): { fileName: string; url: string } {
  mkdirSync(UPLOADS_DIR, { recursive: true });
  const ext = extname(originalName || "").toLowerCase() || ".jpg";
  const fileName = `${randomUUID()}${ext}`;
  writeFileSync(join(UPLOADS_DIR, fileName), buffer);
  return { fileName, url: `/uploads/products/${fileName}` };
}
