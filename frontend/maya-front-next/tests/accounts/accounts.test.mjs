// V9-05 — comptes individuels : données fictives, base temporaire, aucune messagerie réelle.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tmp = mkdtempSync(join(tmpdir(), "maya-v905-"));
process.env.GESTION_DATA_DIR = join(tmp, "data");
process.env.GESTION_CODE_SECRET = "test-secret";
delete process.env.COMMERCE_DB_PATH;
for (const k of ["SMTP_HOST", "SMTP_USER", "SMTP_PASS"]) delete process.env[k];

const { openCommerceDb, commerceDbPath } = await import("../../src/lib/commerce/db.mjs");
const A = await import("../../src/lib/accounts/accounts.mjs");
const { portalView, portalAction } = await import("../../src/lib/accounts/portal.mjs");
const { createActor, createClient } = await import("../../src/lib/commerce/orders.mjs");
const { codeMail, linkMail, accessLink } = await import("../../src/lib/accounts/mail.mjs");
const service = await import("../../src/lib/commerce/service.mjs");
const { TEXTES } = await import("../../src/components/client/espaceTextes.mjs");

const ADMIN = { role: "admin", id: "admin-test" };
const PW = "Ruche-Tronc-Fictive-42";
const db = openCommerceDb();
const refuse = (code) => (e) => e.code === code;

const col1 = createActor(db, ADMIN, { kind: "collaborateur", lastName: "Un", email: "un@example.test", lang: "ja" });
const col2 = createActor(db, ADMIN, { kind: "collaborateur", lastName: "Deux", email: "deux@example.test" });
const part = createActor(db, ADMIN, { kind: "partenaire", lastName: "Trois", email: "trois@example.test" });
const cli1 = createClient(db, ADMIN, { category: "collaborateur", ownerActorId: col1, lastName: "Client-Un", email: "c1@example.test", country: "JP" });
const cli2 = createClient(db, ADMIN, { category: "collaborateur", ownerActorId: col2, lastName: "Client-Deux", email: "c2@example.test" });

async function activate(role, subjectId) {
  const inv = A.inviteAccount(db, ADMIN, { role, subjectId });
  await A.setPasswordWithToken(db, inv.token, PW);
  return inv;
}
async function login(email, role, at = Date.now()) {
  const r = await A.startLogin(db, { email, password: PW, role }, { at });
  return A.finishLogin(db, { challengeId: r.challengeId, code: r.send.code }, { at }).session;
}

test("espaces fermés par défaut ; ouverture refusée sans messagerie ; invitation refusée tant qu'ils sont fermés", async () => {
  assert.equal(A.spacesOpen(db), false);
  await assert.rejects(service.action("accounts.open", ADMIN, { value: true }), refuse("EMAIL_NON_CONFIGURE"));
  await assert.rejects(service.action("account.invite", ADMIN, { role: "client", subjectId: cli1 }), refuse("ESPACES_FERMES"));
  for (const a of ["account.invite", "account.block", "accounts.open"]) assert.ok(service.STEP_UP_ACTIONS.has(a), `${a} : mot de passe redemandé`);
  A.setSpacesOpen(db, ADMIN, true);
  assert.throws(() => A.setSpacesOpen(db, { role: "collaborateur", id: col1 }, true), refuse("INTERDIT"));
});

test("invitation non envoyée : le lien est annulé", async () => {
  await assert.rejects(service.action("account.invite", ADMIN, { role: "partenaire", subjectId: part }, { origin: "http://localhost" }), refuse("ENVOI_IMPOSSIBLE"));
  assert.equal(db.prepare("SELECT COUNT(*) n FROM account_tokens WHERE used_at IS NULL").get().n, 0);
});

