import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { isAdmin, sameOrigin, datasetOf } from "@/lib/gestion/http";
import { parseRecipients } from "@/lib/recipients";
import { runAction, readDocumentFile, GestionError } from "@/lib/gestion/service.mjs";
import { langOf, emailText, clientSpacePath, CLIENT_LANGS } from "@/lib/gestion/i18n.mjs";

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
const ALLOWED = /\.(pdf|png|jpe?g|webp|gif|txt|csv|docx?|xlsx?)$/i;

function esc(value) {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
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

function clientLink(origin, items, lang) {
  return `${origin}${clientSpacePath(lang)}${items.length === 1 ? `#code=${encodeURIComponent(items[0].reference)}` : ""}`;
}

function html({ message, items, origin, lang }) {
  const e = emailText(lang);
  const dir = CLIENT_LANGS.find((l) => l.code === lang)?.dir || "ltr";
  const align = dir === "rtl" ? "right" : "left";
  const rows = items.map((it) => `<tr>
    <td style="padding:9px 10px 9px 0;border-bottom:1px solid #eee1cf;vertical-align:top"><strong>${esc(it.varietyName)}</strong>${it.scientificName ? `<br><em style="color:#76552a">${esc(it.scientificName)}</em>` : ""}<br><span style="color:#76552a;font-size:13px">${esc(e.harvest(it.year, it.harvestNumber))}</span></td>
    <td dir="ltr" style="padding:9px 0;border-bottom:1px solid #eee1cf;font-family:monospace;font-size:17px;vertical-align:top;text-align:${align}"><strong>${esc(it.reference)}</strong></td></tr>`).join("");
  return `<!doctype html><html lang="${lang}" dir="${dir}"><body style="margin:0;background:#ffffff;color:#111111;font-family:Georgia,serif"><div style="max-width:680px;margin:0 auto;padding:38px 30px;border:1px solid #d6b07a;background:#ffffff">
<div style="color:#b76600;font-size:20px;letter-spacing:.2em">MAYA L’ABDEL®</div><div style="margin:5px 0 30px;color:#76552a;font-size:11px;letter-spacing:.28em">LUXURY HONEY · REUNION ISLAND</div>
${message ? `<p style="font-size:16px;line-height:1.7;white-space:pre-wrap">${esc(message)}</p>` : ""}
<table role="presentation" dir="${dir}" style="width:100%;border-collapse:collapse;font-size:15px;margin-top:18px"><tr><th style="text-align:${align};color:#76552a;font-weight:400;padding-bottom:6px">${esc(e.honey)}</th><th style="text-align:${align};color:#76552a;font-weight:400;padding-bottom:6px">${esc(e.code)}</th></tr>${rows}</table>
<p style="margin:28px 0 10px;text-align:center"><a href="${esc(clientLink(origin, items, lang))}" style="display:inline-block;padding:12px 20px;border:1px solid #fe9100;color:#8a4e00;text-decoration:none">${esc(e.button)}</a></p>
<p style="font-size:13px;color:#665a4d;text-align:center">${esc(e.note)}</p>
<div style="margin-top:32px;padding-top:18px;border-top:1px solid #dec9aa;color:#665a4d;text-align:center;font-size:11px;letter-spacing:.12em">Maya l’abdel® · Luxury Honey · Reunion Island</div></div></body></html>`;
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
  const { valid, invalid } = parseRecipients(String(p.to || ""));
  if (invalid.length || valid.length !== 1) return NextResponse.json({ error: "Saisissez une seule adresse e-mail valide." }, { status: 422 });
  const to = valid[0];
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
    for (const f of form.getAll("files").slice(0, 10)) {
      if (!(f instanceof File) || !f.size) continue;
      if (!ALLOWED.test(f.name)) return NextResponse.json({ error: `Type de fichier refusé : ${f.name}` }, { status: 422 });
      const buf = Buffer.from(await f.arrayBuffer());
      size += buf.length;
      attachments.push({ filename: f.name.slice(0, 120), content: buf });
    }
  } catch (error) {
    return NextResponse.json({ error: error instanceof GestionError ? error.message : "Pièce jointe illisible." }, { status: 422 });
  }
  if (size > MAX_ATTACH) return NextResponse.json({ error: "Pièces jointes trop lourdes (15 Mo au total)." }, { status: 422 });

  let prepared;
  try {
    prepared = await runAction(dataset, "maya-admin", "mailPrepare", { instanceIds: p.instanceIds, newAccessCode: false });
  } catch (error) {
    const status = error instanceof GestionError ? error.status : 500;
    return NextResponse.json({ error: error instanceof GestionError ? error.message : "Erreur interne." }, { status });
  }
  const origin = String(process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "") || new URL(request.url).origin;
  const items = prepared.items;
  const e = emailText(lang);
  const sep = lang === "fr" ? " : " : ": ";
  const text = `${message}\n\n${items.map((it) => e.line(it.varietyName, it.year, it.harvestNumber, it.reference)).join("\n")}\n\n${e.space}${sep}${clientLink(origin, items, lang)}`;
  try {
    await transporter().sendMail({ from: `"Maya l'abdel®" <${process.env.SMTP_USER}>`, to, subject, html: html({ message, items, origin, lang }), text, attachments });
  } catch (error) {
    console.error("[gestion-mail] échec d'envoi :", error?.code || error?.message);
    await runAction(dataset, "maya-admin", "mailFinalize", { items, ok: false, to, error: String(error?.code || "échec SMTP") }).catch(() => {});
    return NextResponse.json({ error: "L’e-mail n’a pas pu être envoyé. Aucun code n’a été modifié." }, { status: 502 });
  }
  await runAction(dataset, "maya-admin", "mailFinalize", { items, ok: true, to, markDistributed: Boolean(p.markDistributed) });
  return NextResponse.json({ ok: true, sent: items.length, to, withAccessCode: true, lang });
}
