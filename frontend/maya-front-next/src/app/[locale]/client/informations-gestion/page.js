"use client";

// Espace client (V2 du module /gestion) : le client saisit le CODE GRAVÉ de son coffret (format officiel 001-049/312) et
// voit UNIQUEMENT les informations de son miel, par miel / année / récolte.
// Aucun accès à /admin. Le lien envoyé peut porter le code dans le fragment
// (#code=…), qui n'est jamais transmis au serveur ni journalisé ; il est
// effacé de la barre d'adresse dès la lecture.

import { useCallback, useEffect, useState } from "react";
import NextLink from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import UsedCodeNotice from "@/components/UsedCodeNotice";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import { translateWeather, localizedVarietyText } from "@/lib/gestion/i18n.mjs";
import { APIARY_TEXT, SECTORS, RELIEFS, ENVIRONMENTS, ACCESS_MODES, DIFFICULTIES, labelOf } from "@/lib/gestion/apiary.mjs";

const T = {
  fr: { validity: "Votre code est valable 6 mois à compter de sa première utilisation.", ambiguous: "Ce code existe dans plusieurs récoltes : choisissez celle de votre bocal.", title: "Espace client", intro: "Saisissez le code reçu pour consulter les informations de votre miel.", code: "Votre code", submit: "Consulter", loading: "Vérification…", notFound: "Code inconnu ou inactif.", tooMany: "Trop de tentatives. Réessayez dans quelques minutes.", error: "Service momentanément indisponible.", year: "Année", harvest: "Récolte", harvestNo: "n°", date: "Date", schedule: "Horaires", weather: "Météo", temperature: "Température", humidity: "Humidité", place: "Lieu", altitude: "Altitude", terroir: "Terroir", references: "Vos codes produit", analyses: "Analyses", view: "Consulter", download: "Télécharger", noDoc: "Aucune analyse n’est encore associée à ce miel.", other: "Saisir un autre code", privacy: "Ce code est personnel : ne le partagez pas." },
  en: { validity: "Your code is valid for 6 months from its first use.", ambiguous: "This code exists in several harvests: choose the one on your jar.", title: "Client area", intro: "Enter the code you received to view your honey’s information.", code: "Your code", submit: "View", loading: "Checking…", notFound: "Unknown or inactive code.", tooMany: "Too many attempts. Please try again in a few minutes.", error: "Service temporarily unavailable.", year: "Year", harvest: "Harvest", harvestNo: "no.", date: "Date", schedule: "Time", weather: "Weather", temperature: "Temperature", humidity: "Humidity", place: "Place", altitude: "Altitude", terroir: "Terroir", references: "Your product codes", analyses: "Analyses", view: "View", download: "Download", noDoc: "No analysis is linked to this honey yet.", other: "Enter another code", privacy: "This code is personal: do not share it." },
  ar: { validity: "رمزك صالح لمدة 6 أشهر ابتداءً من أول استخدام له.", ambiguous: "هذا الرمز موجود في عدة حصادات: اختر حصاد برطمانك.", title: "فضاء العميل", intro: "أدخل الرمز الذي تلقيته للاطلاع على معلومات عسلك.", code: "رمزك", submit: "اطّلاع", loading: "جارٍ التحقق…", notFound: "رمز غير معروف أو غير نشط.", tooMany: "محاولات كثيرة. يرجى المحاولة بعد بضع دقائق.", error: "الخدمة غير متاحة مؤقتًا.", year: "السنة", harvest: "الحصاد", harvestNo: "رقم", date: "التاريخ", schedule: "التوقيت", weather: "الطقس", temperature: "الحرارة", humidity: "الرطوبة", place: "المكان", altitude: "الارتفاع", terroir: "الموطن", references: "رموز منتجاتك", analyses: "التحاليل", view: "اطّلاع", download: "تنزيل", noDoc: "لا يوجد تحليل مرتبط بهذا العسل بعد.", other: "إدخال رمز آخر", privacy: "هذا الرمز شخصي: لا تشاركه.", dir: "rtl" },
  zh: { validity: "您的编号自首次使用起 6 个月内有效。", ambiguous: "此编号存在于多次采收中：请选择您这瓶蜂蜜的采收。", title: "客户专区", intro: "请输入您收到的代码，查看您的蜂蜜信息。", code: "您的代码", submit: "查看", loading: "正在验证…", notFound: "代码无效或未启用。", tooMany: "尝试次数过多，请几分钟后再试。", error: "服务暂时不可用。", year: "年份", harvest: "采收", harvestNo: "第", date: "日期", schedule: "时间", weather: "天气", temperature: "温度", humidity: "湿度", place: "地点", altitude: "海拔", terroir: "风土", references: "您的产品编号", analyses: "检测报告", view: "查看", download: "下载", noDoc: "该蜂蜜暂无关联的检测报告。", other: "输入其他代码", privacy: "此代码为个人专用，请勿分享。" },
  ja: { validity: "コードは初回ご利用から6か月間有効です。", ambiguous: "このコードは複数の採蜜に存在します。お手元の瓶の採蜜を選んでください。", title: "お客様専用ページ", intro: "受け取ったコードを入力して、蜂蜜の情報をご覧ください。", code: "コード", submit: "表示", loading: "確認中…", notFound: "コードが無効です。", tooMany: "試行回数が多すぎます。数分後に再度お試しください。", error: "現在ご利用いただけません。", year: "年", harvest: "採蜜", harvestNo: "第", date: "日付", schedule: "時間", weather: "天気", temperature: "気温", humidity: "湿度", place: "場所", altitude: "標高", terroir: "テロワール", references: "製品コード", analyses: "分析報告", view: "表示", download: "ダウンロード", noDoc: "この蜂蜜に関連する分析はまだありません。", other: "別のコードを入力", privacy: "このコードは個人用です。共有しないでください。" },
  ko: { validity: "코드는 처음 사용한 날부터 6개월간 유효합니다.", ambiguous: "이 코드는 여러 수확에 존재합니다. 병에 해당하는 수확을 선택하세요.", title: "고객 전용 공간", intro: "받으신 코드를 입력하여 꿀 정보를 확인하세요.", code: "코드", submit: "조회", loading: "확인 중…", notFound: "알 수 없거나 비활성화된 코드입니다.", tooMany: "시도 횟수가 너무 많습니다. 몇 분 후 다시 시도하세요.", error: "일시적으로 서비스를 이용할 수 없습니다.", year: "연도", harvest: "수확", harvestNo: "제", date: "날짜", schedule: "시간", weather: "날씨", temperature: "기온", humidity: "습도", place: "장소", altitude: "고도", terroir: "테루아", references: "제품 코드", analyses: "분석 보고서", view: "보기", download: "다운로드", noDoc: "이 꿀에 연결된 분석이 아직 없습니다.", other: "다른 코드 입력", privacy: "이 코드는 개인용입니다. 공유하지 마세요." },
};
const LOCALE = { fr: "fr-FR", en: "en-GB", ar: "ar", zh: "zh-CN", ja: "ja-JP", ko: "ko-KR" };

