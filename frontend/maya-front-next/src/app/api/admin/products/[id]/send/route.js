import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import nodemailer from "nodemailer";
import { verifySession } from "@/lib/admin-auth";
import { parseRecipients } from "@/lib/recipients";
import { getProduct } from "@/cms/services/productService";
import { getAccessGrant } from "@/cms/services/accessCodeService";
import { luxuryEmail, luxuryTitle, luxuryText, luxuryButton, esc, FONT, GOLD, GOLD_LIGHT, CREAM, LINE } from "@/lib/email/luxury";

const COPY = {
  fr: { subject: "Vos codes d’accès Eurofins", intro: "Voici vos codes personnels pour consulter la fiche du miel et ses documents d’analyse Eurofins.", product: "Miel", fiche: "Code client", document: "Code de validation Eurofins", access: "Accéder aux documents Eurofins" },
  en: { subject: "Your Eurofins access codes", intro: "Here are your personal codes for viewing the honey record and its Eurofins analysis documents.", product: "Honey", fiche: "Client code", document: "Eurofins validation code", access: "Access the Eurofins documents" },
  ar: { subject: "رموز الوصول إلى Eurofins", intro: "إليكم رموزكم الشخصية للاطلاع على بطاقة العسل ووثائق تحليل Eurofins الخاصة به.", product: "العسل", fiche: "رمز العميل", document: "رمز التحقق من Eurofins", access: "الوصول إلى وثائق Eurofins", dir: "rtl" },
  zh: { subject: "您的 Eurofins 访问代码", intro: "以下是用于查看蜂蜜资料及其 Eurofins 分析文件的个人代码。", product: "蜂蜜", fiche: "客户代码", document: "Eurofins 验证码", access: "访问 Eurofins 文件" },
  ja: { subject: "Eurofins アクセスコード", intro: "蜂蜜の情報と Eurofins 分析資料を閲覧するための個人コードです。", product: "蜂蜜", fiche: "顧客コード", document: "Eurofins 検証コード", access: "Eurofins 資料にアクセス" },
  ko: { subject: "Eurofins 액세스 코드", intro: "꿀 정보와 Eurofins 분석 문서를 확인하기 위한 개인 코드입니다.", product: "꿀", fiche: "고객 코드", document: "Eurofins 검증 코드", access: "Eurofins 문서 보기" },
};

