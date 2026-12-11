// SEC-00 — nodemailer 10 : construction des messages identique à l'usage du site
// (HTML, expéditeur avec ®, pièces jointes en mémoire), sans aucun envoi réel (transport flux).
import { test } from "node:test";
import assert from "node:assert/strict";
import nodemailer from "nodemailer";

test("SEC-00 — nodemailer 10 construit les e-mails du site sans envoi réel", async () => {
  const t = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "unix" });
  const info = await t.sendMail({
    from: `"Maya l'abdel®" <expediteur@example.invalid>`,
    to: "destinataire@example.invalid",
    subject: "Maya l'abdel — Votre code de sécurité",
    html: "<p>Bonjour — 日本語 — العربية</p>",
    attachments: [{ filename: "analyse.pdf", content: Buffer.from("%PDF-1.4 fictif"), contentType: "application/pdf" }],
  });
  const raw = info.message.toString();
  assert.match(raw, /Content-Type: application\/pdf/);
  assert.match(raw, /filename=analyse\.pdf/);
  assert.match(raw, /=\?UTF-8\?/, "en-têtes encodés (accents, ®)");
  assert.equal(info.envelope.to[0], "destinataire@example.invalid");
});

test("SEC-00 — adresse piégée refusée ou neutralisée par l'analyseur d'adresses corrigé", async () => {
  const t = nodemailer.createTransport({ streamTransport: true, buffer: true });
  const info = await t.sendMail({ from: "a@example.invalid", to: '"x;y@evil.invalid" <ok@example.invalid>', text: "x" });
  assert.deepEqual(info.envelope.to, ["ok@example.invalid"], "seule l'adresse réelle est destinataire");
});