function harvestLabel(t, lang, n) {
  if (lang === "fr") return n === 1 ? "1re récolte" : `${n}e récolte`;
  if (lang === "en") return `${t.harvest} ${t.harvestNo} ${n}`;
  if (lang === "zh" || lang === "ja" || lang === "ko") return `${t.harvestNo}${n} ${t.harvest}`;
  return `${t.harvest} ${t.harvestNo} ${n}`;
}

// Ancienne clé (code gardé dans l'onglet) : effacée, la session est désormais serveur.
const KEEP = "maya-client-code";

// Section II — chiffres de la récolte (saisis ou calculés ; masqués s'ils sont vides).
const PROD = {
  fr: { period: "Période", hivesVisited: "Ruches visitées", hivesProductive: "Ruches productrices", rawHoneyKg: "Miel récolté", packagedKg: "Miel conditionné", jarsTotal: "Bocaux de la récolte", boxesCount: "Coffrets de la récolte", varietyJars: "Bocaux de cette variété", unitWeightG: "Poids d’un bocal", month: "Mois" },
  en: { period: "Period", hivesVisited: "Hives visited", hivesProductive: "Productive hives", rawHoneyKg: "Honey harvested", packagedKg: "Honey jarred", jarsTotal: "Jars in the harvest", boxesCount: "Boxes in the harvest", varietyJars: "Jars of this variety", unitWeightG: "Jar weight", month: "Month" },
  ar: { period: "الفترة", hivesVisited: "الخلايا التي تمت زيارتها", hivesProductive: "الخلايا المنتجة", rawHoneyKg: "العسل المحصود", packagedKg: "العسل المعبأ", jarsTotal: "برطمانات الحصاد", boxesCount: "علب الحصاد", varietyJars: "برطمانات هذا الصنف", unitWeightG: "وزن البرطمان", month: "الشهر" },
  zh: { period: "时期", hivesVisited: "巡查蜂箱", hivesProductive: "产蜜蜂箱", rawHoneyKg: "采收蜂蜜", packagedKg: "装瓶蜂蜜", jarsTotal: "本次采收瓶数", boxesCount: "本次采收礼盒数", varietyJars: "该品种瓶数", unitWeightG: "每瓶重量", month: "月份" },
  ja: { period: "時期", hivesVisited: "巡回した巣箱", hivesProductive: "採蜜できた巣箱", rawHoneyKg: "採蜜量", packagedKg: "瓶詰め量", jarsTotal: "採蜜全体の瓶数", boxesCount: "採蜜全体の化粧箱数", varietyJars: "この品種の瓶数", unitWeightG: "1瓶の重量", month: "月" },
  ko: { period: "시기", hivesVisited: "방문한 벌통", hivesProductive: "생산 벌통", rawHoneyKg: "수확한 꿀", packagedKg: "병입한 꿀", jarsTotal: "수확 전체 병 수", boxesCount: "수확 전체 상자 수", varietyJars: "이 품종의 병 수", unitWeightG: "병당 무게", month: "월" },
};
const fmtNum = (n, lang) => { try { return new Intl.NumberFormat(LOCALE[lang] || "fr-FR", { maximumFractionDigits: 2 }).format(n); } catch { return String(n); } };

function Row({ label, children, ltr }) {
  return <div className="ci-row"><b>{label}</b><span dir={ltr ? "ltr" : undefined}>{children}</span></div>;
}