function transporter() {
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

// Gabarit « comme le site » (06/12) : fond noir, logo, Cormorant, or.
function shell(content, lang = "fr", origin = "") {
  return luxuryEmail({ lang, dir: lang === "ar" ? "rtl" : "ltr", origin, content });
}
const cellL = `padding:12px 14px 12px 0;border-bottom:1px solid ${LINE};vertical-align:top;font-family:${FONT};font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:${GOLD}`;
const cellV = `padding:12px 0;border-bottom:1px solid ${LINE};vertical-align:top;font-family:${FONT};font-style:italic;font-size:16px;line-height:1.7;color:${CREAM};white-space:pre-wrap`;
const cellCode = `padding:12px 0;border-bottom:1px solid ${LINE};vertical-align:top;font-family:${FONT};font-size:19px;letter-spacing:.08em;font-variant-numeric:lining-nums tabular-nums;font-feature-settings:"lnum" 1,"tnum" 1;color:${GOLD_LIGHT}`;

function codesHtml(product, grant, lang, origin) {
  const t = COPY[lang] || COPY.fr;
  const content = luxuryTitle(product.identification.commercialName)
    + luxuryText(t.intro)
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse">`
    + `<tr><td style="${cellL}">${esc(t.product)}</td><td style="${cellV}">${esc(product.identification.commercialName)}</td></tr>`
    + `<tr><td style="${cellL}">${esc(t.fiche)}</td><td dir="ltr" style="${cellCode}">${esc(grant.ficheCode)}</td></tr>`
    + `<tr><td style="${cellL}">${esc(t.document)}</td><td dir="ltr" style="${cellCode}">${esc(grant.documentCode)}</td></tr></table>`
    + luxuryButton(`${origin}/acces-analyses-eurofins`, t.access);
  return shell(content, lang, origin);
}

function productHtml(product, origin) {
  const rows = [
    ["Nom commercial", product.identification.commercialName], ["Type", product.identification.productType],
    ["Référence interne", product.identification.internalReference], ["Numéro produit", product.identification.productNumber],
    ["Essence", product.details.essence], ["Nom scientifique", product.details.scientificName], ["Millésime", product.details.vintage],
    ["Origine", product.provenance.origin], ["Lieu de récolte", product.provenance.harvestLocation], ["Zone", product.provenance.zone],
    ["Altitude", product.provenance.altitude], ["Commune", product.provenance.commune], ["Pays", product.provenance.country],
    ["Présentation", product.presentation.detailedPresentation], ["Conseils", product.presentation.advice],
    ["Rapport", product.analysis.reportMetadata.reportNumber], ["Laboratoire", product.analysis.reportMetadata.laboratory],
    ["Accréditation", product.analysis.reportMetadata.accreditation], ["Traçabilité", product.analysis.traceabilityNotes],
  ].filter(([, value]) => value !== "" && value !== null && value !== undefined);
  const table = rows.map(([label, value]) => `<tr><td style="${cellL}">${esc(label)}</td><td style="${cellV}">${esc(value)}</td></tr>`).join("");
  const parameters = product.analysis.parameters.length
    ? `<h2 style="margin:30px 0 10px;font-family:${FONT};font-weight:300;font-size:17px;letter-spacing:.12em;text-transform:uppercase;color:${CREAM};text-align:center">Analyses biologiques</h2><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse">${product.analysis.parameters.map((p) => `<tr><td style="${cellV}">${esc(p.label)}</td><td style="${cellV};text-align:right;font-style:normal;color:${GOLD_LIGHT}">${esc(p.value)} ${esc(p.unit)}</td></tr>`).join("")}</table>`
    : "";
  return shell(luxuryTitle(product.identification.commercialName) + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse">${table}</table>${parameters}`, "fr", origin);
}

export async function POST(request, context) {
  const cookieStore = await cookies();
  if (!verifySession(cookieStore.get("maya-admin")?.value)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  const { valid, invalid } = parseRecipients(body.email || "");
  if (invalid.length || valid.length !== 1) return NextResponse.json({ error: "Saisissez une seule adresse e-mail valide." }, { status: 422 });
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.error("[product-send] Configuration SMTP absente.");
    return NextResponse.json({ error: "Le service d’envoi n’est pas configuré sur cet environnement." }, { status: 503 });
  }

  const product = await getProduct(id);
  if (!product) return NextResponse.json({ error: "Fiche produit introuvable." }, { status: 404 });

  const lang = COPY[body.lang] ? body.lang : "fr";
  let subject;
  let html;
  let text;
  if (body.kind === "codes") {
    const grant = await getAccessGrant(id, body.grantId);
    if (!grant) return NextResponse.json({ error: "Codes introuvables pour cette fiche." }, { status: 404 });
    const t = COPY[lang];
    const configuredOrigin = String(process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
    const origin = configuredOrigin || new URL(request.url).origin;
    subject = `${t.subject} — ${product.identification.commercialName}`;
    html = codesHtml(product, grant, lang, origin);
    text = `${t.product}: ${product.identification.commercialName}\n${t.fiche}: ${grant.ficheCode}\n${t.document}: ${grant.documentCode}\n${origin}/acces-analyses-eurofins`;
  } else if (body.kind === "product") {
    subject = `Maya l’abdel® — Fiche ${product.identification.commercialName}`;
    html = productHtml(product, String(process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "") || new URL(request.url).origin);
    text = `${product.identification.commercialName}\n${product.presentation.detailedPresentation}\n${product.provenance.origin}`;
  } else {
    return NextResponse.json({ error: "Type d’envoi inconnu." }, { status: 400 });
  }

  try {
    await transporter().sendMail({ from: `"Maya l'abdel®" <${process.env.SMTP_USER}>`, to: valid[0], subject, html, text });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[product-send] Échec SMTP :", error);
    return NextResponse.json({ error: "L’e-mail n’a pas pu être envoyé." }, { status: 502 });
  }
}