test("activation : lien à usage unique, remplacé par une nouvelle invitation, expirant ; rôle contrôlé", async () => {
  assert.throws(() => A.inviteAccount(db, { role: "client", id: cli1 }, { role: "client", subjectId: cli1 }), refuse("INTERDIT"));
  assert.throws(() => A.inviteAccount(db, ADMIN, { role: "partenaire", subjectId: col1 }), refuse("TITULAIRE_INCONNU"));
  const old = A.inviteAccount(db, ADMIN, { role: "collaborateur", subjectId: col1 });
  const inv = A.inviteAccount(db, ADMIN, { role: "collaborateur", subjectId: col1 });
  await assert.rejects(A.setPasswordWithToken(db, old.token, PW), refuse("LIEN_INVALIDE"));
  await assert.rejects(A.setPasswordWithToken(db, inv.token, PW, { at: Date.now() + A.ACTIVATION_TTL_MS + 1000 }), refuse("LIEN_INVALIDE"));
  await assert.rejects(A.setPasswordWithToken(db, inv.token, "court"), refuse("MOT_DE_PASSE_FAIBLE"));
  const r = await Promise.allSettled([A.setPasswordWithToken(db, inv.token, PW), A.setPasswordWithToken(db, inv.token, PW)]);
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1, "double envoi : un seul réussit");
  assert.throws(() => A.inviteAccount(db, ADMIN, { role: "collaborateur", subjectId: col1 }), refuse("COMPTE_ACTIF"));
  await activate("collaborateur", col2); await activate("partenaire", part); await activate("client", cli1); await activate("client", cli2);
});

test("code XXXX-XXXX-XXXX-XXXX : usage unique, expiration, cinq essais, renvoi invalidant l'ancien", async () => {
  const r = await A.startLogin(db, { email: "UN@example.test ", password: PW, role: "collaborateur" });
  assert.match(r.send.code, /^[A-Z0-9]{4}(-[A-Z0-9]{4}){3}$/);
  assert.equal(r.masked.includes("example"), false);
  assert.throws(() => A.resendCode(db, r.challengeId), refuse("ATTENDRE"));
  const later = Date.now() + A.CODE_RESEND_MS + 1;
  const r2 = A.resendCode(db, r.challengeId, { at: later });
  assert.throws(() => A.finishLogin(db, { challengeId: r.challengeId, code: r.send.code }, { at: later }), refuse("CODE_INCORRECT"));
  assert.throws(() => A.finishLogin(db, { challengeId: r.challengeId, code: r2.send.code }, { at: later + A.CODE_TTL_MS + 1 }), refuse("CODE_EXPIRE"));
  assert.ok(A.finishLogin(db, { challengeId: r.challengeId, code: r2.send.code.toLowerCase().replaceAll("-", " ") }, { at: later }).session);
  assert.throws(() => A.finishLogin(db, { challengeId: r.challengeId, code: r2.send.code }, { at: later }), refuse("CODE_EXPIRE"), "déjà consommé");

  const b = await A.startLogin(db, { email: "deux@example.test", password: PW, role: "collaborateur" });
  for (let i = 1; i < A.CODE_MAX_ATTEMPTS; i++) assert.throws(() => A.finishLogin(db, { challengeId: b.challengeId, code: "0" }), refuse("CODE_INCORRECT"));
  assert.throws(() => A.finishLogin(db, { challengeId: b.challengeId, code: "0" }), refuse("CODE_EXPIRE"));
  assert.throws(() => A.finishLogin(db, { challengeId: b.challengeId, code: b.send.code }), refuse("CODE_EXPIRE"), "bon code refusé après cinq essais");
});

test("limite d'envois : cinq codes par heure et par compte", async () => {
  const at = Date.now() + 10 * 3600e3;
  for (let i = 0; i < A.CODE_MAX_SENDS_PER_HOUR; i++) await A.startLogin(db, { email: "trois@example.test", password: PW, role: "partenaire" }, { at: at + i });
  await assert.rejects(A.startLogin(db, { email: "trois@example.test", password: PW, role: "partenaire" }, { at: at + 10 }), refuse("TROP_D_ENVOIS"));
});

