// Traductions de la partie CLIENT du module /gestion (« GO I18N », 06/12/2026) :
// espace client /client/informations-gestion et e-mails envoyés depuis la
// modale « Voir ». Mêmes 6 langues et mêmes ronds drapeaux que le site
// (src/context/LanguageContext.jsx). Le français reste la langue source :
// toute traduction absente retombe sur le français.
// Les noms des miels (marques) et les noms scientifiques ne se traduisent pas.

export const CLIENT_LANGS = [
  { code: "fr", label: "Français", flag: "/images/flags/fr.png", dir: "ltr" },
  { code: "en", label: "English", flag: "/images/flags/en.png", dir: "ltr" },
  { code: "ar", label: "العربية", flag: "/images/flags/ar.png", dir: "rtl" },
  { code: "zh", label: "中文", flag: "/images/flags/zh.png", dir: "ltr" },
  { code: "ja", label: "日本語", flag: "/images/flags/ja.png", dir: "ltr" },
  { code: "ko", label: "한국어", flag: "/images/flags/ko.png", dir: "ltr" },
];
export const TRANSLATED_LANGS = ["en", "ar", "zh", "ja", "ko"];

export function langOf(code) {
  return CLIENT_LANGS.find((l) => l.code === code) ? code : "fr";
}

/** Chemin localisé (le français n'a pas de préfixe : localePrefix « as-needed »). */
export function clientSpacePath(lang) {
  const l = langOf(lang);
  return l === "fr" ? "/client/informations-gestion" : `/${l}/client/informations-gestion`;
}

// ── Météo : libellés français (codes WMO d'Open-Meteo) -> autres langues ──
const WEATHER = {
  "Ciel dégagé": { en: "Clear sky", ar: "سماء صافية", zh: "晴朗", ja: "快晴", ko: "맑음" },
  "Plutôt dégagé": { en: "Mainly clear", ar: "صافٍ في الغالب", zh: "大致晴朗", ja: "晴れ", ko: "대체로 맑음" },
  "Partiellement nuageux": { en: "Partly cloudy", ar: "غائم جزئيًا", zh: "局部多云", ja: "一部曇り", ko: "부분적으로 흐림" },
  "Couvert": { en: "Overcast", ar: "غائم", zh: "阴天", ja: "曇り", ko: "흐림" },
  "Brouillard": { en: "Fog", ar: "ضباب", zh: "雾", ja: "霧", ko: "안개" },
  "Brouillard givrant": { en: "Freezing fog", ar: "ضباب متجمّد", zh: "冻雾", ja: "着氷性の霧", ko: "어는 안개" },
  "Bruine légère": { en: "Light drizzle", ar: "رذاذ خفيف", zh: "小毛毛雨", ja: "弱い霧雨", ko: "약한 이슬비" },
  "Bruine": { en: "Drizzle", ar: "رذاذ", zh: "毛毛雨", ja: "霧雨", ko: "이슬비" },
  "Bruine forte": { en: "Heavy drizzle", ar: "رذاذ كثيف", zh: "大毛毛雨", ja: "強い霧雨", ko: "강한 이슬비" },
  "Bruine verglaçante": { en: "Freezing drizzle", ar: "رذاذ متجمّد", zh: "冻毛毛雨", ja: "着氷性の霧雨", ko: "어는 이슬비" },
  "Bruine verglaçante forte": { en: "Heavy freezing drizzle", ar: "رذاذ متجمّد كثيف", zh: "强冻毛毛雨", ja: "強い着氷性の霧雨", ko: "강한 어는 이슬비" },
  "Pluie faible": { en: "Light rain", ar: "مطر خفيف", zh: "小雨", ja: "弱い雨", ko: "약한 비" },
  "Pluie": { en: "Rain", ar: "مطر", zh: "雨", ja: "雨", ko: "비" },
  "Pluie forte": { en: "Heavy rain", ar: "مطر غزير", zh: "大雨", ja: "強い雨", ko: "강한 비" },
  "Pluie verglaçante": { en: "Freezing rain", ar: "مطر متجمّد", zh: "冻雨", ja: "着氷性の雨", ko: "어는 비" },
  "Pluie verglaçante forte": { en: "Heavy freezing rain", ar: "مطر متجمّد غزير", zh: "强冻雨", ja: "強い着氷性の雨", ko: "강한 어는 비" },
  "Neige faible": { en: "Light snow", ar: "ثلج خفيف", zh: "小雪", ja: "弱い雪", ko: "약한 눈" },
  "Neige": { en: "Snow", ar: "ثلج", zh: "雪", ja: "雪", ko: "눈" },
  "Neige forte": { en: "Heavy snow", ar: "ثلج كثيف", zh: "大雪", ja: "強い雪", ko: "많은 눈" },
  "Grains de neige": { en: "Snow grains", ar: "حبيبات ثلج", zh: "米雪", ja: "霧雪", ko: "싸락눈" },
  "Averses faibles": { en: "Light showers", ar: "زخات خفيفة", zh: "小阵雨", ja: "弱いにわか雨", ko: "약한 소나기" },
  "Averses": { en: "Showers", ar: "زخات", zh: "阵雨", ja: "にわか雨", ko: "소나기" },
  "Averses violentes": { en: "Violent showers", ar: "زخات عنيفة", zh: "强阵雨", ja: "激しいにわか雨", ko: "강한 소나기" },
  "Averses de neige": { en: "Snow showers", ar: "زخات ثلجية", zh: "阵雪", ja: "にわか雪", ko: "소낙눈" },
  "Fortes averses de neige": { en: "Heavy snow showers", ar: "زخات ثلجية كثيفة", zh: "强阵雪", ja: "強いにわか雪", ko: "강한 소낙눈" },
  "Orage": { en: "Thunderstorm", ar: "عاصفة رعدية", zh: "雷雨", ja: "雷雨", ko: "뇌우" },
  "Orage avec grêle": { en: "Thunderstorm with hail", ar: "عاصفة رعدية مع برد", zh: "雷雨伴冰雹", ja: "雹を伴う雷雨", ko: "우박을 동반한 뇌우" },
  "Orage violent avec grêle": { en: "Severe thunderstorm with hail", ar: "عاصفة رعدية عنيفة مع برد", zh: "强雷雨伴冰雹", ja: "雹を伴う激しい雷雨", ko: "우박을 동반한 강한 뇌우" },
  "Ensoleillé": { en: "Sunny", ar: "مشمس", zh: "晴", ja: "晴天", ko: "화창함" },
  "Nuageux": { en: "Cloudy", ar: "غائم", zh: "多云", ja: "曇り", ko: "흐림" },
};

