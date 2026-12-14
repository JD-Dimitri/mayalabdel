import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { appendFileSync, mkdirSync } from "fs";
import { join } from "path";
import { hit, clientIp } from "@/lib/rateLimit";
import { parseAssistance, MOTIF_LABELS_FR, ORIGINE_LABELS_FR } from "@/lib/clientHelp";

const LANG_INFO = {
  fr: { flag: "🇫🇷", name: "Français",  dir: "ltr" },
  en: { flag: "🇬🇧", name: "English",   dir: "ltr" },
  ar: { flag: "🇸🇦", name: "العربية",   dir: "rtl" },
  ko: { flag: "🇰🇷", name: "한국어",    dir: "ltr" },
  zh: { flag: "🇨🇳", name: "中文",      dir: "ltr" },
  ja: { flag: "🇯🇵", name: "日本語",    dir: "ltr" },
};

function sanitize(value) {
  if (typeof value !== "string") return "";
  return value.trim().replace(/[\r\n]+/g, " ").slice(0, 2000);
}

// Le message garde ses paragraphes (préremplissage V9 §029) ; caractères de contrôle retirés.
function sanitizeMessage(value) {
  if (typeof value !== "string") return "";
  return value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").replace(/\n{4,}/g, "\n\n\n").trim().slice(0, 4000);
}

