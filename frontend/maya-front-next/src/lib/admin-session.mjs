// Session administrateur — module UNIQUE (correctif V4.1, 08/12/2026).
//
// Utilisé à la fois par src/proxy.js (Next.js 16 : le proxy s'exécute dans le
// runtime Node.js, cf. node_modules/next/dist/docs/.../proxy.md « Runtime »)
// et par les pages / routes serveur (via src/lib/admin-auth.js). Il n'existe
// donc plus deux implémentations divergentes.
//
// Jeton (cookie « maya-admin ») :  base64url(JSON charge) "." HMAC-SHA256 hex
//   charge = { v: 2, sid, iat, lat }
//     sid : identifiant aléatoire (crypto.randomUUID), FIXE pendant toute la session ;
//     iat : date d'ouverture de la session ;
//     lat : dernière activité (seule valeur actualisée au renouvellement).
// Toute modification de la charge invalide la signature.
//
// Exclusivité : data/admin-session.json contient la session active
// { v: 2, activeSessionId, issuedAt, updatedAt }. Une nouvelle connexion
// remplace la session active (l'ancienne est révoquée) ; le renouvellement ne
// change jamais le sid et ne peut pas réactiver une session révoquée.
// Fichier absent, illisible ou ancien format : AUCUNE session n'est valide
// (échec fermé) ; une nouvelle connexion légitime le recrée (récupération).
// Les anciens jetons « timestamp.signature » sont refusés : une seule
// reconnexion est demandée après la mise à jour.
import { createHmac, timingSafeEqual, randomUUID, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, renameSync, mkdirSync, unlinkSync } from "node:fs";
import { join, dirname } from "node:path";

export const COOKIE_NAME = "maya-admin";
export const SESSION_TTL_MS = 30 * 60 * 1000; // inactivité maximale : 30 minutes (glissante)
export const SESSION_MAX_MS = 12 * 60 * 60 * 1000; // durée absolue maximale d'une session : 12 heures
const VERSION = 2;
const CLOCK_SKEW_MS = 60 * 1000;
const SIG_CONTEXT = "maya-admin-session-v2.";

/** Secret HMAC : obligatoire en production (échec explicite, jamais de valeur publique prévisible). */
export function adminSecret() {
  const s = process.env.ADMIN_SECRET;
  // La valeur existante n'est jamais modifiée ni contrôlée en longueur (le hash du mot de passe en dépend).
  if (s) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("ADMIN_SECRET manquant : authentification administrateur désactivée (configuration serveur à compléter).");
  }
  // Développement uniquement : secret aléatoire propre au processus (jamais une constante publique).
  if (!globalThis.__mayaDevAdminSecret) {
    globalThis.__mayaDevAdminSecret = randomBytes(32).toString("hex");
    console.warn("[admin] ADMIN_SECRET absent : secret de développement temporaire (sessions perdues au redémarrage).");
  }
  return globalThis.__mayaDevAdminSecret;
}

export function sessionFile() {
  return process.env.ADMIN_SESSION_FILE || join(process.cwd(), "data", "admin-session.json");
}

const b64 = (s) => Buffer.from(s, "utf8").toString("base64url");
const unb64 = (s) => Buffer.from(s, "base64url").toString("utf8");
const sign = (payload) => createHmac("sha256", adminSecret()).update(SIG_CONTEXT + payload).digest("hex");

function encode(data) {
  const payload = b64(JSON.stringify({ v: VERSION, sid: data.sid, iat: data.iat, lat: data.lat }));
  return `${payload}.${sign(payload)}`;
}