test("mauvais identifiants : même réponse ; verrouillage temporaire après cinq échecs ; page du mauvais rôle refusée", async () => {
  const wrong = (email, role = "client", password = "x") => assert.rejects(A.startLogin(db, { email, password, role }), refuse("IDENTIFIANTS"));
  await wrong("inconnu@example.test"); await wrong("c2@example.test", "collaborateur", PW);
  await wrong("trois@example.test", "collaborateur", PW); await wrong("deux@example.test", "partenaire", PW);
  for (let i = 0; i < A.LOCK_AFTER; i++) await wrong("c2@example.test");
  await wrong("c2@example.test", "client", PW);
  assert.ok(await login("c2@example.test", "client", Date.now() + A.LOCK_MS + 1000), "rouvert après le délai");
});

test("sessions multiples indépendantes ; inactivité, durée maximale, déconnexion, blocage, fermeture des espaces", async () => {
  const s1 = await login("c1@example.test", "client"), s2 = await login("c1@example.test", "client");
  const c = await login("deux@example.test", "collaborateur");
  for (const s of [s1, s2, c]) assert.ok(A.readSession(db, s));
  assert.equal(A.readSession(db, "faux"), null);
  assert.equal(A.readSession(db, s1, { at: Date.now() + A.SESSION_IDLE_MS + 1000 }), null);
  A.logout(db, s1);
  assert.equal(A.readSession(db, s1), null); assert.ok(A.readSession(db, s2));
  const acc = A.listAccounts(db, ADMIN).find((x) => x.email === "c1@example.test");
  A.blockAccount(db, ADMIN, acc.id, true);
  assert.equal(A.readSession(db, s2), null); assert.ok(A.readSession(db, c), "les autres comptes ne sont pas touchés");
  await assert.rejects(login("c1@example.test", "client"), refuse("IDENTIFIANTS"));
  A.blockAccount(db, ADMIN, acc.id, false);
  db.prepare("UPDATE actors SET status = 'suspendu' WHERE id = ?").run(col2);
  assert.equal(A.readSession(db, c), null, "fiche suspendue : session sans effet");
  db.prepare("UPDATE actors SET status = 'actif' WHERE id = ?").run(col2);
  let at = Date.now(); const long = await login("c1@example.test", "client", at); const end = at + A.SESSION_MAX_MS;
  while ((at += 20 * 60e3) < end) assert.ok(A.readSession(db, long, { at }));
  assert.equal(A.readSession(db, long, { at }), null, "12 h au plus, même actif");
  A.setSpacesOpen(db, ADMIN, false);
  assert.equal(A.readSession(db, c), null);
  A.setSpacesOpen(db, ADMIN, true);
  assert.equal(A.readSession(db, c), null, "la réouverture ne ressuscite pas les sessions");
});

test("récupération : réponse identique pour une adresse inconnue ; ferme les sessions ; impossible pour un compte bloqué", async () => {
  assert.deepEqual(A.startRecovery(db, "inconnu@example.test"), { send: null });
  const s = await login("c1@example.test", "client");
  const { send } = A.startRecovery(db, "c1@example.test");
  await A.setPasswordWithToken(db, send.token, `${PW}-bis`);
  assert.equal(A.readSession(db, s), null);
  await assert.rejects(A.startLogin(db, { email: "c1@example.test", password: PW, role: "client" }), refuse("IDENTIFIANTS"));
  const again = A.startRecovery(db, "c1@example.test").send;
  const acc = A.listAccounts(db, ADMIN).find((x) => x.email === "c1@example.test");
  A.blockAccount(db, ADMIN, acc.id, true);
  await assert.rejects(A.setPasswordWithToken(db, again.token, PW), refuse("LIEN_INVALIDE"));
  assert.equal(A.startRecovery(db, "c1@example.test").send, null);
  A.blockAccount(db, ADMIN, acc.id, false);
});

