// V9 §071-§073, §077-§079 — comptes individuels (collaborateurs, partenaires, clients).
//
// Parcours : Admin invite → lien d'activation à usage unique (dans le fragment #, jamais transmis
// au serveur par l'adresse ni journalisé) → mot de passe choisi par la personne → connexion en deux
// étapes : mot de passe, puis code temporaire XXXX-XXXX-XXXX-XXXX envoyé à l'adresse vérifiée.
//
// Rien de secret n'est conservé en clair : mot de passe (scrypt, sel individuel), liens, codes et
// identifiants de session ne sont stockés que sous forme d'empreintes. Plusieurs sessions peuvent
// coexister : la connexion d'une personne n'invalide jamais celle d'une autre.
//
// Ce parcours est DISTINCT de l'accès à un coffret par son code produit (§018), qui ne change pas.
// Limite assumée : l'e-mail n'est pas un facteur fort indépendant. Ces comptes n'ouvrent donc aucun
// droit d'administration ; l'authentification forte d'Admin (§075-§076) est un lot séparé.

import { randomBytes, randomInt, randomUUID, createHash, createHmac, scrypt, timingSafeEqual } from "node:crypto";
import { tx, nowIso, audit, getSetting, setSetting, CommerceError } from "../commerce/db.mjs";
import { assertAdmin } from "../commerce/permissions.mjs";
import { codeSecret } from "../gestion/clientCodes.mjs";

export const SPACES_SETTING = "comptes.espacesOuverts";
export const ACTIVATION_TTL_MS = 72 * 3600e3;
export const RECOVERY_TTL_MS = 30 * 60e3;
export const CODE_TTL_MS = 10 * 60e3;
export const CODE_MAX_ATTEMPTS = 5;
export const CODE_RESEND_MS = 60e3;
export const CODE_MAX_SENDS_PER_HOUR = 5;
export const SESSION_IDLE_MS = 30 * 60e3;
export const SESSION_MAX_MS = 12 * 3600e3;
export const LOCK_AFTER = 5;
export const LOCK_MS = 15 * 60e3;
export const PASSWORD_MIN = 12;

const iso = (ms) => new Date(ms).toISOString();
const sha = (v) => createHash("sha256").update(String(v)).digest("hex");
const same = (a, b) => { const x = Buffer.from(String(a), "hex"), y = Buffer.from(String(b), "hex"); return x.length > 0 && x.length === y.length && timingSafeEqual(x, y); };
const fail = (code, message, status = 400) => { throw new CommerceError(code, message, status); };

export function spacesOpen(db) {
  return getSetting(db, SPACES_SETTING, false) === true;
}
export function setSpacesOpen(db, who, value) {
  assertAdmin(who);
  setSetting(db, SPACES_SETTING, value === true, who.id);
  audit(db, who.id, "comptes.ouverture", "setting", SPACES_SETTING, { value: value === true });
  if (value !== true) db.prepare("UPDATE account_sessions SET revoked_at = ? WHERE revoked_at IS NULL").run(nowIso());
  return { ok: true };
}

// ── Mots de passe ───────────────────────────────────────────────────────────────────────

const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };
const derive = (password, salt, p = SCRYPT) => new Promise((ok, ko) => scrypt(String(password).normalize("NFKC"), salt, 32, p, (e, k) => (e ? ko(e) : ok(k))));

