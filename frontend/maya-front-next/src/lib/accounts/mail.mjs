// V9-05 / V9.2 — e-mails des comptes individuels et de l'Admin (six langues rédigées). Le code ou le lien ne figure que
// dans le corps du message ; le lien porte son jeton dans le fragment (#), jamais transmis au serveur.
import nodemailer from "nodemailer";
import { luxuryEmail, luxuryTitle, luxuryText, luxuryButton, esc, FONT, GOLD_LIGHT } from "../email/luxury.js";

const T = {
  fr: {
    codeSubject: "Maya l’abdel® — Vérification de votre identité", codeTitle: "Vérification de votre identité", code: "Saisissez ce code pour terminer votre connexion :",
    codeValid: "Ce code est valable 5 minutes et ne sert qu’une seule fois. Ne le communiquez à personne : la Maison ne vous le demandera jamais. Si vous n’essayez pas de vous connecter, changez votre mot de passe.",
    actSubject: "Votre espace personnel — Maya l’abdel®", actTitle: "Votre espace personnel", act: "La Maison Maya l’abdel® vous ouvre un espace personnel. Choisissez votre mot de passe pour l’activer :", actBtn: "Activer mon espace", actValid: "Ce lien est personnel, valable 72 heures et ne sert qu’une seule fois.",
    recSubject: "Réinitialiser votre mot de passe — Maya l’abdel®", recTitle: "Nouveau mot de passe", rec: "Vous avez demandé un nouveau mot de passe. Choisissez-le ici :", recBtn: "Choisir un mot de passe", recValid: "Ce lien est valable 30 minutes. Si vous n’avez rien demandé, ignorez ce message : rien n’a changé.",
  },
  en: {
    codeSubject: "Maya l’abdel® — Verifying your identity", codeTitle: "Verifying your identity", code: "Enter this code to finish signing in:",
    codeValid: "This code is valid for 5 minutes and works only once. Never share it: the Maison will never ask you for it. If you are not trying to sign in, change your password.",
    actSubject: "Your personal space — Maya l’abdel®", actTitle: "Your personal space", act: "The Maison Maya l’abdel® has opened a personal space for you. Choose your password to activate it:", actBtn: "Activate my space", actValid: "This link is personal, valid for 72 hours and works only once.",
    recSubject: "Reset your password — Maya l’abdel®", recTitle: "New password", rec: "You asked for a new password. Choose it here:", recBtn: "Choose a password", recValid: "This link is valid for 30 minutes. If you did not ask for it, ignore this message: nothing has changed.",
  },
  ar: {
    codeSubject: "Maya l’abdel® — التحقق من هويتك", codeTitle: "التحقق من هويتك", code: "أدخل هذا الرمز لإتمام تسجيل الدخول:",
    codeValid: "هذا الرمز صالح لمدة 5 دقائق ويُستخدم مرة واحدة فقط. لا تُطلع عليه أحدًا: لن تطلبه منك الدار أبدًا. إذا لم تكن تحاول تسجيل الدخول، فغيّر كلمة المرور.",
    actSubject: "فضاؤك الشخصي — Maya l’abdel®", actTitle: "فضاؤك الشخصي", act: "تفتح لك دار Maya l’abdel® فضاءً شخصيًا. اختر كلمة المرور لتفعيله:", actBtn: "تفعيل فضائي", actValid: "هذا الرابط شخصي، وهو صالح لمدة 72 ساعة ويُستخدم مرة واحدة فقط.",
    recSubject: "إعادة تعيين كلمة المرور — Maya l’abdel®", recTitle: "كلمة مرور جديدة", rec: "لقد طلبت كلمة مرور جديدة. اخترها من هنا:", recBtn: "اختيار كلمة المرور", recValid: "هذا الرابط صالح لمدة 30 دقيقة. إذا لم تطلب ذلك، فتجاهل هذه الرسالة: لم يتغيّر شيء.",
  },
  zh: {
    codeSubject: "Maya l’abdel® — 身份验证", codeTitle: "身份验证", code: "请输入以下验证码完成登录：",
    codeValid: "验证码 5 分钟内有效，且只能使用一次。请勿告知任何人：本品牌绝不会向您索要验证码。如果您并未尝试登录，请更改密码。",
    actSubject: "您的个人专区 — Maya l’abdel®", actTitle: "您的个人专区", act: "Maya l’abdel® 之家为您开通了个人专区。请设置密码以激活：", actBtn: "激活我的专区", actValid: "此链接仅供您本人使用，72 小时内有效，且只能使用一次。",
    recSubject: "重置您的密码 — Maya l’abdel®", recTitle: "新密码", rec: "您申请了新密码。请在此设置：", recBtn: "设置密码", recValid: "此链接 30 分钟内有效。如果并非您本人申请，请忽略此邮件：一切保持不变。",
  },
  ja: {
    codeSubject: "Maya l’abdel® — ご本人確認", codeTitle: "ご本人確認", code: "ログインを完了するには、次のコードを入力してください。",
    codeValid: "このコードの有効期限は5分間で、1回のみご利用いただけます。どなたにも伝えないでください。メゾンからコードをお尋ねすることはございません。ログインのお心当たりがない場合は、パスワードを変更してください。",
    actSubject: "お客様の個人ページ — Maya l’abdel®", actTitle: "個人ページのご案内", act: "Maya l’abdel® が個人ページをご用意しました。パスワードを設定して有効にしてください。", actBtn: "個人ページを有効にする", actValid: "このリンクはご本人専用です。有効期限は72時間で、1回のみご利用いただけます。",
    recSubject: "パスワードの再設定 — Maya l’abdel®", recTitle: "新しいパスワード", rec: "新しいパスワードのご依頼を承りました。こちらで設定してください。", recBtn: "パスワードを設定する", recValid: "このリンクの有効期限は30分間です。お心当たりのない場合は、このメッセージを破棄してください。変更は行われていません。",
  },
  ko: {
    codeSubject: "Maya l’abdel® — 본인 확인", codeTitle: "본인 확인", code: "로그인을 완료하려면 다음 코드를 입력하세요.",
    codeValid: "이 코드는 5분간 유효하며 한 번만 사용할 수 있습니다. 누구에게도 알려 주지 마세요. 메종은 절대 코드를 묻지 않습니다. 로그인을 시도하지 않으셨다면 비밀번호를 변경하세요.",
    actSubject: "개인 전용 공간 — Maya l’abdel®", actTitle: "개인 전용 공간", act: "Maya l’abdel® 하우스가 개인 전용 공간을 마련했습니다. 비밀번호를 설정하여 활성화하세요.", actBtn: "내 공간 활성화", actValid: "이 링크는 본인 전용이며 72시간 동안 유효하고 한 번만 사용할 수 있습니다.",
    recSubject: "비밀번호 재설정 — Maya l’abdel®", recTitle: "새 비밀번호", rec: "새 비밀번호를 요청하셨습니다. 여기에서 설정하세요.", recBtn: "비밀번호 설정", recValid: "이 링크는 30분간 유효합니다. 요청하지 않으셨다면 이 메시지를 무시하세요. 변경된 것은 없습니다.",
  },
};