/** Sections II à V du passeport : production, origine, environnement, accès (champs vides masqués). */
function Passport({ p, lang }) {
  const P = PROD[lang] || PROD.fr;
  const A = APIARY_TEXT[lang] || APIARY_TEXT.fr;
  const pr = p.production || {};
  const ap = p.apiary || {};
  const ac = ap.access || {};
  const has = (v) => v !== undefined && v !== null && v !== "";
  const list = (keys, dict, other) => [...(keys || []).map((k) => labelOf(dict, k, lang)), other].filter(Boolean).join(" · ");
  const origin = [ap.name, ap.territory, ap.sector, ap.commune, ap.city, ap.place, ap.area, ap.altitudeM, ap.botanicalOrigin, ap.terroir, ap.description, ap.geoDescription].some(has);
  const nature = [ap.reliefs?.length, ap.environments?.length, ap.reliefOther, ap.environmentOther, ap.flora, ap.melliferous, ap.ecology, ap.natureDescription].some((v) => v && has(v));
  const features = [ac.slopes && A.slopes, ac.ravines && A.ravines, ac.ramparts && A.ramparts].filter(Boolean).join(" · ");
  return (
    <>
      {has(pr.period) && <Row label={P.period}>{pr.period}</Row>}
      {has(pr.description) && <p className="ci-desc" dir="auto" style={{ marginTop: 8 }}>{pr.description}</p>}
      {has(pr.hivesVisited) && <Row label={P.hivesVisited} ltr>{fmtNum(pr.hivesVisited, lang)}</Row>}
      {has(pr.hivesProductive) && <Row label={P.hivesProductive} ltr>{fmtNum(pr.hivesProductive, lang)}</Row>}
      {has(pr.rawHoneyKg) && <Row label={P.rawHoneyKg} ltr>{fmtNum(pr.rawHoneyKg, lang)} kg</Row>}
      {has(pr.packagedKg) && <Row label={P.packagedKg} ltr>{fmtNum(pr.packagedKg, lang)} kg</Row>}
      {has(pr.jarsTotal) && <Row label={P.jarsTotal} ltr>{fmtNum(pr.jarsTotal, lang)}</Row>}
      {has(pr.boxesCount) && <Row label={P.boxesCount} ltr>{fmtNum(pr.boxesCount, lang)}</Row>}
      {has(pr.varietyJars) && <Row label={P.varietyJars} ltr>{fmtNum(pr.varietyJars, lang)}</Row>}
      {has(pr.unitWeightG) && <Row label={P.unitWeightG} ltr>{fmtNum(pr.unitWeightG, lang)} g</Row>}
      {origin && (
        <div className="ci-sub">
          <p className="ci-sub-title">{A.origin}</p>
          {/* Noms propres des ruchers et lieux-dits : jamais traduits. */}
          {has(ap.name) && <Row label={A.apiary}>{ap.name}</Row>}
          {has(ap.territory) && <Row label={A.territory}>{ap.territory}</Row>}
          {has(ap.sector) && <Row label={A.sector}>{labelOf(SECTORS, ap.sector, lang)}</Row>}
          {has(ap.commune) && <Row label={A.commune}>{ap.commune}</Row>}
          {has(ap.city) && <Row label={A.city}>{ap.city}</Row>}
          {has(ap.place) && <Row label={A.place}>{ap.place}</Row>}
          {has(ap.area) && <Row label={A.area}>{ap.area}</Row>}
          {has(ap.altitudeM) && <Row label={A.altitude} ltr>{fmtNum(ap.altitudeM, lang)} {A.m}</Row>}
          {has(ap.botanicalOrigin) && <Row label={A.botanical}>{ap.botanicalOrigin}</Row>}
          {has(ap.terroir) && <Row label={A.terroir}>{ap.terroir}</Row>}
          {has(ap.description) && <p className="ci-desc" dir="auto">{ap.description}</p>}
          {has(ap.geoDescription) && <p className="ci-desc" dir="auto">{ap.geoDescription}</p>}
        </div>
      )}
      {nature && (
        <div className="ci-sub">
          <p className="ci-sub-title">{A.nature}</p>
          {(ap.reliefs?.length > 0 || has(ap.reliefOther)) && <Row label={A.relief}>{list(ap.reliefs, RELIEFS, ap.reliefOther)}</Row>}
          {(ap.environments?.length > 0 || has(ap.environmentOther)) && <Row label={A.environment}>{list(ap.environments, ENVIRONMENTS, ap.environmentOther)}</Row>}
          {has(ap.flora) && <Row label={A.flora}>{ap.flora}</Row>}
          {has(ap.melliferous) && <Row label={A.melliferous}>{ap.melliferous}</Row>}
          {has(ap.ecology) && <Row label={A.ecology}>{ap.ecology}</Row>}
          {has(ap.natureDescription) && <p className="ci-desc" dir="auto">{ap.natureDescription}</p>}
        </div>
      )}
      {Object.keys(ac).length > 0 && (
        <div className="ci-sub">
          <p className="ci-sub-title">{A.access}</p>
          {(ac.modes?.length > 0 || has(ac.modeOther)) && <Row label={A.modes}>{list(ac.modes, ACCESS_MODES, ac.modeOther)}</Row>}
          {has(ac.walkMinutes) && <Row label={A.walk} ltr>{fmtNum(ac.walkMinutes, lang)} {A.minutes}</Row>}
          {has(ac.distanceKm) && <Row label={A.distance} ltr>{fmtNum(ac.distanceKm, lang)} {A.km}</Row>}
          {has(ac.dropM) && <Row label={A.drop} ltr>{fmtNum(ac.dropM, lang)} {A.m}</Row>}
          {has(ac.difficulty) && <Row label={A.difficulty}>{labelOf(DIFFICULTIES, ac.difficulty, lang)}</Row>}
          {has(ac.terrain) && <Row label={A.terrain}>{ac.terrain}</Row>}
          {features && <Row label={A.features}>{features}</Row>}
          {has(ac.description) && <p className="ci-desc" dir="auto">{ac.description}</p>}
        </div>
      )}
    </>
  );
}

