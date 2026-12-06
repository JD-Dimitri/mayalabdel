import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { luxuryEmail, luxuryText } from "@/lib/email/luxury";
import { cookies } from "next/headers";
import { verifySession } from "@/lib/admin-auth";
import { getMessageById } from "@/lib/messages";
import { isPlausibleTranslation, translate } from "@/lib/translate";
import { parseRecipients } from "@/lib/recipients";

const LANG_INFO = {
  fr: { flag: "🇫🇷", name: "Français",  dir: "ltr" },
  en: { flag: "🇬🇧", name: "English",   dir: "ltr" },
  ar: { flag: "🇸🇦", name: "العربية",   dir: "rtl" },
  ko: { flag: "🇰🇷", name: "한국어",    dir: "ltr" },
  zh: { flag: "🇨🇳", name: "中文",      dir: "ltr" },
  ja: { flag: "🇯🇵", name: "日本語",    dir: "ltr" },
};

// Réutilise la connexion SMTP sur les requêtes suivantes d'une même instance
// Next.js. Sans pool, Nodemailer refaisait DNS + TCP + TLS + authentification
// pour chaque réponse, ce qui ajoutait plusieurs secondes avant la validation.
function getMailTransporter() {
  if (!globalThis.__mayaMailTransporter) {
    globalThis.__mayaMailTransporter = nodemailer.createTransport({
      pool: true,
      maxConnections: 3,
      maxMessages: 100,
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || "587", 10),
      secure: process.env.SMTP_SECURE === "true",
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
    });
  }
  return globalThis.__mayaMailTransporter;
}

async function checkAuth() {
  const cookieStore = await cookies();
  return verifySession(cookieStore.get("maya-admin")?.value);
}

// Gabarit « comme le site » (06/12) : fond noir, logo, Cormorant, or.
function buildReplyHtml({ replyText, lang, li }) {
  const align = li?.dir === "rtl" ? "right" : "left";
  return luxuryEmail({ lang, dir: li?.dir || "ltr", origin: String(process.env.NEXT_PUBLIC_SITE_URL || ""), content: luxuryText(replyText, { align }) });
}

export async function POST(request) {
  const isAdmin = await checkAuth();
  if (!isAdmin) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

  const { id, replyText, email, targetLang, translatedText } = await request.json();

  if (!id || !replyText?.trim()) {
    return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  }

  const msg = getMessageById(id);
  if (!msg) return NextResponse.json({ error: "Message introuvable." }, { status: 404 });

  // Multi-destinataires : mêmes règles de découpage/déduplication/validation
  // que le formulaire (src/lib/recipients.js), pour qu'une saisie acceptée
  // côté interface ne soit jamais refusée ici.
  const { valid: recipients, invalid } = parseRecipients(email || msg.email || "");

  if (invalid.length > 0) {
    return NextResponse.json(
      { error: `Adresse${invalid.length > 1 ? "s" : ""} e-mail invalide${invalid.length > 1 ? "s" : ""} : ${invalid.join(", ")}` },
      { status: 422 }
    );
  }
  if (recipients.length === 0) {
    return NextResponse.json({ error: "Aucun destinataire." }, { status: 422 });
  }

  const lang = LANG_INFO[targetLang] ? targetLang : (msg.lang || "fr");
  const li   = LANG_INFO[lang] || { flag: "🌐", name: lang, dir: "ltr" };

  let translatedReply = replyText;
  if (lang !== "fr") {
    const preview = String(translatedText || "").trim();
    if (preview && preview !== replyText.trim() && isPlausibleTranslation(preview, lang)) {
      translatedReply = preview;
    } else {
      try {
        translatedReply = await translate(replyText, "fr", lang);
      } catch {
        return NextResponse.json(
          { error: `La traduction en ${li.name} a échoué. Le message n'a pas été envoyé.` },
          { status: 502 }
        );
      }
    }
  }

  if (!process.env.SMTP_HOST) {
    console.log(`\n📧 [DEV] Réponse → ${recipients.join(", ")} (traduite en ${lang})\n  ${translatedReply.slice(0, 120)}\n`);
    return NextResponse.json({ ok: true, sent: recipients, failed: [] });
  }

  const html = buildReplyHtml({ prenom: msg.prenom, replyText: translatedReply, lang, li });

  let transporter;
  try {
    transporter = getMailTransporter();
  } catch (err) {
    console.error("[reply] Transport SMTP indisponible :", err);
    return NextResponse.json({ error: "Erreur lors de l'envoi." }, { status: 500 });
  }

  // Un envoi SÉPARÉ par destinataire, et non un seul message à plusieurs
  // adresses : sur une correspondance privée, mettre les destinataires dans le
  // même champ "to" leur montrerait mutuellement leurs adresses. Chacun reçoit
  // donc son propre message, et l'échec de l'un n'empêche pas les autres.
  const results = await Promise.all(recipients.map(async (recipient) => {
    try {
      await transporter.sendMail({
        from: `"Maya l'abdel®" <${process.env.SMTP_USER}>`,
        // Le nom d'affichage n'est celui de l'expéditeur d'origine que
        // lorsqu'on lui répond à lui ; pour un destinataire ajouté à la main,
        // seule l'adresse est utilisée.
        to: recipient === msg.email ? `"${msg.prenom} ${msg.nom}" <${recipient}>` : recipient,
        subject: "Maya l'abdel® — Correspondance",
        html,
        text: translatedReply,
      });
      return { recipient, sent: true };
    } catch (err) {
      console.error(`[reply] Erreur SMTP pour ${recipient} :`, err);
      return { recipient, sent: false };
    }
  }));

  const sent = results.filter((result) => result.sent).map((result) => result.recipient);
  const failed = results.filter((result) => !result.sent).map((result) => result.recipient);

  if (sent.length === 0) {
    return NextResponse.json({ error: "Erreur lors de l'envoi." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, sent, failed });
}