function buildHtmlBody({ profil, nom, prenom, email, contexte, message, lang = "fr", id, baseUrl, motif = "", origine = "", pays = "" }) {
  const esc = (s) =>
    String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\n/g, "<br>");

  const isNonFr = lang !== "fr";
  const li = LANG_INFO[lang] || { flag: "🌐", name: lang, dir: "ltr" };
  const receptionUrl = `${baseUrl}/reception-mails-correspondance-privee?id=${id}`;

  const langBadge = isNonFr ? `
    <div style="margin-bottom:22px;padding:10px 16px;border:1px solid rgba(217,163,95,0.25);background:rgba(217,163,95,0.05);">
      <p style="margin:0;font-size:13px;letter-spacing:.15em;text-transform:uppercase;color:rgba(244,199,124,0.80);">
        ${li.flag}&nbsp; Message en ${li.name}
      </p>
    </div>` : "";

  const actionBtn = `
    <div style="margin-top:32px;text-align:center;">
      <a href="${receptionUrl}"
        style="display:inline-block;padding:13px 40px;border:1px solid rgba(217,163,95,0.50);color:#f4c77c;text-decoration:none;font-family:Georgia,serif;font-size:11px;letter-spacing:.35em;text-transform:uppercase;background:rgba(217,163,95,0.06);">
        ${isNonFr ? `${li.flag}&nbsp; Voir traduit &amp; Répondre` : "Répondre"}
      </a>
    </div>`;

  const quickLinks = `
    <div style="margin-top:20px;text-align:center;">
      <a href="${baseUrl}" style="color:rgba(217,163,95,0.45);font-size:11px;letter-spacing:.22em;text-decoration:none;text-transform:uppercase;">Site</a>
      <span style="color:rgba(217,163,95,0.20);margin:0 8px;">·</span>
      <a href="${baseUrl}/admin" style="color:rgba(217,163,95,0.45);font-size:11px;letter-spacing:.22em;text-decoration:none;text-transform:uppercase;">Admin</a>
      <span style="color:rgba(217,163,95,0.20);margin:0 8px;">·</span>
      <a href="${baseUrl}/admin/gestion" style="color:rgba(217,163,95,0.45);font-size:11px;letter-spacing:.22em;text-decoration:none;text-transform:uppercase;">Gestion</a>
    </div>`;

  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:0;background:#0d0d0d;font-family:Georgia,serif;color:#e8dcc8;">
  <div style="max-width:600px;margin:0 auto;padding:40px 32px;border:1px solid #d9a35f33;">
    <h1 style="font-size:18px;letter-spacing:.2em;text-transform:uppercase;color:#d9a35f;margin:0 0 4px;">Maya l'abdel®</h1>
    <p style="font-size:11px;letter-spacing:.3em;text-transform:uppercase;color:#d9a35f66;margin:0 0 24px;">Correspondance confidentielle</p>
    ${langBadge}
    <table style="width:100%;border-collapse:collapse;font-size:14px;line-height:1.8;">
      <tr><td style="padding:6px 12px 6px 0;color:#d9a35f99;white-space:nowrap;vertical-align:top;">Profil</td><td style="padding:6px 0;color:#e8dcc8;">${esc(profil)}</td></tr>
      <tr><td style="padding:6px 12px 6px 0;color:#d9a35f99;vertical-align:top;">Prénom</td><td style="padding:6px 0;color:#e8dcc8;">${esc(prenom)}</td></tr>
      <tr><td style="padding:6px 12px 6px 0;color:#d9a35f99;vertical-align:top;">Nom</td><td style="padding:6px 0;color:#e8dcc8;">${esc(nom)}</td></tr>
      <tr><td style="padding:6px 12px 6px 0;color:#d9a35f99;vertical-align:top;">Email</td><td style="padding:6px 0;"><a href="mailto:${esc(email)}" style="color:#d9a35f;text-decoration:none;">${esc(email)}</a></td></tr>
      ${pays ? `<tr><td style="padding:6px 12px 6px 0;color:#d9a35f99;vertical-align:top;">Pays</td><td style="padding:6px 0;color:#e8dcc8;">${esc(pays)}</td></tr>` : ""}
      <tr><td style="padding:6px 12px 6px 0;color:#d9a35f99;vertical-align:top;">Langue</td><td style="padding:6px 0;color:#e8dcc8;">${esc(li.name)}</td></tr>
      ${motif ? `<tr><td style="padding:6px 12px 6px 0;color:#d9a35f99;vertical-align:top;">Motif</td><td style="padding:6px 0;color:#e8dcc8;">${esc(MOTIF_LABELS_FR[motif] || motif)}</td></tr>` : ""}
      ${origine ? `<tr><td style="padding:6px 12px 6px 0;color:#d9a35f99;vertical-align:top;">Espace d'origine</td><td style="padding:6px 0;color:#e8dcc8;">${esc(ORIGINE_LABELS_FR[origine] || origine)}</td></tr>` : ""}
      ${contexte ? `<tr><td style="padding:6px 12px 6px 0;color:#d9a35f99;vertical-align:top;">Contexte</td><td style="padding:6px 0;color:#e8dcc8;" dir="${li.dir}">${esc(contexte)}</td></tr>` : ""}
      <tr><td colspan="2" style="padding-top:20px;">
        <hr style="border:none;border-top:1px solid #d9a35f22;margin:0 0 16px;"/>
        <p style="margin:0 0 8px;color:#d9a35f99;font-size:12px;letter-spacing:.2em;text-transform:uppercase;">Message</p>
        <p style="margin:0;white-space:pre-wrap;color:#e8dcc8;line-height:1.7;" dir="${li.dir}">${esc(message)}</p>
      </td></tr>
    </table>
    ${actionBtn}
    <hr style="border:none;border-top:1px solid #d9a35f22;margin:28px 0 16px;"/>
    ${quickLinks}
    <p style="font-size:11px;color:#d9a35f44;text-align:center;letter-spacing:.15em;margin-top:16px;">Maya l'abdel® · Luxury Honey · Reunion Island</p>
  </div>
