// V5.1 §16 — abstraction de l'envoi de SMS transactionnels (codes de vérification uniquement).
//
// Fournisseurs (variable SMS_PROVIDER) :
//   - "disabled" (défaut) : aucun envoi ; le parcours à double vérification ne peut pas être activé ;
//   - "test" : environnement isolé — le message est écrit dans une boîte d'envoi locale
//     (SMS_TEST_OUTBOX, fichier JSON) ; REFUSÉ en production (sauf serveur de test isolé lancé en
//     mode production avec SMS_ALLOW_TEST_IN_PRODUCTION=yes-isolated, jamais sur o2switch) :
//     un simulateur ne prouve jamais qu'un SMS a été reçu ;
//   - fournisseur réel : à brancher après choix et autorisation du propriétaire (aucun compte,
//     abonnement ni achat de crédits n'a été engagé). Ses clés restent côté serveur.
//
// Garde-fous de coût : plafond global d'envois par heure (SMS_MAX_PER_HOUR, 30 par défaut),
// en plus des plafonds par numéro et par parcours appliqués par le service.
// Journalisation : jamais le contenu du message ni le numéro complet.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

export class SmsError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

export function smsProvider() {
  const p = String(process.env.SMS_PROVIDER || "disabled").toLowerCase();
  if (p === "test" && process.env.NODE_ENV === "production" && process.env.SMS_ALLOW_TEST_IN_PRODUCTION !== "yes-isolated") return "disabled";
  return p;
}

/** Un fournisseur réellement capable d'envoyer est-il configuré ? (le mode test ne compte pas en production) */
export function smsReady() {
  const p = smsProvider();
  if (p === "disabled") return false;
  if (p === "test") return true; // smsProvider() a déjà écarté le simulateur en production non isolée
  return ADAPTERS[p]?.configured?.() === true;
}

const sentAt = (globalThis.__mayaSmsSent ||= []);
function underGlobalCap() {
  const max = Number(process.env.SMS_MAX_PER_HOUR || 30);
  const now = Date.now();
  while (sentAt.length && now - sentAt[0] > 3600000) sentAt.shift();
  return sentAt.length < max;
}

const ADAPTERS = {
  test: {
    configured: () => true,
    async send(to, text) {
      const file = process.env.SMS_TEST_OUTBOX;
      if (!file) throw new SmsError("not_configured", "Boîte d'envoi de test non définie (SMS_TEST_OUTBOX).");
      let box = [];
      try { box = JSON.parse(readFileSync(file, "utf8")); } catch { box = []; }
      box.push({ to, text, at: new Date().toISOString() });
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, JSON.stringify(box.slice(-200), null, 2));
      return { id: `test-${box.length}` };
    },
  },
};

/** Envoie un SMS ; erreurs normalisées (not_configured, rate_limited, provider_error, timeout). */
export async function sendSms(to, text) {
  const p = smsProvider();
  const adapter = ADAPTERS[p];
  if (p === "disabled" || !adapter || !adapter.configured()) throw new SmsError("not_configured", "Aucun fournisseur de SMS configuré.");
  if (!underGlobalCap()) {
    console.warn("[sms] plafond global d'envois atteint");
    throw new SmsError("rate_limited", "Plafond d'envois de SMS atteint.");
  }
  try {
    const r = await Promise.race([
      adapter.send(to, text),
      new Promise((_, rej) => setTimeout(() => rej(new SmsError("timeout", "Délai dépassé avec le fournisseur de SMS.")), 15000)),
    ]);
    sentAt.push(Date.now());
    return r;
  } catch (e) {
    console.error("[sms] échec d'envoi :", e?.code || "provider_error");
    throw e instanceof SmsError ? e : new SmsError("provider_error", "Le fournisseur de SMS a refusé l'envoi.");
  }
}

// Texte du SMS dans la langue du client (jamais le code gravé ; uniquement le code de vérification).
const SMS_TEXT = {
  fr: (c) => `Maya l'abdel — Votre code de vérification : ${c}. Valable 10 minutes. Ne communiquez ce code à personne.`,
  en: (c) => `Maya l'abdel — Your verification code: ${c}. Valid for 10 minutes. Never share this code.`,
  ar: (c) => `Maya l'abdel — رمز التحقق الخاص بك: ${c}. صالح لمدة 10 دقائق. لا تشارك هذا الرمز مع أحد.`,
  zh: (c) => `Maya l'abdel — 您的验证码：${c}。10 分钟内有效。请勿向任何人透露此验证码。`,
  ja: (c) => `Maya l'abdel — 認証コード：${c}。有効期限10分。このコードは誰にも教えないでください。`,
  ko: (c) => `Maya l'abdel — 인증 코드: ${c}. 10분간 유효합니다. 이 코드를 누구에게도 알려 주지 마세요.`,
};
export const smsText = (lang, code) => (SMS_TEXT[lang] || SMS_TEXT.fr)(code);