export async function hashPassword(password) {
  const salt = randomBytes(16);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("hex")}$${(await derive(password, salt)).toString("hex")}`;
}
export async function checkPassword(password, stored) {
  const [alg, N, r, p, salt, hash] = String(stored || "").split("$");
  if (alg !== "scrypt") return false;
  return same((await derive(password, Buffer.from(salt, "hex"), { ...SCRYPT, N: Number(N), r: Number(r), p: Number(p) })).toString("hex"), hash);
}
// Empreinte leurre : une adresse inconnue coûte le même temps de calcul qu'une adresse connue.
let decoy;
const decoyHash = () => (decoy ??= hashPassword(randomBytes(16).toString("hex")));

export function assertPasswordPolicy(password, email = "") {
  const p = typeof password === "string" ? password : "";
  const local = String(email).split("@")[0].toLowerCase();
  if (p.length < PASSWORD_MIN || p.length > 128) fail("MOT_DE_PASSE_FAIBLE", `Mot de passe : ${PASSWORD_MIN} à 128 caractères.`);
  if (new Set(p.toLowerCase()).size < 6 || (local.length >= 4 && p.toLowerCase().includes(local))) fail("MOT_DE_PASSE_FAIBLE", "Mot de passe trop simple ou contenant votre adresse.");
}

// ── Codes temporaires (§072) ────────────────────────────────────────────────────────────

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
export function generateCode() {
  let s = "";
  for (let i = 0; i < 16; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return s.match(/.{4}/g).join("-");
}
export const normalizeCode = (v) => (typeof v === "string" ? v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 32) : "");
const codeHash = (challengeId, code) => createHmac("sha256", `compte-code|${codeSecret()}`).update(`${challengeId}|${normalizeCode(code)}`).digest("hex");

export function maskEmail(email) {
  const [local, domain = ""] = String(email || "").split("@");
  return `${local.slice(0, 1)}•••@${domain.slice(0, 1)}•••${domain.slice(domain.lastIndexOf("."))}`;
}

// ── Administration des comptes ──────────────────────────────────────────────────────────

/** Rôle et titulaire d'un compte, relus en base à chaque requête (jamais fournis par le navigateur). */
function subjectOf(db, role, subjectId) {
  if (role === "client") return db.prepare("SELECT id, email, lang, last_name, first_name, category FROM clients WHERE id = ?").get(String(subjectId || "")) || null;
  const a = db.prepare("SELECT id, kind, email, lang, last_name, first_name, status FROM actors WHERE id = ?").get(String(subjectId || ""));
  return a && a.kind === role && a.status === "actif" ? a : null;
}

function newToken(db, accountId, kind, ttl, at) {
  const token = randomBytes(32).toString("base64url");
  db.prepare("UPDATE account_tokens SET used_at = ? WHERE account_id = ? AND used_at IS NULL").run(iso(at), accountId); // un seul lien valable
  db.prepare("INSERT INTO account_tokens (token_hash, account_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)").run(sha(token), accountId, kind, iso(at), iso(at + ttl));
  return token;
}

/** Annule les liens en cours (envoi impossible) : un lien non reçu ne reste jamais valable. */
export function cancelTokens(db, accountId) {
  db.prepare("UPDATE account_tokens SET used_at = ? WHERE account_id = ? AND used_at IS NULL").run(nowIso(), accountId);
}
export function cancelChallenge(db, challengeId) {
  db.prepare("UPDATE account_challenges SET used_at = ? WHERE id = ? AND used_at IS NULL").run(nowIso(), String(challengeId));
}

/**
 * Admin invite un collaborateur, un partenaire ou un client déjà enregistré. Le lien n'est renvoyé
 * qu'à l'appelant serveur, qui l'envoie à l'adresse de la fiche ; il n'est jamais journalisé.
 */
export function inviteAccount(db, who, { role, subjectId }, { at = Date.now() } = {}) {
  assertAdmin(who);
  if (!["collaborateur", "partenaire", "client"].includes(role)) fail("ROLE_INVALIDE", "Rôle : collaborateur, partenaire ou client.");
  return tx(db, () => {
    const s = subjectOf(db, role, subjectId);
    if (!s) fail("TITULAIRE_INCONNU", "Fiche inconnue, inactive ou d'une autre catégorie.", 404);
    if (!s.email) fail("EMAIL_MANQUANT", "La fiche n'a pas d'adresse e-mail : complétez-la d'abord.", 409);
    const email = s.email.toLowerCase();
    let a = db.prepare("SELECT * FROM accounts WHERE role = ? AND subject_id = ?").get(role, s.id);
    const taken = db.prepare("SELECT id FROM accounts WHERE email = ?").get(email);
    if (taken && taken.id !== a?.id) fail("EMAIL_DEJA_UTILISE", "Un autre compte utilise déjà cette adresse.", 409);
    if (a?.status === "actif") fail("COMPTE_ACTIF", "Ce compte est déjà actif : utilisez la réinitialisation si le mot de passe est perdu.", 409);
    if (a?.status === "bloque") fail("COMPTE_BLOQUE", "Ce compte est bloqué : débloquez-le d'abord.", 409);
    if (a) db.prepare("UPDATE accounts SET email = ?, lang = ? WHERE id = ?").run(email, s.lang, a.id);
    else {
      db.prepare("INSERT INTO accounts (id, role, subject_id, email, lang, status, created_at, created_by) VALUES (?, ?, ?, ?, ?, 'invite', ?, ?)").run(randomUUID(), role, s.id, email, s.lang, iso(at), who.id);
      a = db.prepare("SELECT * FROM accounts WHERE role = ? AND subject_id = ?").get(role, s.id);
    }
    const token = newToken(db, a.id, "activation", ACTIVATION_TTL_MS, at);
    audit(db, who.id, "compte.inviter", "account", a.id, { role });
    return { accountId: a.id, role, email, lang: s.lang, token };
  });
}

export function revokeSessions(db, who, accountId) {
  assertAdmin(who);
  const r = db.prepare("UPDATE account_sessions SET revoked_at = ? WHERE account_id = ? AND revoked_at IS NULL").run(nowIso(), String(accountId));
  audit(db, who.id, "compte.sessions-revoquer", "account", String(accountId), { sessions: Number(r.changes) });
  return { revoked: Number(r.changes) };
}

export function blockAccount(db, who, accountId, blocked) {
  assertAdmin(who);
  return tx(db, () => {
    const a = db.prepare("SELECT * FROM accounts WHERE id = ?").get(String(accountId || ""));
    if (!a) fail("COMPTE_INCONNU", "Compte inconnu.", 404);
    const status = blocked ? "bloque" : a.password_hash ? "actif" : "invite";
    db.prepare("UPDATE accounts SET status = ?, failed = 0, locked_until = NULL WHERE id = ?").run(status, a.id);
    if (blocked) {
      db.prepare("UPDATE account_sessions SET revoked_at = ? WHERE account_id = ? AND revoked_at IS NULL").run(nowIso(), a.id);
      db.prepare("UPDATE account_tokens SET used_at = ? WHERE account_id = ? AND used_at IS NULL").run(nowIso(), a.id);
    }
    audit(db, who.id, blocked ? "compte.bloquer" : "compte.debloquer", "account", a.id, {});
    return { status };
  });
}

export function listAccounts(db, who, { at = Date.now() } = {}) {
  assertAdmin(who);
  return db.prepare(`SELECT a.id, a.role, a.subject_id, a.email, a.lang, a.status, a.locked_until, a.created_at, a.activated_at, a.last_login_at,
      COALESCE(ac.last_name || ' ' || ac.first_name, c.last_name || ' ' || c.first_name, '') holder,
      (SELECT COUNT(*) FROM account_sessions s WHERE s.account_id = a.id AND s.revoked_at IS NULL AND s.expires_at > ? AND s.last_seen_at > ?) sessions
    FROM accounts a LEFT JOIN actors ac ON a.role <> 'client' AND ac.id = a.subject_id LEFT JOIN clients c ON a.role = 'client' AND c.id = a.subject_id
    ORDER BY a.created_at DESC`).all(iso(at), iso(at - SESSION_IDLE_MS));
}

// ── Activation et récupération ──────────────────────────────────────────────────────────

/** Demande de récupération : réponse identique que l'adresse existe ou non (aucune énumération). */
export function startRecovery(db, email, { at = Date.now() } = {}) {
  const a = db.prepare("SELECT * FROM accounts WHERE email = ? AND status = 'actif'").get(String(email || "").trim().toLowerCase());
  if (!a || !subjectOf(db, a.role, a.subject_id)) return { send: null };
  const recent = db.prepare("SELECT COUNT(*) n FROM account_tokens WHERE account_id = ? AND kind = 'recuperation' AND created_at > ?").get(a.id, iso(at - 3600e3)).n;
  if (recent >= 3) return { send: null };
  return tx(db, () => {
    const token = newToken(db, a.id, "recuperation", RECOVERY_TTL_MS, at);
    audit(db, a.id, "compte.recuperation-demande", "account", a.id, {});
    return { send: { email: a.email, lang: a.lang, role: a.role, token } };
  });
}

/** Choix du mot de passe avec un lien valable (activation ou récupération). Ferme toutes les sessions. */
export async function setPasswordWithToken(db, token, password, { at = Date.now() } = {}) {
  const hash = sha(token);
  const find = () => db.prepare("SELECT t.*, a.email, a.status account_status, a.role, a.subject_id FROM account_tokens t JOIN accounts a ON a.id = t.account_id WHERE t.token_hash = ? AND t.used_at IS NULL AND t.expires_at > ?").get(hash, iso(at));
  const t = find();
  const valid = (x) => x && x.account_status !== "bloque" && (x.kind === "recuperation" ? x.account_status === "actif" : x.account_status === "invite") && subjectOf(db, x.role, x.subject_id);
  if (!valid(t)) fail("LIEN_INVALIDE", "Lien invalide ou expiré.", 400);
  assertPasswordPolicy(password, t.email);
  const passwordHash = await hashPassword(password);
  return tx(db, () => {
    // Relu dans la transaction : le lien ne sert qu'une fois, même en cas de double envoi.
    if (!valid(find())) fail("LIEN_INVALIDE", "Lien invalide ou expiré.", 400);
    db.prepare("UPDATE account_tokens SET used_at = ? WHERE account_id = ? AND used_at IS NULL").run(iso(at), t.account_id);
    db.prepare("UPDATE accounts SET password_hash = ?, status = 'actif', failed = 0, locked_until = NULL, activated_at = COALESCE(activated_at, ?), password_changed_at = ? WHERE id = ?").run(passwordHash, iso(at), iso(at), t.account_id);
    db.prepare("UPDATE account_sessions SET revoked_at = ? WHERE account_id = ? AND revoked_at IS NULL").run(iso(at), t.account_id);
    db.prepare("UPDATE account_challenges SET used_at = ? WHERE account_id = ? AND used_at IS NULL").run(iso(at), t.account_id);
    audit(db, t.account_id, `compte.${t.kind}`, "account", t.account_id, {});
    return { ok: true, role: t.role };
  });
}

// ── Connexion en deux étapes ────────────────────────────────────────────────────────────

const groupOf = (role) => (role === "client" ? "client" : "acteur");

/**
 * Étape 1. `group` : « acteur » ou « client » (page utilisée). Toute erreur donne la même réponse.
 * Renvoie { challengeId, masked, send:{email, lang, code} } : `send` ne quitte jamais le serveur.
 */
export async function startLogin(db, { email, password, group }, { at = Date.now() } = {}) {
  const bad = () => fail("IDENTIFIANTS", "Identifiants incorrects.", 401);
  const a = db.prepare("SELECT * FROM accounts WHERE email = ?").get(String(email || "").trim().toLowerCase());
  const usable = a && a.status === "actif" && groupOf(a.role) === group && !(a.locked_until && Date.parse(a.locked_until) > at) && subjectOf(db, a.role, a.subject_id);
  const ok = await checkPassword(password, usable ? a.password_hash : await decoyHash());
  if (!usable) bad();
  if (!ok) {
    tx(db, () => {
      const failed = db.prepare("SELECT failed FROM accounts WHERE id = ?").get(a.id).failed + 1;
      const lock = failed >= LOCK_AFTER;
      db.prepare("UPDATE accounts SET failed = ?, locked_until = ? WHERE id = ?").run(lock ? 0 : failed, lock ? iso(at + LOCK_MS) : null, a.id);
      if (lock) audit(db, a.id, "compte.verrouillage", "account", a.id, { minutes: LOCK_MS / 60e3 });
    });
    bad();
  }
  return tx(db, () => {
    const sent = db.prepare("SELECT IFNULL(SUM(sends), 0) n FROM account_challenges WHERE account_id = ? AND created_at > ?").get(a.id, iso(at - 3600e3)).n;
    if (sent >= CODE_MAX_SENDS_PER_HOUR) fail("TROP_D_ENVOIS", "Trop de codes demandés. Réessayez plus tard.", 429);
    db.prepare("UPDATE account_challenges SET used_at = ? WHERE account_id = ? AND used_at IS NULL").run(iso(at), a.id); // l'ancien code est invalidé
    const id = randomBytes(24).toString("base64url");
    const code = generateCode();
    db.prepare("INSERT INTO account_challenges (id, account_id, operation, channel, code_hash, created_at, expires_at, sends, last_sent_at) VALUES (?, ?, 'connexion', 'email', ?, ?, ?, 1, ?)").run(id, a.id, codeHash(id, code), iso(at), iso(at + CODE_TTL_MS), iso(at));
    return { challengeId: id, masked: maskEmail(a.email), send: { email: a.email, lang: a.lang, code } };
  });
}

/** Renvoi d'un code : nouveau code, l'ancien ne vaut plus rien. */
export function resendCode(db, challengeId, { at = Date.now() } = {}) {
  return tx(db, () => {
    const c = db.prepare("SELECT c.*, a.email, a.lang, a.status FROM account_challenges c JOIN accounts a ON a.id = c.account_id WHERE c.id = ? AND c.used_at IS NULL AND c.expires_at > ?").get(String(challengeId || ""), iso(at));
    if (!c || c.status !== "actif") fail("CODE_EXPIRE", "Demande expirée : reconnectez-vous.", 401);
    if (at - Date.parse(c.last_sent_at) < CODE_RESEND_MS) fail("ATTENDRE", "Attendez une minute avant un nouvel envoi.", 429);
    const sent = db.prepare("SELECT IFNULL(SUM(sends), 0) n FROM account_challenges WHERE account_id = ? AND created_at > ?").get(c.account_id, iso(at - 3600e3)).n;
    if (sent >= CODE_MAX_SENDS_PER_HOUR) fail("TROP_D_ENVOIS", "Trop de codes demandés. Réessayez plus tard.", 429);
    const code = generateCode();
    // Les tentatives déjà faites restent comptées : un renvoi ne donne pas d'essais supplémentaires.
    db.prepare("UPDATE account_challenges SET code_hash = ?, expires_at = ?, sends = sends + 1, last_sent_at = ? WHERE id = ?").run(codeHash(c.id, code), iso(at + CODE_TTL_MS), iso(at), c.id);
    return { send: { email: c.email, lang: c.lang, code } };
  });
}

/** Étape 2 : code correct → nouvelle session (identifiant aléatoire, seule son empreinte est stockée). */
export function finishLogin(db, { challengeId, code }, { at = Date.now() } = {}) {
  const outcome = tx(db, () => {
    const c = db.prepare("SELECT c.*, a.status, a.role, a.subject_id FROM account_challenges c JOIN accounts a ON a.id = c.account_id WHERE c.id = ?").get(String(challengeId || ""));
    if (!c || c.used_at || Date.parse(c.expires_at) <= at || c.status !== "actif" || c.attempts >= CODE_MAX_ATTEMPTS || !subjectOf(db, c.role, c.subject_id)) return { error: ["CODE_EXPIRE", "Demande expirée : reconnectez-vous."] };
    if (!same(codeHash(c.id, code), c.code_hash)) {
      db.prepare("UPDATE account_challenges SET attempts = attempts + 1, used_at = CASE WHEN attempts + 1 >= ? THEN ? ELSE NULL END WHERE id = ?").run(CODE_MAX_ATTEMPTS, iso(at), c.id);
      return { error: c.attempts + 1 >= CODE_MAX_ATTEMPTS ? ["CODE_EXPIRE", "Trop d'essais : reconnectez-vous."] : ["CODE_INCORRECT", "Code incorrect."] }; // l'essai reste compté : pas d'exception ici
    }
    db.prepare("UPDATE account_challenges SET used_at = ? WHERE id = ?").run(iso(at), c.id);
    db.prepare("UPDATE accounts SET failed = 0, locked_until = NULL, last_login_at = ? WHERE id = ?").run(iso(at), c.account_id);
    const value = randomBytes(32).toString("base64url");
    db.prepare("INSERT INTO account_sessions (id_hash, account_id, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?)").run(sha(value), c.account_id, iso(at), iso(at), iso(at + SESSION_MAX_MS));
    audit(db, c.account_id, "compte.connexion", "account", c.account_id, {});
    return { value };
  });
  if (outcome.error) fail(outcome.error[0], outcome.error[1], 401);
  return { session: outcome.value, maxAge: SESSION_MAX_MS / 1000 };
}

/**
 * Identité d'une session, entièrement relue en base : compte actif, fiche toujours active, ni expirée
 * ni inactive ni révoquée. Renvoie `who` ({ role, id }) pour les contrôles de permissions, ou null.
 */
export function readSession(db, value, { at = Date.now() } = {}) {
  if (!value || !spacesOpen(db)) return null;
  const s = db.prepare("SELECT s.*, a.role, a.subject_id, a.status, a.email, a.lang FROM account_sessions s JOIN accounts a ON a.id = s.account_id WHERE s.id_hash = ?").get(sha(value));
  if (!s || s.revoked_at || s.status !== "actif" || Date.parse(s.expires_at) <= at || at - Date.parse(s.last_seen_at) > SESSION_IDLE_MS) return null;
  const holder = subjectOf(db, s.role, s.subject_id);
  if (!holder) return null;
  if (at - Date.parse(s.last_seen_at) > 60e3) db.prepare("UPDATE account_sessions SET last_seen_at = ? WHERE id_hash = ?").run(iso(at), s.id_hash);
  return { who: { role: s.role, id: s.subject_id }, accountId: s.account_id, holder, email: s.email };
}

export function logout(db, value, { everywhere = false } = {}) {
  const s = value && db.prepare("SELECT account_id FROM account_sessions WHERE id_hash = ?").get(sha(value));
  if (!s) return;
  if (everywhere) db.prepare("UPDATE account_sessions SET revoked_at = ? WHERE account_id = ? AND revoked_at IS NULL").run(nowIso(), s.account_id);
  else db.prepare("UPDATE account_sessions SET revoked_at = ? WHERE id_hash = ? AND revoked_at IS NULL").run(nowIso(), sha(value));
  audit(db, s.account_id, "compte.deconnexion", "account", s.account_id, { everywhere });
}