// Section VI — rapports d'analyses (visionneuse, téléchargement, résultats vérifiés).
const REPORT = {
  fr: { view: "Consulter le rapport", close: "Fermer le rapport", newTab: "Ouvrir dans un nouvel onglet", download: "Télécharger le rapport PDF", ref: "Rapport n°", analysis: "Analyse", result: "Résultat", source: "Valeurs reprises du rapport original du laboratoire, qui fait foi." },
  en: { view: "View the report", close: "Close the report", newTab: "Open in a new tab", download: "Download the PDF report", ref: "Report no.", analysis: "Analysis", result: "Result", source: "Values taken from the laboratory’s original report, which is authoritative." },
  ar: { view: "الاطلاع على التقرير", close: "إغلاق التقرير", newTab: "فتح في علامة تبويب جديدة", download: "تنزيل التقرير بصيغة PDF", ref: "تقرير رقم", analysis: "التحليل", result: "النتيجة", source: "قيم مأخوذة من التقرير الأصلي للمختبر، وهو المرجع المعتمد." },
  zh: { view: "查看报告", close: "关闭报告", newTab: "在新标签页中打开", download: "下载 PDF 报告", ref: "报告编号", analysis: "检测项目", result: "结果", source: "数值取自实验室原始报告，以原始报告为准。" },
  ja: { view: "報告書を見る", close: "報告書を閉じる", newTab: "新しいタブで開く", download: "PDF報告書をダウンロード", ref: "報告書番号", analysis: "分析項目", result: "結果", source: "数値は分析機関の原本報告書から転記したもので、原本が正式なものです。" },
  ko: { view: "보고서 보기", close: "보고서 닫기", newTab: "새 탭에서 열기", download: "PDF 보고서 다운로드", ref: "보고서 번호", analysis: "분석 항목", result: "결과", source: "실험실 원본 보고서에서 옮긴 값이며, 원본이 기준입니다." },
};

// Section VII — validité de l'accès (6 mois à compter de la première connexion).
const ACCESS = {
  fr: { title: "Validité de votre accès", text: "Votre espace de traçabilité est accessible pendant six mois à compter de votre première connexion. Durant cette période, vous pouvez consulter et télécharger les informations et rapports d’analyses relatifs à votre miel.", first: "Première connexion", until: "Accessible jusqu’au", download: "Pensez à télécharger vos rapports d’analyses avant cette date." },
  en: { title: "Validity of your access", text: "Your traceability area is available for six months from your first sign-in. During this period, you can view and download the information and analysis reports for your honey.", first: "First sign-in", until: "Available until", download: "Remember to download your analysis reports before this date." },
  ar: { title: "صلاحية وصولك", text: "يمكنك الوصول إلى فضاء التتبع لمدة ستة أشهر ابتداءً من أول تسجيل دخول. خلال هذه الفترة، يمكنك الاطلاع على المعلومات وتقارير التحاليل الخاصة بعسلك وتنزيلها.", first: "أول تسجيل دخول", until: "متاح حتى", download: "احرص على تنزيل تقارير التحاليل قبل هذا التاريخ." },
  zh: { title: "访问有效期", text: "自首次登录起六个月内，您可访问溯源专区，查看并下载与您的蜂蜜相关的信息和检测报告。", first: "首次登录", until: "有效期至", download: "请在此日期前下载您的检测报告。" },
  ja: { title: "アクセスの有効期限", text: "トレーサビリティページは初回ログインから6か月間ご利用いただけます。この期間中、蜂蜜に関する情報と分析報告書を閲覧・ダウンロードできます。", first: "初回ログイン", until: "有効期限", download: "この日付までに分析報告書をダウンロードしてください。" },
  ko: { title: "접근 유효 기간", text: "추적 공간은 첫 로그인부터 6개월 동안 이용할 수 있습니다. 이 기간 동안 꿀에 관한 정보와 분석 보고서를 열람하고 다운로드할 수 있습니다.", first: "첫 로그인", until: "이용 가능 기한", download: "이 날짜 전에 분석 보고서를 다운로드하세요." },
};

