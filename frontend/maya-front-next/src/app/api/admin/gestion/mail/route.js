import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { isAdmin, sameOrigin, datasetOf } from "@/lib/gestion/http";
import { parseRecipients } from "@/lib/recipients";
import { checkFile } from "@/lib/gestion/fileCheck.mjs";
import { runAction, readDocumentFile, GestionError } from "@/lib/gestion/service.mjs";
import { langOf, emailText, clientSpacePath, CLIENT_LANGS } from "@/lib/gestion/i18n.mjs";
import { luxuryEmail, luxuryTitle, luxuryText, luxuryButton, esc, FONT, GOLD, GOLD_LIGHT, CREAM, MUTED, LINE, mailOrigin } from "@/lib/email/luxury";

// Envoi par e-mail d'une sélection de codes d'un miel (modale « Voir » de
// /admin/gestion) : codes produit (le client les saisit dans l'espace client
// /client/informations-gestion), documents Eurofins et pièces jointes libres.
// Un envoi réussi ouvre l'accès client des codes envoyés.
// GO I18N (06/12) : tout l'e-mail (gabarit, tableau, bouton, mentions, lien
// vers l'espace client) suit la langue choisie par les ronds drapeaux de la
// modale ; l'objet et le message sont pré-remplis dans cette langue.
//
// Ordre sûr : 1) préparation (nouveaux codes créés, anciens encore actifs),
// 2) envoi SMTP, 3) finalisation : succès -> anciens codes révoqués ;
// échec -> nouveaux codes révoqués. Le client n'est jamais privé d'accès.

const MAX_ATTACH = 15 * 1024 * 1024;
// V5 §19 : extensions autorisées ; le contenu réel est vérifié par sa signature (fileCheck).
const ALLOWED = ["pdf", "png", "jpg", "jpeg", "webp", "gif", "txt", "csv", "doc", "docx", "xls", "xlsx"];

// Raison d'un refus SMTP, lisible par l'administrateur (code et réponse du serveur, jamais d'identifiant).
function smtpReason(error) {
  if (error?.responseCode) return `${error.responseCode} ${String(error.response || "").replace(/\s+/g, " ").slice(0, 160)}`.trim();
  const code = String(error?.code || "");
  return { EAUTH: "authentification SMTP refusée (configuration du serveur)", ECONNECTION: "connexion au serveur SMTP impossible", ESOCKET: "connexion au serveur SMTP impossible (réseau ou TLS)", EDNS: "serveur SMTP introuvable (DNS)", ETIMEDOUT: "délai dépassé avec le serveur SMTP", EENVELOPE: "adresse refusée par le serveur SMTP", EMESSAGE: "message refusé" }[code] || code || "échec SMTP";
}


function transporter() {
  if (!globalThis.__mayaGestionMail) {
    globalThis.__mayaGestionMail = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || "587", 10),
      secure: process.env.SMTP_SECURE === "true",
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 30000,
    });
  }
  return globalThis.__mayaGestionMail;
}

// Le lien ouvre l'espace client ; le destinataire y saisit lui-meme son code
// (le code ne figure jamais dans l'adresse).
function clientLink(origin, items, lang) {
  return `${origin}${clientSpacePath(lang)}`;
}

function html({ message, items, origin, lang }) {
  // Gabarit « comme le site » (06/12) : fond noir, logo, Cormorant, or.
  const e = emailText(lang);
  const dir = CLIENT_LANGS.find((l) => l.code === lang)?.dir || "ltr";
  const align = dir === "rtl" ? "right" : "left";
  const rows = items.map((it) => `<tr>
    <td style="padding:14px 12px 14px 0;border-bottom:1px solid ${LINE};vertical-align:top;text-align:${align};font-family:${FONT}"><span style="font-size:18px;letter-spacing:.04em;color:${CREAM}">${esc(it.varietyName)}</span>${it.scientificName ? `<br><em style="font-size:15px;color:${MUTED}">${esc(it.scientificName)}</em>` : ""}<br><span style="font-style:italic;font-size:14px;color:${GOLD}">${esc(e.harvest(it.year, it.harvestNumber))}</span></td>
    <td dir="ltr" style="padding:14px 0;border-bottom:1px solid ${LINE};vertical-align:top;text-align:${dir === "rtl" ? "left" : "right"};font-family:${FONT};font-size:19px;letter-spacing:.08em;font-variant-numeric:lining-nums tabular-nums;font-feature-settings:"lnum" 1,"tnum" 1;color:${GOLD_LIGHT};white-space:nowrap">${esc(it.reference)}</td></tr>`).join("");
  const content = luxuryTitle(e.title)
    + (message ? luxuryText(message, { align }) : "")
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" dir="${dir}" style="border-collapse:collapse;margin-top:8px"><tr><th style="text-align:${align};padding:0 0 8px;font-family:${FONT};font-weight:400;font-size:12px;letter-spacing:.24em;text-transform:uppercase;color:${GOLD}">${esc(e.honey)}</th><th style="text-align:${dir === "rtl" ? "left" : "right"};padding:0 0 8px;font-family:${FONT};font-weight:400;font-size:12px;letter-spacing:.24em;text-transform:uppercase;color:${GOLD}">${esc(e.code)}</th></tr>${rows}</table>`
    + luxuryButton(clientLink(origin, items, lang), e.button)
    + luxuryText(e.note, { size: 15 })
    + luxuryText(e.validity, { size: 15 });
  return luxuryEmail({ lang, dir, origin, content, preheader: e.validity });
}

