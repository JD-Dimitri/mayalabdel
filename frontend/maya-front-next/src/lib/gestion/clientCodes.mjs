// Codes CLIENTS secrets (accès aux analyses Eurofins) — distincts des
// références commerciales (prévisibles, voir referenceFormat.mjs).
//
//  - générés par le générateur cryptographique de Node (crypto.randomInt,
//    sans biais de modulo) ;
//  - JAMAIS stockés en clair : seule l'empreinte HMAC-SHA256 (clé serveur)
//    est conservée, plus un indice de 4 caractères pour que l'administrateur
//    reconnaisse un code dans la liste. Le code en clair n'est montré
//    qu'UNE fois, au moment de sa génération (affichage + export CSV) ;
//  - jamais dans les URL ni dans les journaux.
//
// Le FORMAT reste une proposition (décision 4) : préfixe, nombre de groupes et
// taille des groupes sont des réglages, pas des constantes.
// Défaut proposé : MLC-XXXX-XXXX-XXXX = 12 caractères parmi 32 = 60 bits.

import { randomInt, createHmac, timingSafeEqual } from "node:crypto";

export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O/1/I
export const DEFAULT_CODE_FORMAT = { prefix: "MLC", groups: 3, groupSize: 4 };

export function codeSecret() {
  const secret =
    process.env.GESTION_CODE_SECRET ||
    process.env.ADMIN_SECRET;

  if (secret) {
    return secret;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("Configuration du secret GESTION manquante");
  }

  return "maya-gestion-codes-changez-ce-secret-en-production";
}

/** Bits d'entropie d'un format (hors préfixe, constant). */
export function entropyBits(format = DEFAULT_CODE_FORMAT) {
  return Math.floor(format.groups * format.groupSize * Math.log2(CODE_ALPHABET.length));
}

export function sanitizeFormat(format) {
  const f = { ...DEFAULT_CODE_FORMAT, ...(format || {}) };
  const prefix = String(f.prefix || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  const groups = Math.min(6, Math.max(2, Math.floor(Number(f.groups)) || 3));
  const groupSize = Math.min(6, Math.max(3, Math.floor(Number(f.groupSize)) || 4));
  return { prefix, groups, groupSize };
}

/** Génère un code en clair, ex. "MLC-7QX2-K9PD-3HNW". */
export function generateClientCode(format = DEFAULT_CODE_FORMAT) {
  const f = sanitizeFormat(format);
  const parts = [];
  for (let g = 0; g < f.groups; g += 1) {
    let s = "";
    for (let i = 0; i < f.groupSize; i += 1) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    parts.push(s);
  }
  return [f.prefix, ...parts].filter(Boolean).join("-");
}

/**
 * Forme canonique pour la comparaison : majuscules, sans espaces ni tirets,
 * caractères ambigus ramenés (O->0 n'existe pas dans l'alphabet : on ne
 * corrige rien, on se contente d'ignorer la mise en forme).
 */
export function normalizeClientCode(input) {
  if (typeof input !== "string") return "";
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 64);
}

export function hashClientCode(input, secret = codeSecret()) {
  return createHmac("sha256", secret).update(normalizeClientCode(input)).digest("hex");
}

export function sameHash(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

/** Indice d'identification pour l'administrateur : 4 derniers caractères. */
export function codeHint(code) {
  const n = normalizeClientCode(code);
  return n ? `…${n.slice(-4)}` : "";
}
