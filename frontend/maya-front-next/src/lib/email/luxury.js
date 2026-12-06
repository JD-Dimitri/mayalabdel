// Gabarit e-mail « comme le site » (demande du 06/12/2026) : tout e-mail reçu
// par un destinataire des produits Maya l'abdel® (codes clients, fiche miel,
// réponse à une correspondance) a EXACTEMENT l'apparence du site :
//   fond noir, logo Maya l'abdel®, typographie Cormorant Garamond (Georgia en
//   secours), titres en capitales espacées blanc cassé, textes en italique,
//   or #d9a35f, boutons en pilule bordée d'or.
// Construit en tableaux et styles en ligne (seule mise en page fiable dans les
// messageries) ; « color-scheme: dark » évite l'inversion des couleurs.

/**
 * Adresse publique du site pour les liens et le logo des e-mails.
 * Derriere le serveur d'applications, l'adresse de la requete est interne
 * (ex. http://0.0.0.0:3000) : elle ne doit JAMAIS apparaitre dans un e-mail.
 * Ordre : NEXT_PUBLIC_SITE_URL, sinon l'adresse locale de developpement
 * (localhost / 127.0.0.1), sinon https://www.mayalabdel.com.
 */
export const PUBLIC_SITE = "https://www.mayalabdel.com";
export function mailOrigin(request) {
  const env = String(process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/$/, "");
  if (/^https?:\/\/[^/\s]+$/.test(env) && !/0\.0\.0\.0/.test(env)) return env;
  try {
    const u = new URL(request?.url || "");
    if (u.hostname === "localhost" || u.hostname === "127.0.0.1") return u.origin;
  } catch {}
  return PUBLIC_SITE;
}

export const GOLD = "#d9a35f";
export const GOLD_LIGHT = "#f4c77c";
export const CREAM = "#f5f0e8";
export const TEXT = "rgba(248,244,236,0.82)";
export const MUTED = "rgba(245,240,232,0.55)";
export const LINE = "rgba(217,163,95,0.22)";
export const FONT = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";

export function esc(value) {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Titre de section, comme les titres de page du site. */
export function luxuryTitle(text) {
  return `<h1 style="margin:0 0 26px;font-family:${FONT};font-weight:300;font-size:22px;line-height:1.3;letter-spacing:.12em;text-transform:uppercase;color:${CREAM};text-align:center">${esc(text)}</h1>`;
}

/** Paragraphe en italique, comme les textes du site (retours à la ligne conservés). */
export function luxuryText(text, { align = "center", size = 17 } = {}) {
  return `<p style="margin:0 0 22px;font-family:${FONT};font-style:italic;font-weight:400;font-size:${size}px;line-height:1.9;color:${TEXT};text-align:${align};white-space:pre-wrap">${esc(text)}</p>`;
}

/** Bouton en pilule bordée d'or, comme les boutons du site. */
export function luxuryButton(href, label) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:30px auto 18px"><tr><td style="border:1.5px solid ${GOLD};border-radius:9999px">`
    + `<a href="${esc(href)}" style="display:inline-block;padding:12px 30px;font-family:${FONT};font-style:italic;font-size:16px;letter-spacing:.06em;color:${GOLD};text-decoration:none">${esc(label)}</a>`
    + `</td></tr></table>`;
}

/** Fine ligne dorée de séparation. */
export function luxuryRule() {
  return `<div style="height:1px;line-height:1px;font-size:0;background:${LINE};margin:26px 0">&nbsp;</div>`;
}

/**
 * Document complet. `content` est du HTML déjà échappé (construit avec les
 * fonctions ci-dessus). `origin` sert aux adresses absolues du logo et du site.
 */
export function luxuryEmail({ lang = "fr", dir = "ltr", origin = "", content = "", preheader = "" }) {
  const base = String(origin || "https://www.mayalabdel.com").replace(/\/$/, "");
  const logo = `${base}/images/logo-images/logo-header-vf.png`;
  return `<!doctype html>
<html lang="${esc(lang)}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark only">
<meta name="supported-color-schemes" content="dark">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;1,400&display=swap" rel="stylesheet">
<style>:root{color-scheme:dark only}body{margin:0;padding:0;background:#000000}a{color:${GOLD}}</style>
</head>
<body style="margin:0;padding:0;background:#000000;color:${CREAM};font-family:${FONT}" bgcolor="#000000">
${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#000000" style="background:#000000">
<tr><td align="center" style="padding:36px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" dir="${dir}" style="max-width:620px;background:#000000;border:1px solid ${LINE}">
<tr><td align="center" style="padding:40px 30px 8px;background:radial-gradient(ellipse 70% 55% at 50% 0%,rgba(217,163,95,0.07) 0%,transparent 70%)">
<a href="${esc(base)}" style="text-decoration:none"><img src="${esc(logo)}" width="230" alt="Maya l’abdel®" style="display:block;width:230px;max-width:70%;height:auto;border:0;margin:0 auto"></a>
<div style="margin:12px 0 0;font-family:${FONT};font-size:11px;letter-spacing:.32em;text-transform:uppercase;color:${GOLD}">Luxury Honey · Reunion Island</div>
</td></tr>
<tr><td style="padding:30px 34px 10px;font-family:${FONT};color:${CREAM}">
${content}
</td></tr>
<tr><td align="center" style="padding:6px 34px 34px">
<div style="height:1px;line-height:1px;font-size:0;background:${LINE};margin:0 0 18px">&nbsp;</div>
<div style="font-family:${FONT};font-style:italic;font-size:13px;letter-spacing:.12em;color:${MUTED}">Maya l’abdel® · Luxury Honey · Reunion Island</div>
<div style="margin-top:6px"><a href="${esc(base)}" style="font-family:${FONT};font-size:12px;letter-spacing:.14em;color:${GOLD};text-decoration:none">www.mayalabdel.com</a></div>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