// Relief (rayon de 1 km) et climat (12 derniers mois) du lieu de récolte,
// sans point GPS ni adresse (protection des ruchers).
const TERRAIN = {
  fr: { relief: "Relief (rayon de 1 km)", climate: "Climat (12 derniers mois)", drop: "dénivelé", slope: "pente", facing: "versant", year: "an", rain: "de pluie", kinds: { plat: "terrain plat", vallonne: "terrain vallonné", pentu: "terrain pentu", escarpe: "terrain escarpé" }, dirs: { N: "nord", NE: "nord-est", E: "est", SE: "sud-est", S: "sud", SO: "sud-ouest", O: "ouest", NO: "nord-ouest" } },
  en: { relief: "Terrain (1 km radius)", climate: "Climate (last 12 months)", drop: "elevation range", slope: "slope", facing: "facing", year: "year", rain: "of rain", kinds: { plat: "flat terrain", vallonne: "rolling terrain", pentu: "steep terrain", escarpe: "very steep terrain" }, dirs: { N: "north", NE: "north-east", E: "east", SE: "south-east", S: "south", SO: "south-west", O: "west", NO: "north-west" } },
  ar: { relief: "التضاريس (نطاق 1 كم)", climate: "المناخ (آخر 12 شهرًا)", drop: "فارق الارتفاع", slope: "الانحدار", facing: "السفح المتجه نحو", year: "السنة", rain: "من الأمطار", kinds: { plat: "أرض منبسطة", vallonne: "أرض متموجة", pentu: "أرض منحدرة", escarpe: "أرض شديدة الانحدار" }, dirs: { N: "الشمال", NE: "الشمال الشرقي", E: "الشرق", SE: "الجنوب الشرقي", S: "الجنوب", SO: "الجنوب الغربي", O: "الغرب", NO: "الشمال الغربي" } },
  zh: { relief: "地形（半径 1 公里）", climate: "气候（近 12 个月）", drop: "高差", slope: "坡度", facing: "坡向", year: "年", rain: "降雨", kinds: { plat: "平坦地形", vallonne: "丘陵地形", pentu: "陡坡地形", escarpe: "险峻地形" }, dirs: { N: "北", NE: "东北", E: "东", SE: "东南", S: "南", SO: "西南", O: "西", NO: "西北" } },
  ja: { relief: "地形（半径1km）", climate: "気候（過去12か月）", drop: "標高差", slope: "傾斜", facing: "斜面の向き", year: "年", rain: "の降水量", kinds: { plat: "平坦な地形", vallonne: "起伏のある地形", pentu: "急傾斜の地形", escarpe: "険しい地形" }, dirs: { N: "北", NE: "北東", E: "東", SE: "南東", S: "南", SO: "南西", O: "西", NO: "北西" } },
  ko: { relief: "지형 (반경 1km)", climate: "기후 (최근 12개월)", drop: "고도차", slope: "경사", facing: "사면 방향", year: "년", rain: "강수량", kinds: { plat: "평탄한 지형", vallonne: "구릉 지형", pentu: "가파른 지형", escarpe: "험준한 지형" }, dirs: { N: "북", NE: "북동", E: "동", SE: "남동", S: "남", SO: "남서", O: "서", NO: "북서" } },
};
const monthName = (m, lang) => { try { return new Intl.DateTimeFormat(lang, { month: "long" }).format(new Date(2026, m - 1, 15)); } catch { return String(m); } };
function reliefLine(r, lang) {
  const T = TERRAIN[lang] || TERRAIN.fr;
  return [`${r.altitudeM} m`, `${r.minM}–${r.maxM} m`, `${T.drop} ${r.dropM} m`, `${T.slope} ${r.slopePct} %`, T.kinds[r.kind], r.exposure ? `${T.facing} ${T.dirs[r.exposure]}` : ""].filter(Boolean).join(" · ");
}
function climateLine(c, lang) {
  const T = TERRAIN[lang] || TERRAIN.fr;
  const range = c.coolestMonth && c.warmestMonth ? ` (${monthName(c.coolestMonth, lang)} ${c.coolestC} °C – ${monthName(c.warmestMonth, lang)} ${c.warmestC} °C)` : "";
  return `${c.annualMeanC} °C${range}${c.annualRainMm !== null && c.annualRainMm !== undefined ? ` · ${c.annualRainMm} mm ${T.rain} / ${T.year}` : ""}`;
}

