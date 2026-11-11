import { randomUUID, randomBytes } from "crypto";
import { readJsonArray, writeJsonArray } from "./jsonStore";
import type { AccessGrant } from "../types/accessCode";
import type { Product } from "../types/product";

const GRANTS_FILE = "product-access-codes.json";
const DOCUMENT_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O/1/I, ambiguïté visuelle

// Préfixe à 2 chiffres dérivé du "Numéro du produit" — 2 derniers chiffres
// s'il en contient, sinon dérivé de l'id produit pour rester déterministe.
function prefixFromProduct(product: Product): string {
  const digits = (product.identification.productNumber.match(/\d/g) ?? []).join("");
  if (digits.length >= 2) return digits.slice(-2);
  if (digits.length === 1) return `0${digits}`;
  const fallback = Array.from(product.id).reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 100;
  return String(fallback).padStart(2, "0");
}

function nextSerial(existingGrants: AccessGrant[], productId: string): number {
  const serials = existingGrants.filter((g) => g.productId === productId).map((g) => g.serial);
  return (serials.length ? Math.max(...serials) : 0) + 1;
}

function formatFicheCode(prefix: string, serial: number, total: number): string {
  return `${prefix}-${String(serial).padStart(3, "0")}/${total}`;
}

function generateDocumentCode(length = 8): string {
  const bytes = randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += DOCUMENT_CODE_ALPHABET[bytes[i] % DOCUMENT_CODE_ALPHABET.length];
  }
  return code;
}

export interface AccessCodeRepository {
  listByProduct(productId: string): Promise<AccessGrant[]>;
  listAll(): Promise<AccessGrant[]>;
  generate(product: Product, count: number): Promise<AccessGrant[]>;
  findById(id: string): Promise<AccessGrant | null>;
  findByFicheCode(ficheCode: string): Promise<AccessGrant | null>;
  markFicheUsed(id: string): Promise<void>;
  markDocumentUsed(id: string): Promise<void>;
  remove(productId: string, id: string): Promise<boolean>;
  resetAll(): Promise<number>;
  removeAll(): Promise<number>;
}

export class MockAccessCodeRepository implements AccessCodeRepository {
  async listByProduct(productId: string): Promise<AccessGrant[]> {
    const grants = readJsonArray<AccessGrant>(GRANTS_FILE);
    return grants.filter((g) => g.productId === productId);
  }

  async listAll(): Promise<AccessGrant[]> {
    return readJsonArray<AccessGrant>(GRANTS_FILE);
  }

  async generate(product: Product, count: number): Promise<AccessGrant[]> {
    const grants = readJsonArray<AccessGrant>(GRANTS_FILE);
    const prefix = prefixFromProduct(product);
    const total = product.details.editionSize ?? count;
    const created: AccessGrant[] = [];
    const now = new Date().toISOString();

    for (let i = 0; i < count; i += 1) {
      const serial = nextSerial([...grants, ...created], product.id);
      created.push({
        id: randomUUID(),
        productId: product.id,
        ficheCode: formatFicheCode(prefix, serial, total),
        documentCode: generateDocumentCode(),
        ficheCodeStatus: "unused",
        documentCodeStatus: "unused",
        createdAt: now,
        ficheUsedAt: null,
        documentUsedAt: null,
        serial,
      });
    }

    writeJsonArray(GRANTS_FILE, [...grants, ...created]);
    return created;
  }

  async findByFicheCode(ficheCode: string): Promise<AccessGrant | null> {
    const grants = readJsonArray<AccessGrant>(GRANTS_FILE);
    return grants.find((g) => g.ficheCode === ficheCode) ?? null;
  }

  async findById(id: string): Promise<AccessGrant | null> {
    return readJsonArray<AccessGrant>(GRANTS_FILE).find((grant) => grant.id === id) ?? null;
  }

  async markFicheUsed(id: string): Promise<void> {
    const grants = readJsonArray<AccessGrant>(GRANTS_FILE);
    const index = grants.findIndex((g) => g.id === id);
    if (index === -1) return;
    grants[index].ficheCodeStatus = "used";
    grants[index].ficheUsedAt = new Date().toISOString();
    writeJsonArray(GRANTS_FILE, grants);
  }

  async markDocumentUsed(id: string): Promise<void> {
    const grants = readJsonArray<AccessGrant>(GRANTS_FILE);
    const index = grants.findIndex((g) => g.id === id);
    if (index === -1) return;
    grants[index].documentCodeStatus = "used";
    grants[index].documentUsedAt = new Date().toISOString();
    writeJsonArray(GRANTS_FILE, grants);
  }

  async remove(productId: string, id: string): Promise<boolean> {
    const grants = readJsonArray<AccessGrant>(GRANTS_FILE);
    const next = grants.filter((grant) => grant.id !== id || grant.productId !== productId);
    if (next.length === grants.length) return false;
    writeJsonArray(GRANTS_FILE, next);
    return true;
  }

  async resetAll(): Promise<number> {
    const grants = readJsonArray<AccessGrant>(GRANTS_FILE);
    for (const grant of grants) {
      grant.ficheCodeStatus = "unused";
      grant.documentCodeStatus = "unused";
      grant.ficheUsedAt = null;
      grant.documentUsedAt = null;
    }
    writeJsonArray(GRANTS_FILE, grants);
    return grants.length;
  }

  async removeAll(): Promise<number> {
    const grants = readJsonArray<AccessGrant>(GRANTS_FILE);
    writeJsonArray<AccessGrant>(GRANTS_FILE, []);
    return grants.length;
  }
}
