// V5 §24 — e-mail du code temporaire d'accès à l'espace client (six langues).
// Jamais présenté comme un SMS. Le code n'apparaît que dans le corps du message envoyé au
// destinataire ; il n'est ni journalisé ni renvoyé au navigateur.
import { luxuryEmail, luxuryTitle, luxuryText, esc, FONT, GOLD_LIGHT } from "../email/luxury.js";
import { CLIENT_LANGS, clientSpacePath } from "./i18n.mjs";

const TEXT = {
  fr: {
    subject: "Votre code d’accès temporaire — Maya l’abdel®",
    title: "Votre code d’accès temporaire",
    intro: (ref) => `Vous avez demandé l’accès à l’espace client pour le coffret ${ref}. Saisissez ce code sur la page de l’espace client :`,
    validity: "Ce code est valable 10 minutes et ne peut être utilisé qu’une seule fois.",
    ignore: "Si vous n’êtes pas à l’origine de cette demande, ignorez simplement ce message : aucun accès n’a été ouvert.",
    expiredSubject: "Votre accès à l’espace client est terminé — Maya l’abdel®",
    expiredTitle: "Période d’accès terminée",
    expired: (ref) => `La période de six mois d’accès à l’espace client pour le coffret ${ref} est terminée. Pour un nouvel accès, contactez la Maison Maya l’abdel®.`,
  },
  en: {
    subject: "Your temporary access code — Maya l’abdel®",
    title: "Your temporary access code",
    intro: (ref) => `You asked to access the client area for box ${ref}. Enter this code on the client area page:`,
    validity: "This code is valid for 10 minutes and can be used only once.",
    ignore: "If you did not make this request, simply ignore this message: no access has been opened.",
    expiredSubject: "Your client area access has ended — Maya l’abdel®",
    expiredTitle: "Access period ended",
    expired: (ref) => `The six-month access period to the client area for box ${ref} has ended. For new access, please contact the Maison Maya l’abdel®.`,
  },
  ar: {
    subject: "رمز الدخول المؤقت — Maya l’abdel®",
    title: "رمز الدخول المؤقت",
    intro: (ref) => `لقد طلبت الدخول إلى فضاء العميل الخاص بالعلبة ${ref}. أدخل هذا الرمز في صفحة فضاء العميل:`,
    validity: "هذا الرمز صالح لمدة 10 دقائق ولا يمكن استخدامه إلا مرة واحدة.",
    ignore: "إذا لم تكن صاحب هذا الطلب، فتجاهل هذه الرسالة: لم يُفتح أي دخول.",
    expiredSubject: "انتهت مدة دخولك إلى فضاء العميل — Maya l’abdel®",
    expiredTitle: "انتهت مدة الدخول",
    expired: (ref) => `انتهت مدة الأشهر الستة للدخول إلى فضاء العميل الخاص بالعلبة ${ref}. للحصول على دخول جديد، يرجى التواصل مع دار Maya l’abdel®.`,
  },
  zh: {
    subject: "您的临时访问码 — Maya l’abdel®",
    title: "您的临时访问码",
    intro: (ref) => `您申请访问礼盒 ${ref} 的客户专区。请在客户专区页面输入以下代码：`,
    validity: "此代码 10 分钟内有效，且只能使用一次。",
    ignore: "如果这不是您本人的请求，请忽略此邮件：未开放任何访问权限。",
    expiredSubject: "您的客户专区访问期已结束 — Maya l’abdel®",
    expiredTitle: "访问期已结束",
    expired: (ref) => `礼盒 ${ref} 的客户专区六个月访问期已结束。如需重新访问，请联系 Maya l’abdel® 之家。`,
  },
  ja: {
    subject: "一時アクセスコード — Maya l’abdel®",
    title: "一時アクセスコード",
    intro: (ref) => `ボックス ${ref} のお客様専用ページへのアクセスをご依頼いただきました。お客様専用ページで次のコードを入力してください。`,
    validity: "このコードの有効期限は10分間で、1回のみご利用いただけます。",
    ignore: "お心当たりのない場合は、このメッセージを破棄してください。アクセスは開かれていません。",
    expiredSubject: "お客様専用ページのアクセス期間が終了しました — Maya l’abdel®",
    expiredTitle: "アクセス期間の終了",
    expired: (ref) => `ボックス ${ref} のお客様専用ページへの6か月間のアクセス期間は終了しました。再度のアクセスについては Maya l’abdel® までお問い合わせください。`,
  },
  ko: {
    subject: "임시 접속 코드 — Maya l’abdel®",
    title: "임시 접속 코드",
    intro: (ref) => `상자 ${ref}의 고객 전용 공간 접속을 요청하셨습니다. 고객 전용 공간 페이지에 다음 코드를 입력하세요.`,
    validity: "이 코드는 10분간 유효하며 한 번만 사용할 수 있습니다.",
    ignore: "본인이 요청하지 않으셨다면 이 메시지를 무시하세요. 접속은 열리지 않았습니다.",
    expiredSubject: "고객 전용 공간 접속 기간이 종료되었습니다 — Maya l’abdel®",
    expiredTitle: "접속 기간 종료",
    expired: (ref) => `상자 ${ref}의 고객 전용 공간 6개월 접속 기간이 종료되었습니다. 새로운 접속은 Maya l’abdel® 하우스에 문의하세요.`,
  },
};

const langOf = (l) => (TEXT[l] ? l : "fr");

/** E-mail du code temporaire : { subject, html, text }. */
export function otpEmail({ lang, otp, reference, origin }) {
  const L = langOf(lang);
  const t = TEXT[L];
  const dir = CLIENT_LANGS.find((x) => x.code === L)?.dir || "ltr";
  const codeBox = `<p dir="ltr" style="margin:22px 0;text-align:center;font-family:${FONT};font-size:34px;letter-spacing:.18em;color:${GOLD_LIGHT};font-variant-numeric:lining-nums tabular-nums">${esc(otp)}</p>`;
  const content = luxuryTitle(t.title) + luxuryText(t.intro(reference)) + codeBox + luxuryText(t.validity, { size: 15 }) + luxuryText(t.ignore, { size: 14 });
  const link = `${origin}${clientSpacePath(L)}`;
  return {
    subject: t.subject,
    html: luxuryEmail({ lang: L, dir, origin, content, preheader: t.validity }),
    text: `${t.intro(reference)}\n\n${otp}\n\n${t.validity}\n${t.ignore}\n\n${link}`,
  };
}

/** E-mail « période terminée » envoyé au propriétaire qui redemande l'accès après six mois. */
export function expiredEmail({ lang, reference, origin }) {
  const L = langOf(lang);
  const t = TEXT[L];
  const dir = CLIENT_LANGS.find((x) => x.code === L)?.dir || "ltr";
  const content = luxuryTitle(t.expiredTitle) + luxuryText(t.expired(reference));
  return { subject: t.expiredSubject, html: luxuryEmail({ lang: L, dir, origin, content }), text: t.expired(reference) };
}