export async function POST(request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origine refusée" }, { status: 403 });
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return NextResponse.json({ error: "Le service d’envoi d’e-mails n’est pas configuré sur ce serveur (SMTP)." }, { status: 503 });
  }
  const form = await request.formData();
  const dataset = datasetOf(form.get("dataset"));
  let p;
  try { p = JSON.parse(String(form.get("payload") || "{}")); } catch { return NextResponse.json({ error: "Requête invalide" }, { status: 400 }); }
  // Un ou plusieurs destinataires (20 au plus). « perRecipient » : un code
  // différent par client, dans l'ordre ; sinon chacun reçoit les codes choisis.
  const { valid, invalid } = parseRecipients(String(p.to || ""));
  if (invalid.length) return NextResponse.json({ error: `Adresse(s) invalide(s) : ${invalid.slice(0, 5).join(", ")}` }, { status: 422 });
  if (!valid.length) return NextResponse.json({ error: "Saisissez au moins une adresse e-mail valide." }, { status: 422 });
  if (valid.length > 20) return NextResponse.json({ error: "20 destinataires au maximum par envoi." }, { status: 422 });
  const ids = Array.isArray(p.instanceIds) ? p.instanceIds.map(String) : [];
  const perRecipient = Boolean(p.perRecipient) && valid.length > 1;
  if (perRecipient && ids.length < valid.length) return NextResponse.json({ error: `Un code par client : choisissez au moins ${valid.length} codes.` }, { status: 422 });
  const lang = langOf(p.lang);
  const subject = String(p.subject || "").trim().slice(0, 200) || emailText(lang).defaultSubject;
  const message = String(p.message || "").slice(0, 5000);

  // Pièces jointes : documents Eurofins choisis + fichiers libres.
  const attachments = [];
  let size = 0;
  try {
    for (const id of (Array.isArray(p.documentIds) ? p.documentIds : []).slice(0, 20)) {
      const d = readDocumentFile(dataset, String(id));
      size += d.buffer.length;
      attachments.push({ filename: `${d.title.replace(/[^\w\- àâçéèêëîïôûùüÿ]/gi, "").slice(0, 80) || "analyse"}.pdf`, content: d.buffer, contentType: "application/pdf" });
    }
    const files = form.getAll("files");
    if (files.length > 20) return NextResponse.json({ error: "20 pièces jointes au maximum." }, { status: 422 });
    for (const f of files) {
      if (!(f instanceof File) || !f.size) continue;
      if (size + f.size > MAX_ATTACH) return NextResponse.json({ error: "Pièces jointes trop lourdes (15 Mo au total)." }, { status: 422 });
      const buf = Buffer.from(await f.arrayBuffer());
      const chk = checkFile(f.name, buf, ALLOWED);
      if (!chk.ok) return NextResponse.json({ error: `Pièce jointe refusée — ${chk.name} : ${chk.reason}.` }, { status: 422 });
      size += buf.length;
      attachments.push({ filename: chk.name, content: buf });
    }
  } catch (error) {
    return NextResponse.json({ error: error instanceof GestionError ? error.message : "Pièce jointe illisible." }, { status: 422 });
  }
  if (size > MAX_ATTACH) return NextResponse.json({ error: "Pièces jointes trop lourdes (15 Mo au total)." }, { status: 422 });

  const origin = mailOrigin(request);
  const e = emailText(lang);
  const sep = lang === "fr" ? " : " : ": ";
  const results = [];
  for (let k = 0; k < valid.length; k++) {
    const to = valid[k];
    const instanceIds = perRecipient ? [ids[k]] : ids;
    let prepared;
    try {
      prepared = await runAction(dataset, "maya-admin", "mailPrepare", { instanceIds, newAccessCode: false });
    } catch (error) {
      const status = error instanceof GestionError ? error.status : 500;
      return NextResponse.json({ error: error instanceof GestionError ? error.message : "Erreur interne.", results }, { status });
    }
    const items = prepared.items;
    const text = `${message}\n\n${items.map((it) => e.line(it.varietyName, it.year, it.harvestNumber, it.reference)).join("\n")}\n\n${e.space}${sep}${clientLink(origin, items, lang)}`;
    try {
      await transporter().sendMail({ from: `"Maya l'abdel®" <${process.env.SMTP_USER}>`, to, subject, html: html({ message, items, origin, lang }), text, attachments });
      await runAction(dataset, "maya-admin", "mailFinalize", { items, ok: true, to, markDistributed: Boolean(p.markDistributed) });
      results.push({ to, ok: true, codes: items.map((it) => it.reference) });
    } catch (error) {
      const reason = smtpReason(error);
      console.error("[gestion-mail] échec d'envoi :", error?.code || "", error?.responseCode || "");
      await runAction(dataset, "maya-admin", "mailFinalize", { items, ok: false, to, error: reason.slice(0, 200) }).catch(() => {});
      results.push({ to, ok: false, reason, codes: items.map((it) => it.reference) });
    }
  }
  const sent = results.filter((r) => r.ok).length;
  if (sent) await runAction(dataset, "maya-admin", "markClientSpaceSent", { count: sent }).catch(() => {});
  if (!sent) return NextResponse.json({ error: `L’e-mail n’a pas pu être envoyé (${results.map((r) => `${r.to} : ${r.reason}`).join(" ; ").slice(0, 400)}). Aucun code n’a été modifié.`, results }, { status: 502 });
  return NextResponse.json({ ok: true, sent, failed: results.length - sent, results, to: valid.join(", "), withAccessCode: true, lang });
}
