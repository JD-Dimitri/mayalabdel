import { createHmac, createHash, timingSafeEqual, randomBytes } from "crypto";
import { readFileSync, writeFileSync, mkdirSync, renameSync, unlinkSync } from "fs";
import { join } from "path";
import { adminSecret, createSession, checkSession, sessionFile } from "./admin-session.mjs";

const TOKEN_TTL_MS   = 60 * 60 * 1000; // 1 heure pour le lien reset
// ADMIN_CREDENTIALS_FILE : chemin de remplacement réservé aux tests isolés (identifiants de test).
const CREDS_FILE  = process.env.ADMIN_CREDENTIALS_FILE || join(process.cwd(), "data", "admin-credentials.json");
// ADMIN_RESET_TOKENS_FILE : chemin de remplacement réservé aux tests isolés.
const TOKENS_FILE = process.env.ADMIN_RESET_TOKENS_FILE || join(process.cwd(), "data", "reset-tokens.json");
// Session active (exclusivité) : voir src/lib/admin-session.mjs.
export const SESSION_FILE = sessionFile();

// Secret unique (admin-session.mjs) : obligatoire en production, jamais de valeur publique de secours.
function secret() {
  return adminSecret();
}

function hashPassword(pwd) {
  return createHmac("sha256", secret()).update(String(pwd)).digest("hex");
}

function ensureData() {
  mkdirSync(join(process.cwd(), "data"), { recursive: true });
}

// Vérifie le mot de passe — consulte d'abord admin-credentials.json, puis l'env var
export function verifyPassword(input) {
  try {
    const creds = JSON.parse(readFileSync(CREDS_FILE, "utf8"));
    if (creds.passwordHash) {
      const expected = hashPassword(input);
      try {
        return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(creds.passwordHash, "hex"));
      } catch { return false; }
    }
  } catch { /* fichier absent = utilise env var */ }
  return input === process.env.ADMIN_PASSWORD;
}

// Écrit un nouveau hash dans admin-credentials.json
export function setPassword(newPassword) {
  ensureData();
  writeFileSync(CREDS_FILE, JSON.stringify({ passwordHash: hashPassword(newPassword) }, null, 2), "utf8");
}

/**
 * Adresse du compte Admin pour la réinitialisation (V9.1-01).
 * ADMIN_EMAIL si défini, sinon la boîte d'envoi de la Maison (SMTP_USER) :
 * en production, ADMIN_EMAIL n'existait pas et tout envoi était refusé.
 */
export function adminResetEmail(env = process.env) {
  return String(env.ADMIN_EMAIL || env.SMTP_USER || "").trim().toLowerCase();
}

const tokenHash = (t) => createHash("sha256").update(String(t)).digest("hex");

// Génère un jeton de réinitialisation (32 octets) ; seule son empreinte est enregistrée.
// Un nouveau jeton remplace (invalide) le précédent.
export function generateResetToken(email) {
  const token = randomBytes(32).toString("hex");
  ensureData();
  writeFileSync(TOKENS_FILE, JSON.stringify({ hash: tokenHash(token), expires: Date.now() + TOKEN_TTL_MS, email }, null, 2), { encoding: "utf8", mode: 0o600 });
  return token;
}

// Retourne l'email associé au token si valide, sinon null
export function validateResetToken(token) {
  try {
    if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return null;
    const data = JSON.parse(readFileSync(TOKENS_FILE, "utf8"));
    if (!data.hash || !(Date.now() <= data.expires)) return null;
    const a = Buffer.from(tokenHash(token), "hex");
    const b = Buffer.from(String(data.hash), "hex");
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    return data.email;
  } catch { return null; }
}

// Consomme le token (le supprime) et retourne l'email, ou null si invalide
// Usage unique, y compris entre plusieurs processus Passenger : le fichier est d'abord
// renommé (une seule requête y parvient), puis vérifié et détruit.
export function consumeResetToken(token) {
  if (!validateResetToken(token)) return null;
  const claimed = `${TOKENS_FILE}.${process.pid}.${randomBytes(6).toString("hex")}.used`;
  try { renameSync(TOKENS_FILE, claimed); } catch { return null; }
  try {
    const data = JSON.parse(readFileSync(claimed, "utf8"));
    const a = Buffer.from(tokenHash(token), "hex");
    const b = Buffer.from(String(data.hash || ""), "hex");
    if (!(Date.now() <= data.expires) || a.length !== b.length || !timingSafeEqual(a, b)) return null;
    return data.email;
  } catch { return null; } finally {
    try { unlinkSync(claimed); } catch { /* déjà supprimé */ }
  }
}

// Correctif V4.1 (08/12/2026) : le jeton ne repose plus sur un horodatage
// renouvelé par le proxy (qui ne correspondait plus à la session active et
// renvoyait l'administrateur vers la connexion). Voir src/lib/admin-session.mjs.

/** Ouvre une nouvelle session exclusive (révoque la précédente) et renvoie le jeton signé. */
export function signSession() {
  return createSession();
}

/** Jeton signé, non expiré (30 min d'inactivité) ET session active. */
export function verifySession(value) {
  try {
    return Boolean(checkSession(value));
  } catch {
    return false; // secret absent en production : refus
  }
}