test("portefeuilles étanches et moindre privilège", () => {
  const un = { role: "collaborateur", id: col1 }, deux = { role: "collaborateur", id: col2 }, tr = { role: "partenaire", id: part }, client = { role: "client", id: cli1 };
  const voir = (who) => portalView(db, { who, holder: { last_name: "T" }, email: "t@example.test" });
  assert.deepEqual(voir(un).clients.map((c) => c.id), [cli1]);
  assert.deepEqual(voir(deux).clients.map((c) => c.id), [cli2]);
  assert.deepEqual(voir(tr).clients, []);
  assert.equal(voir(client).clients, null);
  portalAction(db, un, "demande", { clientId: cli1, varietyKey: "v", qty: "3" });
  assert.equal(voir(un).requests.length, 1); assert.equal(voir(client).requests.length, 1); assert.equal(voir(deux).requests.length, 0);
  assert.throws(() => portalAction(db, deux, "demande", { clientId: cli1, varietyKey: "v", qty: "3" }), refuse("INTERDIT"));
  // V9.2 (16/12) : le client d'un collaborateur ne consulte que les fiches produits et analyses : aucune opération.
  assert.throws(() => portalAction(db, client, "prereservation", { clientId: cli2, varietyKey: "v", qty: "1" }), refuse("INTERDIT"));
  assert.equal(voir(deux).requests.length, 0, "un client n'agit que pour lui-même");
  assert.throws(() => portalAction(db, client, "client.creer", { lastName: "X" }), refuse("INTERDIT"));
  const n = portalAction(db, un, "client.creer", { lastName: "Nouveau", ownerActorId: col2, category: "vip" }).id;
  assert.deepEqual({ ...db.prepare("SELECT category, owner_actor_id FROM clients WHERE id = ?").get(n) }, { category: "collaborateur", owner_actor_id: col1 });
  for (const op of ["reserver", "instructions", "virement"]) assert.throws(() => portalAction(db, un, op, {}), refuse("OPERATIONS_FERMEES"));
  for (const op of ["stock.correct", "payment.confirm", "shipment.create", "toString"]) assert.throws(() => portalAction(db, un, op, {}), refuse("ACTION_INCONNUE"));
  assert.throws(() => service.view("comptes", un), refuse("INTERDIT"));
});

test("aucun secret en clair dans la base ni dans le journal", async () => {
  const r = await A.startLogin(db, { email: "un@example.test", password: PW, role: "collaborateur" }, { at: Date.now() + 5 * 3600e3 });
  const s = A.finishLogin(db, { challengeId: r.challengeId, code: r.send.code }, { at: Date.now() + 5 * 3600e3 }).session;
  const inv = A.startRecovery(db, "un@example.test").send;
  db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  const raw = readFileSync(commerceDbPath(), "latin1");
  for (const secret of [PW, r.send.code, r.send.code.replaceAll("-", ""), s, inv.token]) assert.equal(raw.includes(secret), false);
  assert.ok(db.prepare("SELECT COUNT(*) n FROM audit WHERE action LIKE 'compte.%'").get().n > 5);
});

test("six langues complètes ; jeton placé dans le fragment, code absent de l'objet", () => {
  const keys = (o) => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v).map((x) => `${k}.${x}`) : [k])).sort();
  for (const lang of ["fr", "en", "ar", "zh", "ja", "ko"]) {
    assert.deepEqual(keys(TEXTES[lang]), keys(TEXTES.fr), lang);
    const m = codeMail({ lang, code: "AB12-CD34-EF56-GH78" }, "https://exemple.test");
    assert.ok(m.html.includes("AB12-CD34-EF56-GH78") && !m.subject.includes("AB12"));
    for (const kind of ["activation", "recuperation"]) for (const v of Object.values(linkMail({ lang, role: "client", token: "jeton", kind }, "https://exemple.test"))) assert.equal(v.includes("undefined"), false);
    const u = new URL(accessLink({ lang, role: "client", token: "jeton", kind: "activation" }, "https://exemple.test"));
    assert.equal(u.hash, "#activation=jeton"); assert.equal(u.search, ""); assert.equal(u.pathname, `${lang === "fr" ? "" : `/${lang}`}/acces-espace-client`);
    assert.ok(accessLink({ lang, role: "partenaire", token: "j", kind: "activation" }, "https://exemple.test").includes("/acces-partenaire#"));
  }
});