</body></html>`;
}

function createTransporter() {
  if (!process.env.SMTP_HOST) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || "587", 10),
    secure: process.env.SMTP_SECURE === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

function logEmailLocally(fields) {
  try {
    const dir = join(process.cwd(), "data");
    mkdirSync(dir, { recursive: true });
    const line = JSON.stringify({ date: new Date().toISOString(), ...fields }) + "\n";
    appendFileSync(join(dir, "sent-emails.log"), line, "utf8");
  } catch (e) {
    console.error("[contact] log local impossible :", e);
  }
}

function logEmailError(fields) {
  try {
    const dir = join(process.cwd(), "data");
    mkdirSync(dir, { recursive: true });
    const line = JSON.stringify({ date: new Date().toISOString(), ...fields }) + "\n";
    appendFileSync(join(dir, "email-errors.log"), line, "utf8");
  } catch (e) {
    console.error("[contact] log erreur impossible :", e);
  }
}

function generateId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export async function POST(request) {
  // SEC-00 (V6.5) : 5 messages par IP et par heure.
  const limited = hit(`contact:${clientIp(request)}`, { limit: 5, windowMs: 60 * 60 * 1000 });
  if (!limited.allowed) {
    return NextResponse.json({ error: "Trop de messages envoyés. Réessayez plus tard." }, { status: 429, headers: { "Retry-After": String(limited.retryAfterSec || 60) } });
  }
  let formData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }

  const get = (key) => sanitize(formData.get(key) || "");

  if (get("company") !== "") return NextResponse.json({ ok: true });

  const profil   = get("profil");
  const nom      = get("nom");
  const prenom   = get("prenom");
  const email    = get("email");
  const contexte = get("contexte");
  const message  = sanitizeMessage(formData.get("message") || "");
  const langRaw  = get("lang") || "fr";
  const lang     = LANG_INFO[langRaw] ? langRaw : "fr";
  const pays     = get("pays").slice(0, 80);
  // Objet facultatif, liste fermée (cadre « Code déjà utilisé ! » de
  // /acces-analyses-eurofins et de l'espace client).
  // V9 §029-§031 (reprend V5.1 §22) : demande d'assistance à l'accès. Indicateurs seulement,
  // listes fermées : aucun code n'est transmis, aucun nouveau code n'est jamais émis automatiquement.
  const { demande, motif, origine } = parseAssistance({ demande: get("demande"), motif: get("motif"), origine: get("origine") });
  const objet    = demande ? `Assistance accès${motif ? ` (${MOTIF_LABELS_FR[motif]})` : ""}` : get("objet") === "Contacter La Maison" ? "Contacter La Maison" : "";

  if (!nom || !prenom || !email || !message) {
    return NextResponse.json({ error: "Veuillez remplir tous les champs obligatoires." }, { status: 422 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Adresse e-mail invalide." }, { status: 422 });
  }

  const id        = generateId();
  const baseUrl   = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const fields    = { id, lang, profil, nom, prenom, email, contexte, message, ...(pays ? { pays } : {}), ...(demande ? { demande, motif, origine } : {}) };
  // Adresse publique : contact@mayalabdel.com — livraison réelle dans la boîte Gmail
  const recipient = "mayalabdel@gmail.com";
  // Sujet ASCII-safe : pas de ® pour éviter les caractères bizarres dans Outlook
  const subject   = objet
    ? `[Maya l'abdel] ${objet} - ${prenom} ${nom}`
    : `[Maya l'abdel] Correspondance de ${prenom} ${nom}`;

  const transporter = createTransporter();

  // 1 — Enregistrement immédiat dans le log (avant tout envoi)
  logEmailLocally({ to: recipient, subject, ...fields });

  if (!transporter) {
    if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Envoi momentanément indisponible. Veuillez réessayer ultérieurement." }, { status: 503 });
    console.log(`\n[DEV] Email capturé → data/sent-emails.log (id: ${id}, lang: ${lang})\n`);
    return NextResponse.json({ ok: true });
  }

  // Le succès affiché au visiteur exige l'acceptation effective par SMTP.
  try {
  const delivery = await transporter.sendMail({
    from: `"Maya l'abdel Contact" <${process.env.SMTP_USER}>`,
    replyTo: `"${prenom} ${nom}" <${email}>`,
    to: recipient,
    subject,
    html: buildHtmlBody({ ...fields, baseUrl }),
    text: `[${lang.toUpperCase()}] Profil: ${profil}\nPrenom: ${prenom}\nNom: ${nom}\nEmail: ${email}${pays ? `\nPays: ${pays}` : ""}${motif ? `\nMotif: ${MOTIF_LABELS_FR[motif]}` : ""}${origine ? `\nEspace d'origine: ${ORIGINE_LABELS_FR[origine]}` : ""}\nContexte: ${contexte}\n\n${message}`,
  });
  if (!delivery.accepted?.length || delivery.rejected?.length) throw new Error("Destinataire refusé par SMTP");
  } catch (err) {
    console.error("[contact] Envoi refusé :", err.code || "SMTP_ERROR");
    logEmailError({ id, email, subject, error: err.code || "SMTP_ERROR" });
    return NextResponse.json({ error: "Votre message n’a pas pu être envoyé. Veuillez réessayer ultérieurement." }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