export default function ClientInformationsPage() {
  const { currentLang } = useLanguage();
  const lang = T[currentLang] ? currentLang : "fr";
  const t = T[lang];
  const [code, setCode] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | ok | refused
  const [message, setMessage] = useState("");
  const [lastCode, setLastCode] = useState("");
  const [data, setData] = useState(null);

  const [choices, setChoices] = useState(null); // { code, list } si le code existe dans plusieurs récoltes
  // Administrateur connecté : bouton « Modifier l'espace » vers /admin/gestion (onglet Espace client).
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    let live = true;
    fetch("/api/admin/gestion/session", { cache: "no-store" }).then((r) => r.json()).then((d) => { if (live && d?.admin) setAdmin(true); }).catch(() => {});
    return () => { live = false; };
  }, []);
  const tr = (o) => (o && (o[lang] || o.fr)) || "";
  const A = ACCESS[lang] || ACCESS.fr;
  const R = REPORT[lang] || REPORT.fr;
  const [openDoc, setOpenDoc] = useState(null);

  const check = useCallback(async (value, choice = null) => {
    if (!value.trim()) return;
    setStatus("loading"); setMessage(""); setLastCode(value);
    try {
      const res = await fetch("/api/client/informations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: value, choice }) });
      const d = await res.json().catch(() => ({}));
      if (d.ok && d.ambiguous) { setChoices({ code: value, list: d.choices || [] }); setStatus("idle"); return; }
      if (d.ok) {
        // MAY-01 : le serveur a ouvert une session signée (cookie HttpOnly,
        // commun à toutes les langues) ; le code n'est gardé nulle part côté navigateur.
        setData(d); setChoices(null); setStatus("ok"); setCode("");
        return;
      }
      try { sessionStorage.removeItem(KEEP); } catch {}
      setStatus("refused");
      setMessage(d.reason === "too_many" ? "tooMany" : d.reason === "already_used" ? "alreadyUsed" : d.reason === "expired" ? "expired" : "notFound");
    } catch {
      setStatus("refused"); setMessage("error");
    }
  }, []);

  useEffect(() => {
    let id;
    const fromHash = () => {
      const m = window.location.hash.match(/code=([^&]+)/);
      if (!m) return;
      const value = decodeURIComponent(m[1]);
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      id = setTimeout(() => check(value), 0);
    };
    fromHash();
    if (!window.location.hash.includes("code=")) {
      // Changement de langue / retour sur la page : reprise par la session
      // serveur, sans ressaisie ni nouvelle utilisation du code.
      try { sessionStorage.removeItem(KEEP); } catch {}
      fetch("/api/client/informations", { cache: "no-store" }).then((r) => r.json()).then((d) => {
        if (d?.ok) { setData(d); setStatus("ok"); }
        else if (d?.reason === "expired") { setStatus("refused"); setMessage("expired"); }
      }).catch(() => {});
    }
    window.addEventListener("hashchange", fromHash);
    return () => { window.removeEventListener("hashchange", fromHash); clearTimeout(id); };
  }, [check]);

  const fmtDate = (d) => { try { return new Date(d).toLocaleDateString(LOCALE[lang]); } catch { return d; } };

  // Regroupement miel -> année/récolte.
  const honeys = [];
  for (const p of data?.products || []) {
    let h = honeys.find((x) => x.variety === p.variety);
    if (!h) { h = { ...p, harvests: [] }; honeys.push(h); }
    h.harvests.push(p);
  }

  return (
    <main className="ci-page" dir={t.dir || "ltr"}>
      <style>{`
        .ci-page { min-height:100vh; background:#0a0a0a; color:#f5f0e8; padding:120px 20px 80px; font-family:var(--font-cormorant, Georgia, serif); }
        .ci-wrap { max-width:760px; margin:0 auto; position:relative; }
        .ci-lang { display:flex; justify-content:center; margin:0 0 18px; }
        .ci-title { text-align:center; color:#d9a35f; font-size:15px; letter-spacing:.32em; text-transform:uppercase; margin:0 0 10px; }
        .ci-intro { text-align:center; color:rgba(245,240,232,.7); font-size:17px; margin:0 0 28px; }
        .ci-form { display:flex; flex-direction:column; align-items:center; gap:10px; max-width:360px; margin:0 auto; }
        .ci-label { font-size:11px; letter-spacing:.22em; text-transform:uppercase; color:rgba(217,163,95,.75); }
        .ci-input { width:100%; background:transparent; border:1px solid rgba(217,163,95,.35); border-radius:4px; padding:10px; font-size:17px; letter-spacing:.08em; color:#f5f0e8; text-align:center; font-family:monospace; outline:none; }
        .ci-input:focus { border-color:rgba(217,163,95,.85); }
        .ci-btn { border:1.5px solid rgba(217,163,95,.7); border-radius:9999px; padding:6px 20px; font-style:italic; color:#d9a35f; background:transparent; cursor:pointer; font-family:inherit; font-size:15px; }
        .ci-btn:disabled { opacity:.5; cursor:default; }
        .ci-msg { text-align:center; margin-top:18px; color:rgba(217,130,95,.9); }
        .ci-honey { border:1px solid rgba(217,163,95,.25); padding:22px; margin:0 0 26px; }
        .ci-welcome { text-align:center; font-style:italic; }
        .ci-block { margin:14px 0 0; }
        .ci-block-title { color:#d9a35f; font-weight:400; letter-spacing:.12em; text-transform:uppercase; font-size:clamp(13px, 3vw, 15px); margin:0 0 6px; }
        .ci-admin-edit { display:table; margin:0 auto 22px; border:1px solid #d9a35f; border-radius:999px; padding:10px 16px; background:rgba(0,0,0,.85); color:#f4c77c; font-style:italic; text-decoration:none; min-height:44px; line-height:24px; }
        .ci-space .ci-gallery img { aspect-ratio:auto; object-fit:contain; max-height:60vh; background:#000; }
        .ci-gallery { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:8px; margin:0 0 16px; }
        .ci-gallery img { width:100%; aspect-ratio:1/1; object-fit:cover; border:1px solid rgba(217,163,95,.3); display:block; }
        .ci-name { font-size:26px; margin:0; display:flex; align-items:center; gap:10px; }
        .ci-dot { width:12px; height:12px; border-radius:2px; display:inline-block; }
        .ci-sci { font-style:italic; color:rgba(217,163,95,.9); margin:2px 0 12px; }
        .ci-desc { color:rgba(245,240,232,.8); line-height:1.6; margin:0 0 10px; white-space:pre-wrap; }
        .ci-row { display:flex; gap:12px; padding:6px 0; border-top:1px solid rgba(217,163,95,.12); font-size:15px; }
        .ci-row b { color:rgba(217,163,95,.85); font-weight:400; text-transform:uppercase; letter-spacing:.12em; font-size:12px; min-width:120px; padding-top:2px; }
        .ci-harvest { margin-top:16px; }
        .ci-harvest-head { display:flex; gap:18px; background:rgba(217,163,95,.1); padding:8px 12px; color:#f4c77c; letter-spacing:.08em; }
        .ci-refs { font-family:monospace; color:#f4c77c; direction:ltr; }
        .ci-doc { display:flex; justify-content:space-between; gap:12px; padding:10px 0; border-top:1px solid rgba(217,163,95,.15); }
        .ci-doc a { color:#d9a35f; }
        .ci-choices { display:flex; flex-direction:column; align-items:center; gap:8px; }
        .ci-sub { margin-top:14px; }
        .ci-doc-wrap { border-top:1px solid rgba(217,163,95,.15); padding:4px 0 10px; }
        .ci-doc-wrap .ci-doc { border-top:0; flex-wrap:wrap; }
        .ci-doc-meta { display:block; font-size:13px; color:rgba(245,240,232,.6); }
        .ci-doc-actions { display:flex; gap:12px; flex-wrap:wrap; }
        .ci-link { background:none; border:0; padding:0; color:#d9a35f; text-decoration:underline; font:inherit; cursor:pointer; min-height:32px; }
        .ci-viewer { width:100%; height:70vh; border:1px solid rgba(217,163,95,.3); background:#fff; margin:6px 0; }
        .ci-scroll { overflow-x:auto; }
        .ci-results { width:100%; border-collapse:collapse; font-size:15px; margin-top:6px; }
        .ci-results th { text-align:start; color:rgba(217,163,95,.85); font-weight:400; letter-spacing:.12em; text-transform:uppercase; font-size:12px; padding:4px 8px 4px 0; }
        .ci-results td { border-top:1px solid rgba(217,163,95,.12); padding:5px 8px 5px 0; }
        .ci-sub-title { color:#d9a35f; letter-spacing:.18em; text-transform:uppercase; font-size:12px; margin:0 0 4px; }
        .ci-row span { min-width:0; overflow-wrap:anywhere; }
        @media (max-width:520px) { .ci-row { flex-direction:column; gap:2px; } .ci-row b { min-width:0; } }
        .ci-note { text-align:center; font-size:13px; color:rgba(245,240,232,.45); margin-top:18px; }
      `}</style>
      <div className="ci-wrap">
        {/* Même rond drapeau que le site : le client choisit sa langue ici. */}
        <div className="ci-lang"><LanguageSwitcher size={30} /></div>
        <h1 className="ci-title">{t.title}</h1>
        {status !== "ok" && (
          <>
            <p className="ci-intro">{t.intro}</p>
            <form className="ci-form" onSubmit={(e) => { e.preventDefault(); check(code); }}>
              <label className="ci-label" htmlFor="ci-code">{t.code}</label>
              <input id="ci-code" className="ci-input" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" spellCheck={false} dir="ltr" placeholder="001-049/312" />
              <button type="submit" className="ci-btn" disabled={status === "loading" || !code.trim()}>{status === "loading" ? t.loading : t.submit}</button>
            </form>
            <p className="ci-validity" style={{ textAlign: "center", fontStyle: "italic", fontSize: 14, color: "rgba(245,240,232,.6)", margin: "14px 0 0" }}>{t.validity}</p>
            {status === "refused" && (message === "alreadyUsed" || message === "expired") && <UsedCodeNotice code={lastCode} lang={lang} expired={message === "expired"} />}
            {status === "refused" && message !== "alreadyUsed" && message !== "expired" && <p className="ci-msg" role="alert">{t[message] || t.notFound}</p>}
            {choices && (
              <div className="ci-choices">
                <p className="ci-intro" style={{ margin: "22px 0 10px" }}>{t.ambiguous}</p>
                {choices.list.map((c) => (
                  <button key={c.choice} type="button" className="ci-btn" disabled={status === "loading"} onClick={() => check(choices.code, c.choice)}>
                    {c.variety} · {t.year} {c.year} · {c.harvestNumber ? harvestLabel(t, lang, c.harvestNumber) : ""}
                  </button>
                ))}
              </div>
            )}
            <p className="ci-note">{t.privacy}</p>
          </>
        )}

        {admin && <NextLink className="ci-admin-edit" href="/admin/gestion?onglet=espace">Modifier l&apos;espace (administration)</NextLink>}
        {status === "ok" && data && (
          <>
            {data.space && (tr(data.space.welcome) || data.space.images?.length > 0 || data.space.blocks?.length > 0) && (
              <section className="ci-honey ci-space">
                {tr(data.space.welcome) && <p className="ci-desc ci-welcome" dir="auto">{tr(data.space.welcome)}</p>}
                {data.space.images?.length > 0 && (
                  <div className="ci-gallery">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {data.space.images.map((img, k) => <img key={k} src={img.url} alt={img.alt} loading="lazy" />)}
                  </div>
                )}
                {data.space.blocks?.map((b, k) => (
                  <div key={k} className="ci-block">
                    {tr(b.title) && <h2 className="ci-block-title" dir="auto">{tr(b.title)}</h2>}
                    {tr(b.text) && <p className="ci-desc" dir="auto">{tr(b.text)}</p>}
                  </div>
                ))}
              </section>
            )}
            {honeys.map((h, i) => (
              <section key={i} className="ci-honey">
                {h.images?.length > 0 && (
                  <div className="ci-gallery">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {h.images.map((img, k) => <img key={k} src={img.url} alt={img.alt} loading="lazy" />)}
                  </div>
                )}
                <h2 className="ci-name">{h.color && <span className="ci-dot" style={{ background: h.color }} />}{h.variety}</h2>
                {h.scientificName && <p className="ci-sci">{h.scientificName}</p>}
                {localizedVarietyText(h, "description", lang) && <p className="ci-desc">{localizedVarietyText(h, "description", lang)}</p>}
                {localizedVarietyText(h, "terroir", lang) && <div className="ci-row"><b>{t.terroir}</b><span>{localizedVarietyText(h, "terroir", lang)}</span></div>}
                {h.harvests.map((p, k) => (
                  <div key={k} className="ci-harvest">
                    <div className="ci-harvest-head"><span>{t.year} {p.year}</span><span>{p.harvestNumber ? harvestLabel(t, lang, p.harvestNumber) : ""}</span></div>
                    {p.harvestDate && <div className="ci-row"><b>{t.date}</b><span>{fmtDate(p.harvestDate)}</span></div>}
                    {p.harvest?.startTime && <div className="ci-row"><b>{t.schedule}</b><span dir="ltr">{p.harvest.startTime}{p.harvest.endTime ? ` – ${p.harvest.endTime}` : ""}</span></div>}
                    {p.harvest?.weather && <div className="ci-row"><b>{t.weather}</b><span>{translateWeather(p.harvest.weather, lang)}</span></div>}
                    {p.harvest?.temperatureC !== null && p.harvest?.temperatureC !== undefined && <div className="ci-row"><b>{t.temperature}</b><span dir="ltr">{p.harvest.temperatureC} °C</span></div>}
                    {p.harvest?.humidityPct !== null && p.harvest?.humidityPct !== undefined && <div className="ci-row"><b>{t.humidity}</b><span dir="ltr">{p.harvest.humidityPct} %</span></div>}
                    {p.harvest?.place && <div className="ci-row"><b>{t.place}</b><span>{p.harvest.place}</span></div>}
                    {p.harvest?.altitude && !p.apiary?.altitudeM && <div className="ci-row"><b>{t.altitude}</b><span>{p.harvest.altitude}</span></div>}
                    {p.harvest?.terrain?.relief && <div className="ci-row"><b>{TERRAIN[lang]?.relief || TERRAIN.fr.relief}</b><span>{reliefLine(p.harvest.terrain.relief, lang)}</span></div>}
                    {p.harvest?.terrain?.climate && <div className="ci-row"><b>{TERRAIN[lang]?.climate || TERRAIN.fr.climate}</b><span>{climateLine(p.harvest.terrain.climate, lang)}</span></div>}
                    <Passport p={p} lang={lang} />
                    {p.references?.length > 0 && <div className="ci-row"><b>{t.references}</b><span className="ci-refs">{p.references.join(", ")}{p.referenceCount > p.references.length ? ` … (${p.referenceCount})` : ""}</span></div>}
                  </div>
                ))}
              </section>
            ))}
            <section className="ci-honey">
              <p className="ci-title" style={{ textAlign: "start", letterSpacing: ".2em" }}>{t.analyses}</p>
              {data.documents.length === 0 && <p className="ci-desc">{t.noDoc}</p>}
              {data.documents.map((d, i) => (
                <div key={i} className="ci-doc-wrap">
                  <div className="ci-doc">
                    <span>
                      {d.label}{d.date ? ` · ${fmtDate(d.date)}` : ""}
                      {(d.laboratory || d.reference) && <span className="ci-doc-meta">{[d.laboratory, d.reference && `${R.ref} ${d.reference}`].filter(Boolean).join(" · ")}</span>}
                    </span>
                    <span className="ci-doc-actions">
                      <button type="button" className="ci-link" aria-expanded={openDoc === i} onClick={() => setOpenDoc(openDoc === i ? null : i)}>{openDoc === i ? R.close : R.view}</button>
                      <a href={d.url} target="_blank" rel="noopener noreferrer">{R.newTab}</a>
                      {d.downloadUrl && <a href={d.downloadUrl}>{R.download}</a>}
                    </span>
                  </div>
                  {/* Visionneuse intégrée ; sur les téléphones qui n'affichent pas les PDF intégrés, le lien « nouvel onglet » prend le relais. */}
                  {openDoc === i && <iframe className="ci-viewer" src={d.url} title={d.label} />}
                  {d.results?.length > 0 && (
                    <div className="ci-scroll">
                      <table className="ci-results">
                        <thead><tr><th>{R.analysis}</th><th>{R.result}</th></tr></thead>
                        <tbody>
                          {d.results.map((r, k) => (
                            <tr key={k}><td dir="auto">{r.name}</td><td dir="ltr">{r.sign}{r.value}{r.uncertainty ? ` (± ${r.uncertainty})` : ""}{r.unit ? ` ${r.unit}` : ""}{r.detail ? ` ${r.detail}` : ""}</td></tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="ci-note" style={{ textAlign: "start" }}>{R.source}</p>
                    </div>
                  )}
                </div>
              ))}
            </section>
            {data.access?.expiresAt && (
              <section className="ci-honey ci-access">
                <p className="ci-title" style={{ textAlign: "start", letterSpacing: ".2em" }}>{A.title}</p>
                <p className="ci-desc">{A.text}</p>
                {data.access.firstAccessAt && <div className="ci-row"><b>{A.first}</b><span>{fmtDate(data.access.firstAccessAt)}</span></div>}
                <div className="ci-row"><b>{A.until}</b><span>{fmtDate(data.access.expiresAt)}</span></div>
                {data.documents.length > 0 && <p className="ci-desc" style={{ marginTop: 10, fontStyle: "italic" }}>{A.download}</p>}
              </section>
            )}
            <p style={{ textAlign: "center" }}><button type="button" className="ci-btn" onClick={() => { fetch("/api/client/informations", { method: "DELETE" }).catch(() => {}); setData(null); setChoices(null); setStatus("idle"); }}>{t.other}</button></p>
          </>
        )}
      </div>
    </main>
  );
}