export function mailReady() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function transporter() {
  globalThis.__mayaAccountMail ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: parseInt(process.env.SMTP_PORT || "587", 10), secure: process.env.SMTP_SECURE === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000,
  });
  return globalThis.__mayaAccountMail;
}

async function send(to, m) {
  if (!mailReady()) throw Object.assign(new Error("smtp"), { code: "not_configured" });
  await transporter().sendMail({ from: `"Maya l'abdel®" <${process.env.SMTP_USER}>`, to, ...m });
}

const langOf = (l) => (T[l] ? l : "fr");
const wrap = (L, origin, content, preheader) => luxuryEmail({ lang: L, dir: L === "ar" ? "rtl" : "ltr", origin, content, preheader });

export function codeMail({ lang, code }, origin) {
  const L = langOf(lang), t = T[L];
  const box = `<p dir="ltr" style="margin:22px 0;text-align:center;font-family:${FONT};font-size:26px;letter-spacing:.08em;white-space:nowrap;color:${GOLD_LIGHT};font-variant-numeric:lining-nums tabular-nums">${esc(code)}</p>`;
  return { subject: t.codeSubject, html: wrap(L, origin, luxuryTitle(t.codeTitle) + luxuryText(t.code) + box + luxuryText(t.codeValid, { size: 15 }), t.codeTitle), text: `${t.code}\n\n${code}\n\n${t.codeValid}` };
}

/** Page d'accès selon la catégorie ; le jeton est placé après « # ». */
export function accessLink({ lang, role, token, kind }, origin) {
  const L = langOf(lang);
  return `${origin}${L === "fr" ? "" : `/${L}`}${role === "client" ? "/acces-espace-client" : `/acces-${role}`}#${kind}=${token}`;
}

export function linkMail(p, origin) {
  const L = langOf(p.lang), t = T[L], k = p.kind === "activation" ? "act" : "rec";
  const link = accessLink(p, origin);
  return { subject: t[`${k}Subject`], html: wrap(L, origin, luxuryTitle(t[`${k}Title`]) + luxuryText(t[k]) + luxuryButton(link, t[`${k}Btn`]) + luxuryText(t[`${k}Valid`], { size: 15 }), t[`${k}Title`]), text: `${t[k]}\n\n${link}\n\n${t[`${k}Valid`]}` };
}

export const sendCode = (s, origin) => send(s.email, codeMail(s, origin));
/** V9.2 : même courriel de vérification pour l'Admin (français), à l'adresse Admin. */
export const sendAdminCode = (email, code, origin) => send(email, codeMail({ lang: "fr", code }, origin));
export const sendActivation = (s, origin) => send(s.email, linkMail({ ...s, kind: "activation" }, origin));
export const sendRecovery = (s, origin) => send(s.email, linkMail({ ...s, kind: "recuperation" }, origin));
