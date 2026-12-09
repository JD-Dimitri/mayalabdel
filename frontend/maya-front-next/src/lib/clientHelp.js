// V5.1 §18-21 — textes de l'assistance « Code client : problème ? » (six langues) et lien vers la
// Correspondance privée préremplie. L'adresse ne porte qu'un indicateur de demande, jamais de code.
export const HELP_DEMANDE = "acces-code-client";

export const CLIENT_HELP = {
  fr: {
    aria: "Assistance pour votre code client.",
    title: "Code client : problème ?",
    text: "La Maison reste à votre disposition pour vous accompagner dans l’accès à votre espace privé.",
    contact: "Contacter La Maison",
    subject: "Problème d’accès code client",
    message: "Madame, Monsieur,\n\nJe rencontre une difficulté pour accéder à mon espace client.\n\nJe vous serais reconnaissant de bien vouloir prendre en charge ma demande et, si nécessaire, me communiquer un nouveau code d’accès.\n\nJe vous remercie pour votre attention.\n\nBien cordialement.",
  },
  en: {
    aria: "Help with your client code.",
    title: "Client code: a problem?",
    text: "La Maison remains at your disposal to assist you in accessing your private area.",
    contact: "Contact La Maison",
    subject: "Client code access problem",
    message: "Dear Sir or Madam,\n\nI am having difficulty accessing my client area.\n\nI would be grateful if you could handle my request and, if necessary, send me a new access code.\n\nThank you for your attention.\n\nKind regards.",
  },
  ar: {
    aria: "المساعدة بخصوص رمز العميل الخاص بك.",
    title: "رمز العميل: هل من مشكلة؟",
    text: "تبقى الدار في خدمتكم لمرافقتكم في الوصول إلى فضائكم الخاص.",
    contact: "التواصل مع الدار",
    subject: "مشكلة في الدخول برمز العميل",
    message: "سيدتي، سيدي،\n\nأواجه صعوبة في الوصول إلى فضاء العميل الخاص بي.\n\nأكون ممتنًا لو تفضلتم بمعالجة طلبي، وعند الاقتضاء، تزويدي برمز دخول جديد.\n\nأشكركم على اهتمامكم.\n\nمع خالص التحيات.",
  },
  zh: {
    aria: "客户代码帮助。",
    title: "客户代码：遇到问题？",
    text: "本庄园随时为您提供协助，帮助您进入您的私人空间。",
    contact: "联系本庄园",
    subject: "客户代码访问问题",
    message: "尊敬的女士/先生：\n\n我在访问我的客户空间时遇到了困难。\n\n恳请您处理我的请求，如有必要，请向我提供新的访问代码。\n\n感谢您的关注。\n\n此致敬礼。",
  },
  ja: {
    aria: "お客様コードに関するサポート。",
    title: "お客様コード：お困りですか？",
    text: "メゾンは、お客様の専用スペースへのアクセスをいつでもお手伝いいたします。",
    contact: "メゾンへお問い合わせ",
    subject: "お客様コードによるアクセスの問題",
    message: "ご担当者様\n\nお客様スペースへのアクセスに問題が生じております。\n\nお手数ですが、本件のご対応をお願いいたします。また、必要に応じて新しいアクセスコードをお送りいただけますと幸いです。\n\nご配慮に感謝申し上げます。\n\n敬具",
  },
  ko: {
    aria: "고객 코드 관련 도움말.",
    title: "고객 코드: 문제가 있으신가요?",
    text: "메종은 고객님의 전용 공간 접속을 언제든지 도와드립니다.",
    contact: "메종에 문의하기",
    subject: "고객 코드 접속 문제",
    message: "담당자님께,\n\n고객 공간에 접속하는 데 어려움을 겪고 있습니다.\n\n제 요청을 처리해 주시고, 필요한 경우 새 접속 코드를 보내 주시면 감사하겠습니다.\n\n관심을 가져 주셔서 감사합니다.\n\n감사합니다.",
  },
};

export function correspondanceHelpUrl(lang) {
  const base = !lang || lang === "fr" ? "/correspondance-privee" : `/${lang}/correspondance-privee`;
  return `${base}?demande=${HELP_DEMANDE}`;
}
