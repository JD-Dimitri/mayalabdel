import { createHmac, timingSafeEqual, randomBytes } from "crypto";
import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { join } from "path";

const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes (session glissante via middleware)
const TOKEN_TTL_MS   = 60 * 60 * 1000; // 1 heure pour le lien reset
const CREDS_FILE  = join(process.cwd(), "data", "admin-credentials.json");
const TOKENS_FILE = join(process.cwd(), "data", "reset-tokens.json");

function secret() {
  return process.env.ADMIN_SECRET || "maya-labdel-changez-ce-secret-en-production";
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

// Génère un token de réinitialisation (32 octets hex) et l'enregistre
export function generateResetToken(email) {
  const token = randomBytes(32).toString("hex");
  ensureData();
  writeFileSync(TOKENS_FILE, JSON.stringify({ token, expires: Date.now() + TOKEN_TTL_MS, email }, null, 2), "utf8");
  return token;
}

// Retourne l'email associé au token si valide, sinon null
export function validateResetToken(token) {
  try {
    const data = JSON.parse(readFileSync(TOKENS_FILE, "utf8"));
    if (!data.token || data.token !== token) return null;
    if (Date.now() > data.expires) return null;
    return data.email;
  } catch { return null; }
}

// Consomme le token (le supprime) et retourne l'email, ou null si invalide
export function consumeResetToken(token) {
  const email = validateResetToken(token);
  if (!email) return null;
  ensureData();
  writeFileSync(TOKENS_FILE, JSON.stringify({}), "utf8");
  return email;
}

export function signSession() {
  const timestamp = Date.now().toString();
  const sig = createHmac("sha256", secret()).update(timestamp).digest("hex");
  return `${timestamp}.${sig}`;
}

export function verifySession(value) {
  if (!value) return false;

  const dot = value.lastIndexOf(".");
  if (dot === -1) return false;

  const timestamp = value.slice(0, dot);
  const sig = value.slice(dot + 1);

  // Vérification expiration
  const ts = parseInt(timestamp, 10);
  if (isNaN(ts) || Date.now() - ts > SESSION_TTL_MS) return false;

  // Vérification HMAC (constant-time)
  const expected = createHmac("sha256", secret()).update(timestamp).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"));
  } catch {
    return false;
  }
}
