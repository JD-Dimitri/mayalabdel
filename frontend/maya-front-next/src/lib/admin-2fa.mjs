// V9.2-A04/A05/A07/A08/A10/A11 — code temporaire obligatoire pour l'Admin.
//
// Connexion Admin en deux étapes : identifiant + mot de passe, PUIS code XXXX-XXXX-XXXX-XXXX envoyé à
// l'adresse Admin (ADMIN_EMAIL, sinon SMTP_USER). Le mot de passe seul n'ouvre jamais de session.
//
// Règles : code tiré par un générateur cryptographique ; valable 5 minutes ; 5 essais au plus ;
// 60 secondes avant un renvoi ; un nouveau code invalide l'ancien ; usage unique garanti par un verrou
// entre processus (Passenger en lance plusieurs). Seule l'empreinte HMAC du code est conservée : jamais
// le code en clair, ni dans un fichier, ni dans un journal, ni dans une réponse.
//
// L'identifiant de la demande ne quitte le serveur que dans un cookie httpOnly signé (jamais dans
// l'adresse ni dans le corps d'une réponse). Aucun « appareil de confiance » : chaque connexion
// demande un code. Secours (adresse Admin injoignable) : scripts/admin-secours-code.mjs, à lancer
// par SSH sur le serveur ; il n'existe aucun moyen de désactiver le code depuis le site.
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { readFileSync, writeFileSync, renameSync, mkdirSync, rmdirSync, statSync, unlinkSync } from "node:fs";
import { join, dirname } from "node:path";
import { adminSecret } from "./admin-session.mjs";

export const CODE_TTL_MS = 5 * 60e3;
export const CODE_MAX_ATTEMPTS = 5;
export const CODE_RESEND_MS = 60e3;
export const CODE_MAX_SENDS_PER_HOUR = 6;
export const PENDING_COOKIE = "maya-admin-2fa";
const LOG_MAX = 300;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export class AdminCodeError extends Error {
  constructor(code, message, status = 400) { super(message); this.code = code; this.status = status; }
}

/** Code XXXX-XXXX-XXXX-XXXX (A–Z, 0–9), générateur cryptographique. */
export function generateCode() {
  let s = "";
  for (let i = 0; i < 16; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return s.match(/.{4}/g).join("-");
}
/** Accepte minuscules, espaces, tirets ou aucun séparateur. */
export const normalizeCode = (v) => (typeof v === "string" ? v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 32) : "");

export function stateFile() {
  return process.env.ADMIN_2FA_FILE || join(process.cwd(), "data", "admin-2fa.json");
}

const codeHash = (id, code) => createHmac("sha256", `maya-admin-2fa|${adminSecret()}`).update(`${id}|${normalizeCode(code)}`).digest("hex");
const same = (a, b) => typeof a === "string" && typeof b === "string" && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

function read() {
  try {
    const d = JSON.parse(readFileSync(stateFile(), "utf8"));
    return { challenge: d.challenge || null, log: Array.isArray(d.log) ? d.log : [] };
  } catch { return { challenge: null, log: [] }; }
}

