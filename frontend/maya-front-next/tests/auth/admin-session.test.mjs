// Tests isolés de la session administrateur (correctif V4.1) — `npm run test:auth`.
// Identifiants, secret et fichier de session de TEST, dans un dossier temporaire :
// jamais les identifiants ni la session réels du propriétaire.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHmac, randomBytes } from "node:crypto";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";

const tmp = mkdtempSync(join(tmpdir(), "admin-session-"));
process.env.ADMIN_SECRET = randomBytes(24).toString("hex");
process.env.ADMIN_SESSION_FILE = join(tmp, "admin-session.json");
process.env.ADMIN_CREDENTIALS_FILE = join(tmp, "absent-credentials.json");
process.env.ADMIN_USERNAME = "test-admin";
process.env.ADMIN_PASSWORD = "mot-de-passe-de-test";

const S = await import("../../src/lib/admin-session.mjs");
const A = await import("../../src/lib/admin-auth.js");
const MIN = 60 * 1000;

test("T01/T02 identifiants de test : valides acceptés, incorrects refusés", () => {
  assert.equal(A.verifyPassword("mot-de-passe-de-test"), true);
  assert.equal(A.verifyPassword("mauvais"), false);
});

test("T03/T04/T07/T08 session valide pour des requêtes successives", () => {
  const tok = A.signSession();
  for (let i = 0; i < 20; i++) assert.equal(A.verifySession(tok), true);
});

test("T05/T06 renouvellement : même sessionId et même issuedAt, activité actualisée", () => {
  const t0 = Date.now();
  const tok = S.createSession(t0);
  const a = S.decodeToken(tok, t0);
  const r = S.refreshSession(tok, t0 + 10 * MIN);
  assert.equal(r.valid, true);
  const b = S.decodeToken(r.token, t0 + 10 * MIN);
  assert.equal(b.sid, a.sid);
  assert.equal(b.iat, a.iat);
  assert.equal(b.lat, t0 + 10 * MIN);
  // Chaîne de renouvellements au-delà de 30 min d'ancienneté : toujours valide si actif.
  const r2 = S.refreshSession(r.token, t0 + 35 * MIN);
  assert.equal(r2.valid, true);
  assert.equal(S.decodeToken(r2.token, t0 + 35 * MIN).sid, a.sid);
  assert.ok(S.checkSession(r2.token, t0 + 35 * MIN), "session active reconnue après renouvellement (cause du blocage corrigée)");
});

test("T09 expiration après 30 minutes d'inactivité", () => {
  const t0 = Date.now();
  const tok = S.createSession(t0);
  assert.ok(S.checkSession(tok, t0 + 29 * MIN));
  assert.equal(S.checkSession(tok, t0 + 31 * MIN), null);
  assert.equal(S.refreshSession(tok, t0 + 31 * MIN).valid, false);
});

test("T10/T11 nouvelle connexion : l'ancienne est invalidée et ne peut plus être renouvelée", () => {
  const old = A.signSession();
  const fresh = A.signSession();
  assert.equal(A.verifySession(old), false);
  assert.equal(S.refreshSession(old).valid, false);
  assert.equal(A.verifySession(fresh), true);
  // Un ancien onglet qui se déconnecte ne coupe pas la nouvelle session.
  assert.equal(S.revokeSession(old), false);
  assert.equal(A.verifySession(fresh), true);
});

test("T12 déconnexion volontaire : révocation côté serveur", () => {
  const tok = A.signSession();
  assert.equal(S.revokeSession(tok), true);
  assert.equal(A.verifySession(tok), false);
  assert.equal(S.refreshSession(tok).valid, false);
});

test("T13/T14 cookie falsifié ou signature incorrecte refusés", () => {
  const tok = A.signSession();
  const [payload, sig] = tok.split(".");
  const d = JSON.parse(Buffer.from(payload, "base64url").toString());
  const forged = Buffer.from(JSON.stringify({ ...d, lat: Date.now() + 1 })).toString("base64url");
  assert.equal(A.verifySession(`${forged}.${sig}`), false, "charge modifiée");
  assert.equal(A.verifySession(`${payload}.${"0".repeat(64)}`), false, "signature fausse");
  const other = createHmac("sha256", "autre-secret").update("maya-admin-session-v2." + payload).digest("hex");
  assert.equal(A.verifySession(`${payload}.${other}`), false, "autre secret");
  for (const bad of ["", "abc", "a.b.c", `${payload}.`, `.${sig}`, "x".repeat(5000)]) assert.equal(A.verifySession(bad), false);
});

