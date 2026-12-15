import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { generateResetToken, adminResetEmail } from "@/lib/admin-auth";
import { hit, clientIp } from "@/lib/rateLimit";

// SEC-00 (V6.5) : contre l'inondation de la boîte d'Abdel, 3 demandes par IP et par heure,
// 10 par heure au total.
function tooMany(r) {
  return NextResponse.json({ error: "Trop de tentatives. Réessayez dans quelques minutes." }, { status: 429, headers: { "Retry-After": String(r.retryAfterSec || 60) } });
}

function buildResetEmail(resetUrl) {
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:0;background:#0a0800;font-family:Georgia,serif;color:#e8dcc8;">
  <div style="max-width:560px;margin:0 auto;padding:52px 40px;border:1px solid rgba(217,163,95,0.18);background:linear-gradient(160deg,#111008 0%,#0a0800 100%);">

    <div style="text-align:center;margin-bottom:36px;">
      <p style="font-size:11px;letter-spacing:.45em;text-transform:uppercase;color:rgba(217,163,95,0.5);margin:0 0 6px;">Maya l'abdel®</p>
      <h1 style="font-size:28px;font-weight:300;letter-spacing:.15em;color:#f4c77c;margin:0 0 20px;">Réinitialisation<br/>du mot de passe</h1>
      <div style="display:flex;align-items:center;justify-content:center;gap:10px;">
        <div style="height:1px;width:50px;background:linear-gradient(to right,transparent,rgba(244,199,124,0.5));"></div>
        <span style="color:#f4c77c;font-size:11px;">✦</span>
        <div style="height:1px;width:50px;background:linear-gradient(to left,transparent,rgba(244,199,124,0.5));"></div>
      </div>
    </div>

    <p style="font-size:15px;line-height:1.9;color:rgba(255,255,255,0.80);margin:0 0 22px;">
      Vous avez demandé la réinitialisation du mot de passe pour l'espace administration de Maya l'abdel®.
    </p>
    <p style="font-size:14px;line-height:1.7;color:rgba(255,255,255,0.50);margin:0 0 36px;">
      Cliquez sur le bouton ci-dessous pour définir un nouveau mot de passe. Ce lien est valable <strong style="color:rgba(244,199,124,0.80);">1 heure</strong>.
    </p>

    <div style="text-align:center;margin:40px 0;">
      <a href="${resetUrl}"
        style="display:inline-block;padding:15px 42px;border:1px solid rgba(217,163,95,0.50);color:#f4c77c;text-decoration:none;font-size:12px;letter-spacing:.35em;text-transform:uppercase;background:rgba(217,163,95,0.06);">
        Réinitialiser le mot de passe
      </a>
    </div>

    <p style="font-size:12px;color:rgba(255,255,255,0.30);margin:0 0 6px;letter-spacing:.1em;">Ou copiez ce lien dans votre navigateur :</p>
    <p style="font-size:11px;color:rgba(217,163,95,0.50);word-break:break-all;margin:0 0 40px;font-family:'Courier New',monospace;">${resetUrl}</p>

    <div style="border-top:1px solid rgba(217,163,95,0.10);padding-top:22px;text-align:center;">
      <p style="font-size:11px;color:rgba(255,255,255,0.25);margin:0 0 6px;letter-spacing:.12em;">Si vous n'avez pas effectué cette demande, ignorez cet email.</p>
      <p style="font-size:10px;color:rgba(217,163,95,0.28);letter-spacing:.22em;text-transform:uppercase;margin:0;">Maya l'abdel® · Luxury Honey · Reunion Island</p>
    </div>

  </div>
</body></html>`;
}

export async function POST(request) {
  const perIp = hit(`reset-request:${clientIp(request)}`, { limit: 3, windowMs: 60 * 60 * 1000 });
  if (!perIp.allowed) return tooMany(perIp);
  const global = hit("reset-request:global", { limit: 10, windowMs: 60 * 60 * 1000 });
  if (!global.allowed) return tooMany(global);
  let email;
  try { ({ email } = await request.json()); } catch { return NextResponse.json({ error: "Requête invalide" }, { status: 400 }); }

  // Délai constant pour ne pas révéler si l'email existe
  await new Promise((r) => setTimeout(r, 600));

  // V9.1-01 : ADMIN_EMAIL n'existait pas en production (seule cause de « Envoi indisponible ») ;
  // à défaut, l'adresse du compte est la boîte de la Maison (SMTP_USER). Comparaison sans casse.
  const adminEmail = adminResetEmail();

  // L'adresse admin n'est pas configurée : aucun envoi n'est possible.
  // On ne divulgue pas cette absence côté client ; on renvoie une erreur
  // générique plutôt qu'un faux succès.
  if (!adminEmail) {
    console.warn("[reset-password/request] ni ADMIN_EMAIL ni SMTP_USER — aucun email ne peut être envoyé.");
    return NextResponse.json({ error: "Envoi indisponible pour le moment." }, { status: 500 });
  }

  // L'adresse demandée ne correspond pas au compte admin :
  // réponse identique pour ne pas divulguer l'adresse admin.
  if (String(email || "").trim().toLowerCase() !== adminEmail) {
    return NextResponse.json({ ok: true });
  }

  const token = generateResetToken(adminEmail);
  const baseUrl = String(process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
  const resetUrl = `${baseUrl}/admin/reset-password?token=${token}`;

  // SMTP absent : aucun envoi réel n'est possible (ni en dev ni en prod).
  if (!process.env.SMTP_HOST) {
    console.warn("[reset-password/request] SMTP_HOST n'est pas défini — aucun email ne peut être envoyé.");
    return NextResponse.json({ error: "Envoi indisponible pour le moment." }, { status: 500 });
  }

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || "587", 10),
      secure: process.env.SMTP_SECURE === "true",
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });

    await transporter.sendMail({
      from: `"Maya l'abdel®" <${process.env.SMTP_USER}>`,
      to: adminEmail,
      subject: "Réinitialisation du mot de passe — Maya l'abdel®",
      html: buildResetEmail(resetUrl),
      text: `Réinitialisation du mot de passe Maya l'abdel®\n\nLien valable 1 heure :\n${resetUrl}`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[reset-password/request] Erreur SMTP :", err?.code || "", err?.responseCode || "", err?.message || err);
    return NextResponse.json({ error: "Erreur lors de l'envoi." }, { status: 500 });
  }
}
