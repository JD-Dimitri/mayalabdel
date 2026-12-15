// V9.2-A04 à A13 — code temporaire obligatoire pour l'Admin.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "maya-2fa-"));
process.env.ADMIN_SECRET = "secret-de-test-2fa";
process.env.ADMIN_2FA_FILE = join(dir, "admin-2fa.json");
const F = await import("../../src/lib/admin-2fa.mjs");
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const T0 = Date.parse("2026-12-16T08:00:00Z");
const MIN = 60e3;

test("format XXXX-XXXX-XXXX-XXXX, alphabet A–Z 0–9, générateur cryptographique", () => {
  const seen = new Set();
  for (let i = 0; i < 300; i++) {
    const c = F.generateCode();
    assert.match(c, /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    seen.add(c);
  }
  assert.equal(seen.size, 300);
  assert.match(read("src/lib/admin-2fa.mjs"), /randomInt\(ALPHABET\.length\)/);
  assert.doesNotMatch(read("src/lib/admin-2fa.mjs"), /Math\.random/);
  assert.equal(F.normalizeCode(" ab12-cd34 ef56gh78 "), "AB12CD34EF56GH78");
});

test("code correct : accepté une seule fois (minuscules et sans tirets acceptés)", () => {
  const c = F.startChallenge({ at: T0 });
  assert.equal(c.expiresAt - T0, 5 * MIN);
  assert.equal(F.verifyChallenge(c.id, c.code.toLowerCase().replace(/-/g, ""), { at: T0 + MIN }), true);
  assert.throws(() => F.verifyChallenge(c.id, c.code, { at: T0 + MIN }), { code: "CODE_EXPIRE" }, "usage unique");
});

test("le code n'est jamais enregistré en clair ; la supervision ne montre aucun secret", () => {
  const c = F.startChallenge({ at: T0 + 2 * MIN, ip: "203.0.113.42" });
  const raw = readFileSync(process.env.ADMIN_2FA_FILE, "utf8");
  assert.ok(!raw.includes(c.code) && !raw.includes(c.code.replace(/-/g, "")));
  const v = JSON.stringify(F.supervision({ at: T0 + 2 * MIN }));
  assert.ok(!v.includes(c.id) && !v.includes("codeHash") && !v.includes(c.code));
  assert.ok(v.includes("203.0.113.…"), "adresse IP tronquée");
});

test("5 essais au plus, puis demande fermée", () => {
  const c = F.startChallenge({ at: T0 + 10 * MIN });
  for (let i = 1; i <= 4; i++) assert.throws(() => F.verifyChallenge(c.id, "AAAA-AAAA-AAAA-AAAA", { at: T0 + 10 * MIN }), { code: "CODE_INCORRECT" });
  assert.throws(() => F.verifyChallenge(c.id, "AAAA-AAAA-AAAA-AAAA", { at: T0 + 10 * MIN }), { code: "CODE_EXPIRE" });
  assert.throws(() => F.verifyChallenge(c.id, c.code, { at: T0 + 10 * MIN }), { code: "CODE_EXPIRE" }, "même le bon code est refusé");
});

test("expiration à 5 minutes", () => {
  const c = F.startChallenge({ at: T0 + 20 * MIN });
  assert.throws(() => F.verifyChallenge(c.id, c.code, { at: T0 + 25 * MIN }), { code: "CODE_EXPIRE" });
});

test("renvoi : 60 s d'attente, nouveau code, l'ancien est invalidé, les essais restent comptés", () => {
  const at = T0 + 30 * MIN;
  const c = F.startChallenge({ at });
  assert.throws(() => F.resendChallenge(c.id, { at: at + 30e3 }), { code: "ATTENDRE" });
  assert.throws(() => F.verifyChallenge(c.id, "AAAA-AAAA-AAAA-AAAA", { at: at + 40e3 }), { code: "CODE_INCORRECT" });
  const r = F.resendChallenge(c.id, { at: at + 61e3 });
  assert.notEqual(r.code, c.code);
  assert.equal(F.pendingState(c.id, { at: at + 62e3 }).attemptsLeft, 4);
  assert.throws(() => F.verifyChallenge(c.id, c.code, { at: at + 62e3 }), { code: "CODE_INCORRECT" }, "ancien code refusé");
  assert.equal(F.verifyChallenge(c.id, r.code, { at: at + 63e3 }), true);
});

test("une nouvelle connexion invalide la demande précédente ; l'annulation ferme la demande", () => {
  const at = T0 + 95 * MIN; // hors de l'heure des tests précédents (limite d'envois par heure)
  const a = F.startChallenge({ at });
  const b = F.startChallenge({ at: at + 1000 });
  assert.throws(() => F.verifyChallenge(a.id, a.code, { at: at + 2000 }), { code: "CODE_EXPIRE" });
  F.cancelChallenge("code.annule-reinitialisation", { at: at + 3000 });
  assert.throws(() => F.verifyChallenge(b.id, b.code, { at: at + 4000 }), { code: "CODE_EXPIRE" });
});

test("limite d'envois par heure", () => {
  const at = T0 + 3 * 3600e3;
  for (let i = 0; i < F.CODE_MAX_SENDS_PER_HOUR; i++) F.startChallenge({ at: at + i * 1000 });
  assert.throws(() => F.startChallenge({ at: at + 10e3 }), { code: "TROP_D_ENVOIS" });
});

test("secours SSH : exige une connexion commencée (mot de passe vérifié), remplace le code, journalisé", () => {
  const at = T0 + 6 * 3600e3;
  F.cancelChallenge("code.annule", { at });
  assert.throws(() => F.rescueCode({ at: at + 1000 }), { code: "AUCUNE_DEMANDE" });
  const c = F.startChallenge({ at: at + 2000 });
  const r = F.rescueCode({ at: at + 3000 });
  assert.throws(() => F.verifyChallenge(c.id, c.code, { at: at + 4000 }), { code: "CODE_INCORRECT" });
  assert.equal(F.verifyChallenge(c.id, r.code, { at: at + 5000 }), true);
  assert.ok(F.supervision({ at: at + 6000 }).log.some((e) => e.type === "code.secours"));
  assert.match(read("scripts/admin-secours-code.mjs"), /rescueCode/);
});

test("cookie de demande : signé, infalsifiable, borné dans le temps", () => {
  const tok = F.pendingToken("identifiant-de-test", T0);
  assert.equal(F.readPendingToken(tok, { at: T0 }), "identifiant-de-test");
  const [p, s] = tok.split(".");
  const forged = Buffer.from(JSON.stringify({ id: "autre", exp: T0 + 1e9 })).toString("base64url");
  assert.equal(F.readPendingToken(`${forged}.${s}`, { at: T0 }), null);
  assert.equal(F.readPendingToken(`${p}.${"0".repeat(64)}`, { at: T0 }), null);
  assert.equal(F.readPendingToken(tok, { at: T0 + 2 * 3600e3 }), null);
});

test("le mot de passe seul n'ouvre aucune session Admin", () => {
  const step1 = read("src/app/api/admin/login/route.js");
  assert.doesNotMatch(step1, /signSession|COOKIE_NAME/, "aucune session à l'étape du mot de passe");
  assert.match(step1, /startChallenge/);
  const reponse = step1.slice(step1.indexOf("NextResponse.json({\n    ok: true"), step1.indexOf("response.cookies.set(PENDING_COOKIE"));
  assert.ok(reponse.length > 20);
  assert.doesNotMatch(reponse, /challenge\.code|challenge\.id/, "ni le code ni l'identifiant de demande dans la réponse");
  const step2 = read("src/app/api/admin/login/code/route.js");
  assert.match(step2, /verifyChallenge\([\s\S]*signSession\(\)/, "session créée seulement après le code");
  assert.match(read("src/app/api/admin/reset-password/confirm/route.js"), /cancelChallenge/);
  assert.match(read("src/proxy.js"), /"\/api\/admin\/login\/code"/, "le proxy ne réécrit pas le cookie posé par la vérification");
});

test("aucun moyen de désactiver le code ; vue de supervision en lecture seule", () => {
  const all = ["src/app/admin/securite/page.jsx", "src/lib/security/supervision.mjs", "src/lib/admin-2fa.mjs"].map(read).join("\n");
  assert.doesNotMatch(all, /ADMIN_2FA_DISABLED|disable2fa|desactiver\(|<button/i);
  assert.ok(existsSync(new URL("../../src/app/admin/securite/page.jsx", import.meta.url)));
});

test("courriel de vérification : objet V9.2 en six langues, 5 minutes, versions HTML et texte", async () => {
  const { codeMail } = await import("../../src/lib/accounts/mail.mjs");
  const subjects = {};
  for (const l of ["fr", "en", "ar", "zh", "ja", "ko"]) {
    const m = codeMail({ lang: l, code: "ABCD-EFGH-JKLM-NPQR" }, "https://www.mayalabdel.com");
    subjects[l] = m.subject;
    assert.ok(m.subject.startsWith("Maya l’abdel® — "), l);
    assert.ok(m.html.includes("ABCD-EFGH-JKLM-NPQR") && m.text.includes("ABCD-EFGH-JKLM-NPQR"), l);
    assert.match(m.text, /5/, l);
  }
  assert.equal(subjects.fr, "Maya l’abdel® — Vérification de votre identité");
});

test("tous les comptes : même règle (5 minutes, 5 essais, 60 s)", async () => {
  const A = await import("../../src/lib/accounts/accounts.mjs");
  assert.equal(A.CODE_TTL_MS, 5 * MIN);
  assert.equal(A.CODE_MAX_ATTEMPTS, 5);
  assert.equal(A.CODE_RESEND_MS, 60e3);
  assert.equal(F.CODE_TTL_MS, A.CODE_TTL_MS);
  const ui = read("src/components/client/EspaceIndividuel.jsx") + read("src/app/admin/login/page.jsx");
  assert.equal((ui.match(/<CodeInput/g) || []).length, 2, "même saisie en 4 cases pour l'Admin et les espaces");
});