function write(d) {
  const file = stateFile();
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`;
  try {
    writeFileSync(tmp, JSON.stringify({ challenge: d.challenge, log: d.log.slice(-LOG_MAX) }), { encoding: "utf8", mode: 0o600 });
    renameSync(tmp, file);
  } catch (e) {
    try { unlinkSync(tmp); } catch { /* rien */ }
    throw e;
  }
}

/** Verrou entre processus (création de dossier = opération atomique). Verrou abandonné : repris après 10 s. */
function withLock(fn) {
  const lock = `${stateFile()}.lock`;
  mkdirSync(dirname(lock), { recursive: true });
  const until = Date.now() + 3000;
  for (;;) {
    try { mkdirSync(lock); break; } catch (e) {
      if (e.code !== "EEXIST") throw e;
      try { if (Date.now() - statSync(lock).mtimeMs > 10e3) { rmdirSync(lock); continue; } } catch { continue; }
      if (Date.now() > until) throw new AdminCodeError("OCCUPE", "Serveur occupé : réessayez.", 503);
      const t = Date.now() + 15; while (Date.now() < t) { /* attente courte */ }
    }
  }
  try { return fn(); } finally { try { rmdirSync(lock); } catch { /* déjà libéré */ } }
}

const ipHint = (ip) => {
  const s = String(ip || "");
  if (!s || s === "unknown") return "";
  if (s.includes(":")) return `${s.split(":").slice(0, 3).join(":")}:…`;
  return s.replace(/\.\d+$/, ".…");
};
const event = (d, at, type, ip) => d.log.push({ at: new Date(at).toISOString(), type, ip: ipHint(ip) });

function sendsLastHour(d, at) {
  return d.log.filter((e) => (e.type === "code.envoye" || e.type === "code.renvoye" || e.type === "code.secours") && at - Date.parse(e.at) < 3600e3).length;
}

/** Après le mot de passe : nouvelle demande (l'ancienne est invalidée). Renvoie le code à envoyer, jamais stocké. */
export function startChallenge({ at = Date.now(), ip = "" } = {}) {
  return withLock(() => {
    const d = read();
    if (sendsLastHour(d, at) >= CODE_MAX_SENDS_PER_HOUR) throw new AdminCodeError("TROP_D_ENVOIS", "Trop de codes demandés. Réessayez plus tard.", 429);
    const id = randomBytes(24).toString("base64url");
    const code = generateCode();
    if (d.challenge && !d.challenge.usedAt) event(d, at, "code.remplace", ip);
    d.challenge = { id, codeHash: codeHash(id, code), createdAt: at, expiresAt: at + CODE_TTL_MS, attempts: 0, lastSentAt: at, usedAt: null };
    event(d, at, "code.envoye", ip);
    write(d);
    return { id, code, expiresAt: d.challenge.expiresAt, resendAt: at + CODE_RESEND_MS };
  });
}

/** Demande en cours correspondant au cookie (sans rien modifier) : null si absente, utilisée ou expirée. */
export function pendingState(id, { at = Date.now() } = {}) {
  const c = read().challenge;
  if (!id || !c || !same(c.id, String(id)) || c.usedAt || c.expiresAt <= at || c.attempts >= CODE_MAX_ATTEMPTS) return null;
  return { expiresAt: c.expiresAt, resendAt: c.lastSentAt + CODE_RESEND_MS, attemptsLeft: CODE_MAX_ATTEMPTS - c.attempts };
}

/** Renvoi : nouveau code, l'ancien ne vaut plus rien ; les essais déjà faits restent comptés. */
export function resendChallenge(id, { at = Date.now(), ip = "" } = {}) {
  return withLock(() => {
    const d = read();
    const c = d.challenge;
    if (!id || !c || !same(c.id, String(id)) || c.usedAt || c.expiresAt <= at || c.attempts >= CODE_MAX_ATTEMPTS) throw new AdminCodeError("CODE_EXPIRE", "Demande expirée : reconnectez-vous.", 401);
    if (at - c.lastSentAt < CODE_RESEND_MS) throw new AdminCodeError("ATTENDRE", "Attendez une minute avant un nouvel envoi.", 429);
    if (sendsLastHour(d, at) >= CODE_MAX_SENDS_PER_HOUR) throw new AdminCodeError("TROP_D_ENVOIS", "Trop de codes demandés. Réessayez plus tard.", 429);
    const code = generateCode();
    c.codeHash = codeHash(c.id, code);
    c.expiresAt = at + CODE_TTL_MS;
    c.lastSentAt = at;
    event(d, at, "code.renvoye", ip);
    write(d);
    return { code, expiresAt: c.expiresAt, resendAt: at + CODE_RESEND_MS };
  });
}

/** Vérification : true une seule fois pour un code correct ; chaque erreur est comptée. */
export function verifyChallenge(id, code, { at = Date.now(), ip = "" } = {}) {
  return withLock(() => {
    const d = read();
    const c = d.challenge;
    if (!id || !c || !same(c.id, String(id)) || c.usedAt || c.expiresAt <= at || c.attempts >= CODE_MAX_ATTEMPTS) {
      throw new AdminCodeError("CODE_EXPIRE", "Code expiré ou déjà utilisé : reconnectez-vous.", 401);
    }
    if (!same(codeHash(c.id, code), c.codeHash)) {
      c.attempts += 1;
      const last = c.attempts >= CODE_MAX_ATTEMPTS;
      if (last) c.usedAt = at;
      event(d, at, last ? "code.bloque" : "code.incorrect", ip);
      write(d);
      throw last
        ? new AdminCodeError("CODE_EXPIRE", "Trop d'essais : reconnectez-vous.", 401)
        : new AdminCodeError("CODE_INCORRECT", `Code incorrect. Essais restants : ${CODE_MAX_ATTEMPTS - c.attempts}.`, 401);
    }
    c.usedAt = at;
    event(d, at, "connexion.reussie", ip);
    write(d);
    return true;
  });
}

/** Annulation (envoi impossible, réinitialisation du mot de passe, déconnexion) : la demande en cours ne vaut plus rien. */
export function cancelChallenge(reason = "code.annule", { at = Date.now(), ip = "" } = {}) {
  return withLock(() => {
    const d = read();
    if (d.challenge && !d.challenge.usedAt) d.challenge.usedAt = at;
    event(d, at, reason, ip);
    write(d);
  });
}

/** Mot de passe incorrect : journalisé (sans l'identifiant saisi). */
export function logEvent(type, { at = Date.now(), ip = "" } = {}) {
  try { withLock(() => { const d = read(); event(d, at, type, ip); write(d); }); } catch { /* le journal ne bloque jamais */ }
}

/**
 * Secours par SSH (scripts/admin-secours-code.mjs) : nouveau code pour la demande en cours, affiché dans
 * le terminal du serveur uniquement. Exige une demande ouverte depuis la page de connexion (mot de passe
 * déjà vérifié) : le secours ne remplace jamais le mot de passe.
 */
export function rescueCode({ at = Date.now() } = {}) {
  return withLock(() => {
    const d = read();
    const c = d.challenge;
    if (!c || c.usedAt || c.attempts >= CODE_MAX_ATTEMPTS || at - c.createdAt > 30 * 60e3) {
      throw new AdminCodeError("AUCUNE_DEMANDE", "Aucune connexion en attente : saisissez d'abord l'identifiant et le mot de passe sur la page de connexion.", 404);
    }
    const code = generateCode();
    c.codeHash = codeHash(c.id, code);
    c.expiresAt = at + CODE_TTL_MS;
    c.lastSentAt = at;
    event(d, at, "code.secours", "ssh");
    write(d);
    return { code, expiresAt: c.expiresAt };
  });
}

/** Vue de supervision : état et journal, sans aucun secret (ni code, ni empreinte, ni identifiant de demande). */
export function supervision({ at = Date.now(), limit = 60 } = {}) {
  const d = read();
  const c = d.challenge;
  const enCours = Boolean(c && !c.usedAt && c.expiresAt > at && c.attempts < CODE_MAX_ATTEMPTS);
  return {
    policy: { ttlMinutes: CODE_TTL_MS / 60e3, maxAttempts: CODE_MAX_ATTEMPTS, resendSeconds: CODE_RESEND_MS / 1000, maxSendsPerHour: CODE_MAX_SENDS_PER_HOUR },
    pending: enCours ? { expiresAt: new Date(c.expiresAt).toISOString(), attemptsLeft: CODE_MAX_ATTEMPTS - c.attempts } : null,
    log: d.log.slice(-limit).reverse(),
  };
}

// Jeton du cookie de demande en cours : identifiant + échéance, signés (le navigateur ne peut rien modifier).
const sig = (p) => createHmac("sha256", `maya-admin-2fa-cookie|${adminSecret()}`).update(p).digest("hex");
export function pendingToken(id, expiresAt) {
  const p = Buffer.from(JSON.stringify({ id, exp: expiresAt + 30 * 60e3 })).toString("base64url");
  return `${p}.${sig(p)}`;
}
export function readPendingToken(value, { at = Date.now() } = {}) {
  if (typeof value !== "string" || value.length > 400) return null;
  const [p, s] = value.split(".");
  if (!p || !s || !same(sig(p), s)) return null;
  try {
    const d = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
    return d && typeof d.id === "string" && d.exp > at ? d.id : null;
  } catch { return null; }
}
