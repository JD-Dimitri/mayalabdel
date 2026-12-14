// Assistance à la connexion (V9 §027–§031), composant commun à tous les espaces d'accès.
//
// Sous le bouton d'accès : « Une difficulté pour accéder à votre espace ? » + lien doré
// « Correspondance privée ». Le lien ouvre le formulaire existant avec un objet, un motif et un
// message préremplis, modifiables, jamais envoyés automatiquement.
//
// L'adresse ne porte que deux indicateurs fermés (demande, origine) : jamais de code produit,
// de code temporaire, de mot de passe ni de référence de coffret (V9 §029).
//
// V5.1 : l'ancien indicateur « acces-code-client » reste accepté (liens déjà envoyés).

export const HELP_DEMANDE = "assistance-acces";
export const LEGACY_HELP_DEMANDE = "acces-code-client";
export const HELP_DEMANDES = [HELP_DEMANDE, LEGACY_HELP_DEMANDE];

// Motifs de la demande (V9 §029), liste fermée vérifiée côté serveur.
export const ASSISTANCE_MOTIFS = ["code-non-fonctionnel", "code-perdu", "acces-expire", "difficulte-connexion", "code-temporaire-non-recu", "autre"];

// Espaces d'origine (V9 §031), liste fermée vérifiée côté serveur.
export const ASSISTANCE_ORIGINES = ["eurofins", "espace-client", "client-vip", "collaborateur", "partenaire", "client-collaborateur", "client-partenaire", "double-authentification"];

// Libellés français pour ADMIN (l'administration reste en français).
export const MOTIF_LABELS_FR = {
  "code-non-fonctionnel": "Code produit non fonctionnel",
  "code-perdu": "Code produit perdu",
  "acces-expire": "Accès expiré",
  "difficulte-connexion": "Difficulté de connexion",
  "code-temporaire-non-recu": "Code temporaire non reçu",
  autre: "Autre difficulté",
};

export const ORIGINE_LABELS_FR = {
  eurofins: "Accès analyses Eurofins",
  "espace-client": "Espace client",
  "client-vip": "Client VIP",
  collaborateur: "Espace collaborateurs",
  partenaire: "Espace partenaires",
  "client-collaborateur": "Client d’un collaborateur",
  "client-partenaire": "Client d’un partenaire",
  "double-authentification": "Double authentification",
};

