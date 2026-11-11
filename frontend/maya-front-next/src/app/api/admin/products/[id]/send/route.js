import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import nodemailer from "nodemailer";
import { verifySession } from "@/lib/admin-auth";
import { parseRecipients } from "@/lib/recipients";
import { getProduct } from "@/cms/services/productService";
import { getAccessGrant } from "@/cms/services/accessCodeService";

const COPY = {
  fr: { subject: "Vos codes d’accès Eurofins", intro: "Voici vos codes personnels pour consulter la fiche du miel et ses documents d’analyse Eurofins.", product: "Miel", fiche: "Code client", document: "Code de validation Eurofins", access: "Accéder aux documents Eurofins" },
  en: { subject: "Your Eurofins access codes", intro: "Here are your personal codes for viewing the honey record and its Eurofins analysis documents.", product: "Honey", fiche: "Client code", document: "Eurofins validation code", access: "Access the Eurofins documents" },
  ar: { subject: "رموز الوصول إلى Eurofins", intro: "إليكم رموزكم الشخصية للاطلاع على بطاقة العسل ووثائق تحليل Eurofins الخاصة به.", product: "العسل", fiche: "رمز العميل", document: "رمز التحقق من Eurofins", access: "الوصول إلى وثائق Eurofins", dir: "rtl" },
  zh: { subject: "您的 Eurofins 访问代码", intro: "以下是用于查看蜂蜜资料及其 Eurofins 分析文件的个人代码。", product: "蜂蜜", fiche: "客户代码", document: "Eurofins 验证码", access: "访问 Eurofins 文件" },
  ja: { subject: "Eurofins アクセスコード", intro: "蜂蜜の情報と Eurofins 分析資料を閲覧するための個人コードです。", product: "蜂蜜", fiche: "顧客コード", document: "Eurofins 検証コード", access: "Eurofins 資料にアクセス" },
  ko: { subject: "Eurofins 액세스 코드", intro: "꿀 정보와 Eurofins 분석 문서를 확인하기 위한 개인 코드입니다.", product: "꿀", fiche: "고객 코드", document: "Eurofins 검증 코드", access: "Eurofins 문서 보기" },
};

function esc(value) {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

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

function shell(content, lang = "fr") {
  const dir = COPY[lang]?.dir || "ltr";
  return `<!doctype html><html lang="${lang}" dir="${dir}"><body style="margin:0;background:#ffffff;color:#111111;font-family:Georgia,serif"><div style="max-width:640px;margin:0 auto;padding:38px 30px;border:1px solid #d6b07a;background:#ffffff"><div style="color:#b76600;font-size:20px;letter-spacing:.2em">MAYA L’ABDEL®</div><div style="margin:5px 0 30px;color:#76552a;font-size:11px;letter-spacing:.28em">LUXURY HONEY · REUNION ISLAND</div>${content}<div style="margin-top:32px;padding-top:18px;border-top:1px solid #dec9aa;color:#665a4d;text-align:center;font-size:11px;letter-spacing:.12em">Maya l’abdel® · Luxury Honey · Reunion Island</div></div></body></html>`;
}

function codesHtml(product, grant, lang, origin) {
  const t = COPY[lang] || COPY.fr;
  return shell(`<p style="font-size:17px;line-height:1.7">${esc(t.intro)}</p><table role="presentation" style="width:100%;border-collapse:collapse;font-size:16px"><tr><td style="padding:9px 0;color:#76552a">${esc(t.product)}</td><td style="padding:9px 0"><strong>${esc(product.identification.commercialName)}</strong></td></tr><tr><td style="padding:9px 0;color:#76552a">${esc(t.fiche)}</td><td style="padding:9px 0;font-family:monospace;font-size:18px"><strong>${esc(grant.ficheCode)}</strong></td></tr><tr><td style="padding:9px 0;color:#76552a">${esc(t.document)}</td><td style="padding:9px 0;font-family:monospace;font-size:18px"><strong>${esc(grant.documentCode)}</strong></td></tr></table><p style="margin:28px 0;text-align:center"><a href="${esc(origin)}/acces-analyses-eurofins" style="display:inline-block;padding:12px 20px;border:1px solid #fe9100;color:#8a4e00;text-decoration:none">${esc(t.access)}</a></p>`, lang);
}

function productHtml(product) {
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
  const table = rows.map(([label, value]) => `<tr><td style="padding:8px 12px 8px 0;color:#76552a;vertical-align:top">${esc(label)}</td><td style="padding:8px 0;white-space:pre-wrap">${esc(value)}</td></tr>`).join("");
  const parameters = product.analysis.parameters.length
    ? `<h2 style="margin-top:28px;color:#8a5b16;font-size:18px">Analyses biologiques</h2><table role="presentation" style="width:100%;border-collapse:collapse">${product.analysis.parameters.map((p) => `<tr><td style="padding:7px 8px 7px 0;border-bottom:1px solid #eee1cf">${esc(p.label)}</td><td style="padding:7px 0;border-bottom:1px solid #eee1cf"><strong>${esc(p.value)}</strong> ${esc(p.unit)}</td></tr>`).join("")}</table>`
    : "";
  return shell(`<h1 style="font-size:24px;color:#111">${esc(product.identification.commercialName)}</h1><table role="presentation" style="width:100%;border-collapse:collapse;font-size:15px">${table}</table>${parameters}`);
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
    html = productHtml(product);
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
