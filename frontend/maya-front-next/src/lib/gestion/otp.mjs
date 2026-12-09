// V5 §24-25 — code temporaire envoyé par e-mail (jamais présenté comme un SMS).
//
// Format XXX-123-E1 : 3 lettres, 3 chiffres, 1 lettre + 1 chiffre, tirés par node:crypto
// (randomInt), jamais Math.random. Lettres sans I ni O (confusion avec 1 et 0).
// Le code n'est jamais stocké ni journalisé en clair : seule son empreinte HMAC est conservée,
// liée à l'identifiant de la demande (une même valeur n'a pas la même empreinte d'une demande à l'autre).
import { createHmac, randomInt, timingSafeEqual, createHash } from "node:crypto";
import { codeSecret } from "./clientCodes.mjs";

export const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_MS = 60 * 1000; // 60 secondes avant un nouvel envoi
export const OTP_MAX_SENDS_PER_HOUR = 5; // par coffret et par adresse

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const DIGITS = "0123456789";
const pick = (set) => set[randomInt(set.length)];

/** Nouveau code XXX-123-E1. */
export function generateOtp() {
  return `${pick(LETTERS)}${pick(LETTERS)}${pick(LETTERS)}-${pick(DIGITS)}${pick(DIGITS)}${pick(DIGITS)}-${pick(LETTERS)}${pick(DIGITS)}`;
}

/** Saisie du client : majuscules, sans espace ni tiret ; 8 caractères attendus. */
export function normalizeOtp(input) {
  return typeof input === "string" ? input.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16) : "";
}

export const OTP_PATTERN = /^[A-HJ-NP-Z]{3}[0-9]{3}[A-HJ-NP-Z][0-9]$/;

/** V5.1 — code SMS : 6 chiffres tirés par node:crypto. */
export function generateSmsOtp() {
  return String(randomInt(0, 1000000)).padStart(6, "0");
}
export const SMS_OTP_PATTERN = /^[0-9]{6}$/;

/** Empreinte stable d'un numéro E.164 (jamais stocké en clair dans les compteurs). */
export function phoneKey(e164) {
  return createHash("sha256").update(`client-phone|${codeSecret()}|${String(e164 || "")}`).digest("hex").slice(0, 40);
}

const key = () => `client-otp|${codeSecret()}`;

/** Empreinte d'un code pour une demande donnée. */
export function hashOtp(requestId, otp) {
  return createHmac("sha256", key()).update(`${requestId}|${normalizeOtp(otp)}`).digest("hex");
}

export function sameOtp(requestId, otp, expectedHash) {
  const a = Buffer.from(hashOtp(requestId, otp), "hex");
  const b = Buffer.from(String(expectedHash || ""), "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Adresse e-mail normalisée (casse, espaces) ; identité du client. */
export function normalizeEmail(input) {
  return typeof input === "string" ? input.trim().toLowerCase().slice(0, 254) : "";
}

/** Empreinte stable d'une adresse (identifiant de session : l'adresse ne figure jamais dans le cookie). */
export function emailKey(email) {
  return createHash("sha256").update(`client-email|${codeSecret()}|${normalizeEmail(email)}`).digest("hex").slice(0, 40);
}

/** Adresse masquée pour l'affichage public : c•••@exemple.fr. */
export function maskEmail(email) {
  const e = normalizeEmail(email);
  const at = e.indexOf("@");
  if (at < 1) return "";
  return `${e[0]}•••${e.slice(at)}`;
}