export const CLIENT_HELP = {
  fr: {
    prompt: "Une difficulté pour accéder à votre espace ?",
    link: "Correspondance privée",
    subject: "Assistance — Accès à mon espace",
    motifLabel: "Motif de votre demande",
    countryLabel: "Pays (facultatif)",
    motifs: {
      "code-non-fonctionnel": "Code produit non fonctionnel",
      "code-perdu": "Code produit perdu",
      "acces-expire": "Accès expiré",
      "difficulte-connexion": "Difficulté de connexion",
      "code-temporaire-non-recu": "Code temporaire non reçu",
      autre: "Autre difficulté",
    },
    message: "Madame, Monsieur,\n\nJe rencontre une difficulté pour accéder aux informations relatives à mon coffret.\n\nJe souhaiterais bénéficier de votre assistance.\n\nBien cordialement.",
    notice: "Pour votre sécurité, n’indiquez jamais de mot de passe ni de code temporaire dans votre message.",
  },
  en: {
    prompt: "Having difficulty accessing your area?",
    link: "Private correspondence",
    subject: "Assistance — Access to my area",
    motifLabel: "Reason for your request",
    countryLabel: "Country (optional)",
    motifs: {
      "code-non-fonctionnel": "Product code not working",
      "code-perdu": "Product code lost",
      "acces-expire": "Access expired",
      "difficulte-connexion": "Sign-in difficulty",
      "code-temporaire-non-recu": "Temporary code not received",
      autre: "Other difficulty",
    },
    message: "Dear Sir or Madam,\n\nI am having difficulty accessing the information relating to my box.\n\nI would be grateful for your assistance.\n\nKind regards.",
    notice: "For your security, never include a password or a temporary code in your message.",
  },
  ar: {
    prompt: "هل تواجهون صعوبة في الوصول إلى فضائكم؟",
    link: "المراسلة الخاصة",
    subject: "مساعدة — الوصول إلى فضائي",
    motifLabel: "سبب طلبكم",
    countryLabel: "البلد (اختياري)",
    motifs: {
      "code-non-fonctionnel": "رمز المنتج لا يعمل",
      "code-perdu": "فقدان رمز المنتج",
      "acces-expire": "انتهاء صلاحية الوصول",
      "difficulte-connexion": "صعوبة في تسجيل الدخول",
      "code-temporaire-non-recu": "لم يصلني الرمز المؤقت",
      autre: "صعوبة أخرى",
    },
    message: "سيدتي، سيدي،\n\nأواجه صعوبة في الوصول إلى المعلومات المتعلقة بعلبتي.\n\nأرجو التكرم بمساعدتي.\n\nمع خالص التحيات.",
    notice: "حفاظًا على أمانكم، لا تذكروا أبدًا كلمة مرور أو رمزًا مؤقتًا في رسالتكم.",
  },
  zh: {
    prompt: "访问您的专属空间遇到困难？",
    link: "私人信函",
    subject: "协助 — 访问我的空间",
    motifLabel: "请求原因",
    countryLabel: "国家（选填）",
    motifs: {
      "code-non-fonctionnel": "产品编号无法使用",
      "code-perdu": "产品编号遗失",
      "acces-expire": "访问权限已过期",
      "difficulte-connexion": "登录困难",
      "code-temporaire-non-recu": "未收到临时验证码",
      autre: "其他困难",
    },
    message: "尊敬的女士/先生：\n\n我在查看与我的礼盒相关的信息时遇到了困难。\n\n恳请您给予协助。\n\n此致敬礼。",
    notice: "为了您的安全，请勿在留言中填写密码或临时验证码。",
  },
  ja: {
    prompt: "専用スペースへのアクセスでお困りですか？",
    link: "プライベート・コレスポンダンス",
    subject: "サポート — マイスペースへのアクセス",
    motifLabel: "お問い合わせ内容",
    countryLabel: "国（任意）",
    motifs: {
      "code-non-fonctionnel": "製品コードが使えない",
      "code-perdu": "製品コードを紛失した",
      "acces-expire": "アクセス期限が切れた",
      "difficulte-connexion": "ログインできない",
      "code-temporaire-non-recu": "一時コードが届かない",
      autre: "その他",
    },
    message: "ご担当者様\n\nお手元のコフレに関する情報にアクセスできず、困っております。\n\nサポートをお願いできますと幸いです。\n\n敬具",
    notice: "安全のため、メッセージにパスワードや一時コードを記載しないでください。",
  },
  ko: {
    prompt: "전용 공간 접속에 어려움이 있으신가요?",
    link: "프라이빗 코레스퐁당스",
    subject: "지원 — 내 공간 접속",
    motifLabel: "문의 사유",
    countryLabel: "국가 (선택)",
    motifs: {
      "code-non-fonctionnel": "제품 코드가 작동하지 않음",
      "code-perdu": "제품 코드 분실",
      "acces-expire": "접속 기간 만료",
      "difficulte-connexion": "로그인 문제",
      "code-temporaire-non-recu": "임시 코드를 받지 못함",
      autre: "기타 문제",
    },
    message: "담당자님께,\n\n제 코프레와 관련된 정보에 접속하는 데 어려움을 겪고 있습니다.\n\n도움을 주시면 감사하겠습니다.\n\n감사합니다.",
    notice: "보안을 위해 메시지에 비밀번호나 임시 코드를 절대 적지 마십시오.",
  },
};

export function helpText(lang) {
  return CLIENT_HELP[lang] || CLIENT_HELP.fr;
}

/** Lien vers la Correspondance privée préremplie. N'accepte que des valeurs de listes fermées. */
export function correspondanceHelpUrl(lang, origine = "eurofins") {
  const base = !lang || lang === "fr" ? "/correspondance-privee" : `/${lang}/correspondance-privee`;
  const o = ASSISTANCE_ORIGINES.includes(origine) ? origine : "eurofins";
  return `${base}?demande=${HELP_DEMANDE}&origine=${o}#correspondance`;
}

/** Lecture côté serveur : renvoie des valeurs sûres (listes fermées) ou des chaînes vides. */
export function parseAssistance({ demande, motif, origine }) {
  const d = HELP_DEMANDES.includes(demande) ? demande : "";
  if (!d) return { demande: "", motif: "", origine: "" };
  return {
    demande: d,
    motif: ASSISTANCE_MOTIFS.includes(motif) ? motif : "",
    origine: ASSISTANCE_ORIGINES.includes(origine) ? origine : "",
  };
}

export function isAssistance(demande) {
  return HELP_DEMANDES.includes(demande);
}