/** Vérifie signature, format et délais ; renvoie la charge ou null. N'interroge pas la session active. */
export function decodeToken(value, at = Date.now()) {
  if (typeof value !== "string" || value.length > 1024) return null;
  const dot = value.indexOf(".");
  if (dot <= 0 || dot !== value.lastIndexOf(".")) return null;
  const payload = value.slice(0, dot);
  const sig = value.slice(dot + 1);
  if (!/^[0-9a-f]{64}$/.test(sig)) return null;
  let expected;
  try { expected = sign(payload); } catch { return null; }
  if (!timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"))) return null;
  let d;
  try { d = JSON.parse(unb64(payload)); } catch { return null; }
  if (!d || d.v !== VERSION || typeof d.sid !== "string" || !/^[0-9a-f-]{36}$/.test(d.sid)) return null;
  if (!Number.isFinite(d.iat) || !Number.isFinite(d.lat) || d.iat > d.lat) return null;
  if (d.lat > at + CLOCK_SKEW_MS) return null;
  if (at - d.lat > SESSION_TTL_MS) return null;
  if (at - d.iat > SESSION_MAX_MS) return null;
  return d;
}

/** Session active enregistrée (null si fichier absent, illisible ou d'un ancien format). */
export function readActive() {
  try {
    const d = JSON.parse(readFileSync(sessionFile(), "utf8"));
    if (d && d.v === VERSION && typeof d.activeSessionId === "string" && d.activeSessionId) return d;
  } catch { /* absent ou corrompu : échec fermé */ }
  return null;
}

/** Écriture atomique (fichier temporaire puis renommage) : sûre entre plusieurs processus Passenger. */
function writeActive(data) {
  const file = sessionFile();
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`;
  try {
    writeFileSync(tmp, JSON.stringify(data), { encoding: "utf8", mode: 0o600 });
    renameSync(tmp, file);
  } catch (e) {
    try { unlinkSync(tmp); } catch { /* rien à nettoyer */ }
    throw e;
  }
}

/** Nouvelle connexion réussie : nouvelle session, qui révoque la précédente. */
export function createSession(at = Date.now()) {
  const sid = randomUUID();
  writeActive({ v: VERSION, activeSessionId: sid, issuedAt: at, updatedAt: at });
  return encode({ sid, iat: at, lat: at });
}

/** Jeton valide ET session active (seule source de vérité des privilèges administrateur). */
export function checkSession(value, at = Date.now()) {
  const d = decodeToken(value, at);
  if (!d) return null;
  const active = readActive();
  if (!active || active.activeSessionId !== d.sid) return null;
  return d;
}

/** Renouvellement glissant : même sid, même iat, nouvelle activité. Jamais pour une session révoquée. */
export function refreshSession(value, at = Date.now()) {
  const d = checkSession(value, at);
  if (!d) return { valid: false, token: null };
  return { valid: true, token: encode({ sid: d.sid, iat: d.iat, lat: Math.max(d.lat, at) }) };
}

/** Déconnexion : ne révoque que si le jeton présenté est bien la session active (un ancien onglet ne coupe pas la nouvelle). */
export function revokeSession(value, at = Date.now()) {
  const d = decodeToken(value, at);
  const active = readActive();
  if (!d || !active || active.activeSessionId !== d.sid) return false;
  writeActive({ v: VERSION, activeSessionId: "", revokedAt: at, updatedAt: at });
  return true;
}

/** Réinitialisation du mot de passe : toute session Admin ouverte est révoquée (V9.1-01, §018). */
export function revokeAllSessions(at = Date.now()) {
  writeActive({ v: VERSION, activeSessionId: "", revokedAt: at, updatedAt: at });
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
/**
 * Options du cookie. Secure partout en production, sauf en HTTP sur la machine
 * locale (npm run start force NODE_ENV=production : sans cette exception, un
 * navigateur qui refuse un cookie Secure en HTTP bloquerait la connexion locale).
 * Le domaine public reste toujours en Secure.
 */
export function cookieOptions(request, maxAgeS = SESSION_TTL_MS / 1000) {
  let secure = process.env.NODE_ENV === "production";
  try {
    const url = new URL(request.url);
    const host = (request.headers.get("host") || url.host).replace(/:\d+$/, "");
    if (url.protocol === "http:" && LOCAL_HOSTS.has(host) && !request.headers.get("x-forwarded-proto")?.includes("https")) secure = false;
  } catch { /* garde la valeur par défaut */ }
  return { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: maxAgeS };
}
