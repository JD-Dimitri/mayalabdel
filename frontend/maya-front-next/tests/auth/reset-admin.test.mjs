// V9.1-01 — réinitialisation du mot de passe Admin (§016-§018).
// Fichiers de TEST dans un dossier temporaire : jamais les identifiants, jetons ni sessions réels.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";

const tmp = mkdtempSync(join(tmpdir(), "reset-admin-"));
process.env.ADMIN_SECRET = randomBytes(24).toString("hex");
process.env.ADMIN_SESSION_FILE = join(tmp, "admin-session.json");
process.env.ADMIN_CREDENTIALS_FILE = join(tmp, "admin-credentials.json");
process.env.ADMIN_RESET_TOKENS_FILE = join(tmp, "reset-tokens.json");
process.env.ADMIN_PASSWORD = "ancien-mot-de-passe-test";

const A = await import("../../src/lib/admin-auth.js");
const S = await import("../../src/lib/admin-session.mjs");

test("adresse Admin : ADMIN_EMAIL, sinon la boîte d'envoi SMTP_USER (cause de « Envoi indisponible »)", () => {
  assert.equal(A.adminResetEmail({ SMTP_USER: "Boite@Exemple.test " }), "boite@exemple.test");
  assert.equal(A.adminResetEmail({ ADMIN_EMAIL: "admin@exemple.test", SMTP_USER: "boite@exemple.test" }), "admin@exemple.test");
  assert.equal(A.adminResetEmail({}), "");
});

test("jeton : seule l'empreinte est stockée, usage unique, l'ancien est invalidé", () => {
  const t1 = A.generateResetToken("admin@exemple.test");
  const t2 = A.generateResetToken("admin@exemple.test");
  const stored = readFileSync(process.env.ADMIN_RESET_TOKENS_FILE, "utf8");
  assert.ok(!stored.includes(t1) && !stored.includes(t2), "jeton en clair absent du fichier");
  assert.equal(A.validateResetToken(t1), null, "ancien jeton invalidé");
  assert.equal(A.validateResetToken("zz"), null);
  assert.equal(A.consumeResetToken(t2), "admin@exemple.test");
  assert.equal(A.consumeResetToken(t2), null, "second usage refusé");
  assert.deepEqual(readdirSync(tmp).filter((f) => f.endsWith(".used")), []);
});

test("un mauvais jeton ne détruit pas le jeton valide", () => {
  const t = A.generateResetToken("admin@exemple.test");
  assert.equal(A.consumeResetToken("0".repeat(64)), null);
  assert.equal(A.consumeResetToken(t), "admin@exemple.test");
});

test("nouveau mot de passe actif, ancien refusé, sessions Admin révoquées", () => {
  const session = S.createSession();
  assert.ok(S.checkSession(session));
  A.setPassword("nouveau-mot-de-passe-test");
  S.revokeAllSessions();
  assert.equal(S.checkSession(session), null);
  assert.ok(A.verifyPassword("nouveau-mot-de-passe-test"));
  assert.ok(!A.verifyPassword("ancien-mot-de-passe-test"));
  assert.ok(existsSync(process.env.ADMIN_CREDENTIALS_FILE));
});

test("routes : la confirmation révoque les sessions et limite les essais", () => {
  const confirm = readFileSync(new URL("../../src/app/api/admin/reset-password/confirm/route.js", import.meta.url), "utf8");
  assert.match(confirm, /revokeAllSessions\(\)/);
  assert.match(confirm, /hit\(`reset-confirm:/);
  const request = readFileSync(new URL("../../src/app/api/admin/reset-password/request/route.js", import.meta.url), "utf8");
  assert.match(request, /adminResetEmail\(\)/);
  assert.doesNotMatch(request, /process\.env\.ADMIN_EMAIL;/);
});