/** Libellés météo (repris par le dictionnaire métier, src/lib/i18n/businessDictionary.mjs). */
export const WEATHER_LABELS = WEATHER;

/** Traduit un libellé météo français connu ; sinon le renvoie tel quel. */
export function translateWeather(label, lang) {
  const l = langOf(lang);
  if (!label || l === "fr") return label || "";
  return WEATHER[String(label).trim()]?.[l] || label;
}

/** Texte d'un miel dans la langue du client (description, terroir), repli français. */
export function localizedVarietyText(v, field, lang) {
  const l = langOf(lang);
  const tr = l !== "fr" && v?.translations?.[l]?.[field];
  return (typeof tr === "string" && tr.trim()) ? tr : (v?.[field] || "");
}

// ── E-mails envoyés depuis /admin/gestion ──────────────────────────────────
const ORD_FR = (n) => (n === 1 ? "1re" : `${n}e`);
export const EMAIL = {
  fr: {
    title: "Vos codes", validity: "Votre code est valable 6 mois à compter de sa première utilisation.",
    subject: (name, year) => `Votre ${name} Maya l’abdel®${year ? ` — récolte ${year}` : ""}`,
    message: (name, many, harvest) => `Bonjour,\n\nVoici ${many ? "les codes de vos produits" : "le code de votre produit"} ${name}${harvest ? ` (${harvest.year}, ${ORD_FR(harvest.number)} récolte)` : ""}.\n\nBien cordialement,\nMaya l’abdel®`,
    honey: "Miel", code: "Votre code", harvest: (y, n) => `${y} · récolte n° ${n}`,
    button: "Ouvrir mon espace client", note: "Saisissez votre code dans votre espace client pour consulter les informations de votre miel.",
    space: "Votre espace client", defaultSubject: "Vos codes Maya l’abdel®", line: (v, y, n, ref) => `${v} (${y}, récolte ${n}) : ${ref}`,
  },
  en: {
    title: "Your codes", validity: "Your code is valid for 6 months from its first use.",
    subject: (name, year) => `Your ${name} Maya l’abdel®${year ? ` — ${year} harvest` : ""}`,
    message: (name, many, harvest) => `Hello,\n\nHere ${many ? "are the codes of your products" : "is the code of your product"} ${name}${harvest ? ` (${harvest.year}, harvest no. ${harvest.number})` : ""}.\n\nKind regards,\nMaya l’abdel®`,
    honey: "Honey", code: "Your code", harvest: (y, n) => `${y} · harvest no. ${n}`,
    button: "Open my client area", note: "Enter your code in your client area to view your honey’s information.",
    space: "Your client area", defaultSubject: "Your Maya l’abdel® codes", line: (v, y, n, ref) => `${v} (${y}, harvest ${n}): ${ref}`,
  },
  ar: {
    title: "رموزك", validity: "رمزك صالح لمدة 6 أشهر ابتداءً من أول استخدام له.",
    subject: (name, year) => `عسل ${name} من Maya l’abdel®${year ? ` — حصاد ${year}` : ""}`,
    message: (name, many, harvest) => `مرحبًا،\n\n${many ? "إليك رموز منتجاتك" : "إليك رمز منتجك"} ${name}${harvest ? ` (${harvest.year}، الحصاد رقم ${harvest.number})` : ""}.\n\nمع أطيب التحيات،\nMaya l’abdel®`,
    honey: "العسل", code: "رمزك", harvest: (y, n) => `${y} · الحصاد رقم ${n}`,
    button: "فتح فضاء العميل", note: "أدخل رمزك في فضاء العميل للاطلاع على معلومات عسلك.",
    space: "فضاء العميل", defaultSubject: "رموزك من Maya l’abdel®", line: (v, y, n, ref) => `${v} (${y}، الحصاد ${n}): ${ref}`,
  },
  zh: {
    title: "您的编号", validity: "您的编号自首次使用起 6 个月内有效。",
    subject: (name, year) => `您的 Maya l’abdel® ${name}${year ? ` — ${year}年采收` : ""}`,
    message: (name, many, harvest) => `您好，\n\n以下是您的${name}${many ? "各产品编号" : "产品编号"}${harvest ? `（${harvest.year}年，第${harvest.number}次采收）` : ""}。\n\n此致敬礼\nMaya l’abdel®`,
    honey: "蜂蜜", code: "您的编号", harvest: (y, n) => `${y}年 · 第${n}次采收`,
    button: "进入我的客户专区", note: "请在客户专区输入您的编号，查看您的蜂蜜信息。",
    space: "您的客户专区", defaultSubject: "您的 Maya l’abdel® 编号", line: (v, y, n, ref) => `${v}（${y}年，第${n}次采收）：${ref}`,
  },
  ja: {
    title: "お客様のコード", validity: "コードは初回ご利用から6か月間有効です。",
    subject: (name, year) => `Maya l’abdel® ${name}${year ? ` — ${year}年の採蜜` : ""}`,
    message: (name, many, harvest) => `こんにちは。\n\n${name}の${many ? "製品コード一覧" : "製品コード"}${harvest ? `（${harvest.year}年、第${harvest.number}採蜜）` : ""}をお送りします。\n\n敬具\nMaya l’abdel®`,
    honey: "蜂蜜", code: "コード", harvest: (y, n) => `${y}年 · 第${n}採蜜`,
    button: "お客様専用ページを開く", note: "お客様専用ページでコードを入力すると、蜂蜜の情報をご覧いただけます。",
    space: "お客様専用ページ", defaultSubject: "Maya l’abdel® のコード", line: (v, y, n, ref) => `${v}（${y}年、第${n}採蜜）：${ref}`,
  },
  ko: {
    title: "고객님의 코드", validity: "코드는 처음 사용한 날부터 6개월간 유효합니다.",
    subject: (name, year) => `Maya l’abdel® ${name}${year ? ` — ${year}년 수확` : ""}`,
    message: (name, many, harvest) => `안녕하세요.\n\n${name}${harvest ? `(${harvest.year}년, 제${harvest.number} 수확)` : ""} ${many ? "제품 코드 목록을" : "제품 코드를"} 보내드립니다.\n\n감사합니다.\nMaya l’abdel®`,
    honey: "꿀", code: "코드", harvest: (y, n) => `${y}년 · 제${n} 수확`,
    button: "고객 전용 공간 열기", note: "고객 전용 공간에 코드를 입력하면 꿀 정보를 확인할 수 있습니다.",
    space: "고객 전용 공간", defaultSubject: "Maya l’abdel® 코드", line: (v, y, n, ref) => `${v} (${y}년, 제${n} 수확): ${ref}`,
  },
};
export function emailText(lang) {
  return EMAIL[langOf(lang)];
}
