import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { startClientJourney, verifyClientChannel, resendClientChannel, failClientChannel, activateClientJourney, setJourneyLang, journeyStatus, resumeClientEmail } from "@/lib/gestion/service.mjs";
import { otpEmail, expiredEmail } from "@/lib/gestion/otpEmail.mjs";
import { sendSms, smsText } from "@/lib/sms/index.mjs";
import { CLIENT_COOKIE, makeClientSession } from "@/lib/gestion/clientSession.mjs";
import { hit, clientIp } from "@/lib/rateLimit";

// V5.1 — accès client à double vérification (e-mail + SMS).
// POST { action: "start" | "verify" | "resend" | "activate" | "status" | "lang", … }
//
// - Les codes de vérification ne quittent le serveur que par e-mail ou par SMS : jamais renvoyés au
//   navigateur, jamais journalisés. Les clés SMTP et SMS restent côté serveur.
// - Un échec d'envoi n'est jamais présenté comme une réception : le code émis est invalidé et le
//   client est invité à réessayer ou à contacter la Maison.
// - La session (cookie HttpOnly, Path=/) est commune aux six langues : changer de langue ne relance
//   ni le parcours, ni les envois, ni la période de six mois.

const NO_STORE = { "Cache-Control": "no-store" };
const LANGS = ["fr", "en", "ar", "zh", "ja", "ko"];

function cookieOptions(maxAge) {
  return { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge };
}

function transporter() {
  if (!globalThis.__mayaClientMail) {
    globalThis.__mayaClientMail = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || "587", 10),
      secure: process.env.SMTP_SECURE === "true",
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000,
    });
  }
  return globalThis.__mayaClientMail;
}

/** Envoie les codes émis ; renvoie la liste des canaux en échec (le code correspondant est invalidé). */
async function deliver(journey, sends, origin) {
  const failed = [];
  for (const s of sends || []) {
    try {
      if (s.channel === "sms") {
        await sendSms(s.to, smsText(s.lang, s.otp));
      } else {
        if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) throw Object.assign(new Error("smtp"), { code: "not_configured" });
        const m = otpEmail({ lang: s.lang, otp: s.otp, reference: s.reference, origin });
        await transporter().sendMail({ from: `"Maya l'abdel®" <${process.env.SMTP_USER}>`, to: s.to, subject: m.subject, html: m.html, text: m.text });
      }
    } catch (e) {
      console.error(`[client-acces] envoi ${s.channel} en échec :`, e?.code || e?.responseCode || "erreur");
      await failClientChannel("real", { journey, channel: s.channel, reason: e?.code || e?.responseCode || "erreur" });
      failed.push(s.channel);
    }
  }
  return failed;
}

async function openSession(res, emailKey) {
  const space = await resumeClientEmail("real", emailKey);
  const s = makeClientSession({ kind: "email", id: emailKey }, space.ok ? space.access.expiresAt : null);
  res.cookies.set(CLIENT_COOKIE, s.value, cookieOptions(s.maxAge));
}

const out = (r, extra = {}) => {
  const { send: _s, notify: _n, session: _k, ...pub } = r;
  return NextResponse.json({ ...pub, ...extra }, { headers: NO_STORE });
};

export async function POST(request) {
  const ip = clientIp(request);
  const limit = hit(`client-acces:${ip}`, { limit: 40, windowMs: 10 * 60 * 1000 });
  if (!limit.allowed) return NextResponse.json({ ok: false, reason: "too_many" }, { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSec) } });
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, reason: "invalid" }, { status: 400, headers: NO_STORE }); }
  const action = String(body?.action || "");
  const journey = typeof body?.journey === "string" ? body.journey.slice(0, 64) : "";
  const lang = LANGS.includes(body?.lang) ? body.lang : "fr";
  const origin = new URL(request.url).origin;

  if (action === "start") {
    // Plafond global : freine une énumération ou une campagne d'envois répartie sur de nombreuses adresses IP.
    const global = hit("client-acces:start:global", { limit: 200, windowMs: 60 * 60 * 1000 });
    const perIp = hit(`client-acces:start:${ip}`, { limit: 8, windowMs: 60 * 60 * 1000 });
    if (!global.allowed || !perIp.allowed) return NextResponse.json({ ok: false, reason: "too_many" }, { status: 429, headers: NO_STORE });
    const r = await startClientJourney("real", {
      code: String(body?.code || "").slice(0, 64), choice: typeof body?.choice === "string" ? body.choice.slice(0, 64) : null,
      email: String(body?.email || "").slice(0, 254), dial: String(body?.dial || "").slice(0, 6), phone: String(body?.phone || "").slice(0, 32), lang,
    });
    if (r.notify?.kind === "expired" && process.env.SMTP_HOST) {
      try {
        const m = expiredEmail({ lang, reference: r.notify.reference, origin });
        await transporter().sendMail({ from: `"Maya l'abdel®" <${process.env.SMTP_USER}>`, to: r.notify.to, subject: m.subject, html: m.html, text: m.text });
      } catch (e) { console.error("[client-acces] e-mail d'expiration en échec :", e?.code || "erreur"); }
    }
    const failed = r.send ? await deliver(r.journey, r.send, origin) : [];
    return out(r, failed.length ? { failed } : {});
  }
  if (action === "verify") {
    const r = await verifyClientChannel("real", { journey, channel: body?.channel, otp: String(body?.otp || "").slice(0, 16) });
    const res = out(r);
    if (r.ok && r.session) await openSession(res, r.session);
    return res;
  }
  if (action === "resend") {
    const r = await resendClientChannel("real", { journey, channel: body?.channel });
    const failed = r.send ? await deliver(journey, [r.send], origin) : [];
    return out(r, failed.length ? { failed } : {});
  }
  if (action === "activate") {
    const r = await activateClientJourney("real", { journey });
    const res = out(r);
    if (r.ok && r.session) await openSession(res, r.session);
    return res;
  }
  if (action === "status") return out(journeyStatus("real", journey));
  if (action === "lang") return out(await setJourneyLang("real", journey, lang));
  return NextResponse.json({ ok: false, reason: "invalid" }, { status: 400, headers: NO_STORE });
}