test("T15/T16 fichier de session absent ou corrompu : échec fermé, reconnexion légitime possible", () => {
  const tok = A.signSession();
  rmSync(process.env.ADMIN_SESSION_FILE);
  assert.equal(A.verifySession(tok), false, "absent");
  const t2 = A.signSession();
  assert.equal(A.verifySession(t2), true, "récupération par une nouvelle connexion");
  writeFileSync(process.env.ADMIN_SESSION_FILE, "{corrompu");
  assert.equal(A.verifySession(t2), false, "corrompu");
  writeFileSync(process.env.ADMIN_SESSION_FILE, JSON.stringify({ activeSessionId: "" }));
  assert.equal(A.verifySession(t2), false, "vide");
  assert.equal(A.verifySession(A.signSession()), true);
});

test("T17 requêtes simultanées : renouvellements concurrents cohérents, aucune écriture", async () => {
  const tok = A.signSession();
  const before = readFileSync(process.env.ADMIN_SESSION_FILE, "utf8");
  const sid = S.decodeToken(tok).sid;
  const res = await Promise.all(Array.from({ length: 50 }, () => Promise.resolve().then(() => S.refreshSession(tok))));
  assert.ok(res.every((r) => r.valid && S.decodeToken(r.token).sid === sid));
  assert.equal(readFileSync(process.env.ADMIN_SESSION_FILE, "utf8"), before, "le renouvellement n'écrit pas le fichier");
});

test("T18 plusieurs processus : connexion dans un processus, vérification et révocation dans un autre", async () => {
  const child = fileURLToPath(new URL("./session-child.mjs", import.meta.url));
  const runChild = (args) => new Promise((resolve, reject) => {
    const p = fork(child, args, { env: process.env, stdio: ["ignore", "pipe", "inherit", "ipc"] });
    let out = ""; p.stdout.on("data", (b) => { out += b; });
    p.on("exit", (c) => (c === 0 ? resolve(out.trim()) : reject(new Error(`code ${c}`))));
  });
  const tokChild = await runChild(["login"]);
  assert.equal(A.verifySession(tokChild), true, "jeton créé par un autre processus accepté");
  const mine = A.signSession();
  assert.equal(await runChild(["verify", tokChild]), "false", "révoqué pour l'autre processus aussi");
  assert.equal(await runChild(["verify", mine]), "true");
  assert.ok(!existsSync(`${process.env.ADMIN_SESSION_FILE}.tmp`));
});

test("T22 options du cookie : Secure en production (domaine public), exception HTTP localhost seulement", () => {
  const prev = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  const req = (url, headers = {}) => ({ url, headers: new Headers({ host: new URL(url).host, ...headers }) });
  try {
    assert.equal(S.cookieOptions(req("https://www.mayalabdel.com/api/admin/login")).secure, true);
    assert.equal(S.cookieOptions(req("http://www.mayalabdel.com/api/admin/login")).secure, true, "jamais affaibli hors machine locale");
    assert.equal(S.cookieOptions(req("http://localhost:3000/api/admin/login")).secure, false, "T21 localhost en HTTP");
    assert.equal(S.cookieOptions(req("http://127.0.0.1:3000/api/admin/login")).secure, false);
    const o = S.cookieOptions(req("https://www.mayalabdel.com/"));
    assert.deepEqual([o.httpOnly, o.sameSite, o.path, o.maxAge], [true, "lax", "/", 1800]);
  } finally { process.env.NODE_ENV = prev; }
});

test("T23 migration : ancien jeton « timestamp.signature » et ancien fichier refusés (une reconnexion)", () => {
  const ts = Date.now().toString();
  const legacy = `${ts}.${createHmac("sha256", process.env.ADMIN_SECRET).update(ts).digest("hex")}`;
  writeFileSync(process.env.ADMIN_SESSION_FILE, JSON.stringify({ activeSessionId: ts }));
  assert.equal(A.verifySession(legacy), false);
  assert.equal(S.refreshSession(legacy).valid, false);
  assert.equal(A.verifySession(A.signSession()), true, "nouvelle connexion au nouveau format");
});

test("T24 aucune donnée sensible dans le jeton ni dans le fichier de session", () => {
  const tok = A.signSession();
  const text = Buffer.from(tok.split(".")[0], "base64url").toString() + readFileSync(process.env.ADMIN_SESSION_FILE, "utf8");
  for (const secret of [process.env.ADMIN_SECRET, process.env.ADMIN_PASSWORD, process.env.ADMIN_USERNAME]) assert.ok(!text.includes(secret));
  assert.deepEqual(Object.keys(JSON.parse(Buffer.from(tok.split(".")[0], "base64url").toString())).sort(), ["iat", "lat", "sid", "v"]);
});

test("Secret absent en production : échec explicite, jamais de secret de secours public", async () => {
  const prev = [process.env.NODE_ENV, process.env.ADMIN_SECRET];
  process.env.NODE_ENV = "production"; delete process.env.ADMIN_SECRET;
  try {
    assert.throws(() => S.adminSecret(), /ADMIN_SECRET/);
    assert.equal(A.verifySession("x.y"), false);
  } finally { process.env.NODE_ENV = prev[0]; process.env.ADMIN_SECRET = prev[1]; }
});
