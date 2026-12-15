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
import ClientVerify from "./ClientVerify";
import { translateWeather, localizedVarietyText } from "@/lib/gestion/i18n.mjs";
import { APIARY_TEXT, SECTORS, RELIEFS, ENVIRONMENTS, ACCESS_MODES, DIFFICULTIES, labelOf } from "@/lib/gestion/apiary.mjs";
import RuchesTroncs from "@/components/client/RuchesTroncs";

const T = {
  fr: { validity: "Votre code est valable 6 mois à compter de sa première utilisation.", ambiguous: "Ce code existe dans plusieurs récoltes : choisissez celle de votre bocal.", title: "Espace client", intro: "Saisissez le code reçu pour consulter les informations de votre miel.", code: "Votre code", submit: "Consulter", loading: "Vérification…", notFound: "Code inconnu ou inactif.", tooMany: "Trop de tentatives. Réessayez dans quelques minutes.", error: "Service momentanément indisponible.", year: "Année", harvest: "Récolte", harvestNo: "n°", date: "Date", schedule: "Horaires", weather: "Météo", temperature: "Température", humidity: "Humidité", place: "Lieu", altitude: "Altitude", terroir: "Terroir", references: "Vos codes produit", analyses: "Analyses", view: "Consulter", download: "Télécharger", noDoc: "Aucune analyse n’est encore associée à ce miel.", other: "Saisir un autre code", privacy: "Ce code est personnel : ne le partagez pas.", privateAccess: "Accéder à mon accès privé" },
  en: { validity: "Your code is valid for 6 months from its first use.", ambiguous: "This code exists in several harvests: choose the one on your jar.", title: "Client area", intro: "Enter the code you received to view your honey’s information.", code: "Your code", submit: "View", loading: "Checking…", notFound: "Unknown or inactive code.", tooMany: "Too many attempts. Please try again in a few minutes.", error: "Service temporarily unavailable.", year: "Year", harvest: "Harvest", harvestNo: "no.", date: "Date", schedule: "Time", weather: "Weather", temperature: "Temperature", humidity: "Humidity", place: "Place", altitude: "Altitude", terroir: "Terroir", references: "Your product codes", analyses: "Analyses", view: "View", download: "Download", noDoc: "No analysis is linked to this honey yet.", other: "Enter another code", privacy: "This code is personal: do not share it.", privateAccess: "Access my private area" },
  ar: { validity: "رمزك صالح لمدة 6 أشهر ابتداءً من أول استخدام له.", ambiguous: "هذا الرمز موجود في عدة حصادات: اختر حصاد برطمانك.", title: "فضاء العميل", intro: "أدخل الرمز الذي تلقيته للاطلاع على معلومات عسلك.", code: "رمزك", submit: "اطّلاع", loading: "جارٍ التحقق…", notFound: "رمز غير معروف أو غير نشط.", tooMany: "محاولات كثيرة. يرجى المحاولة بعد بضع دقائق.", error: "الخدمة غير متاحة مؤقتًا.", year: "السنة", harvest: "الحصاد", harvestNo: "رقم", date: "التاريخ", schedule: "التوقيت", weather: "الطقس", temperature: "الحرارة", humidity: "الرطوبة", place: "المكان", altitude: "الارتفاع", terroir: "الموطن", references: "رموز منتجاتك", analyses: "التحاليل", view: "اطّلاع", download: "تنزيل", noDoc: "لا يوجد تحليل مرتبط بهذا العسل بعد.", other: "إدخال رمز آخر", privacy: "هذا الرمز شخصي: لا تشاركه.", privateAccess: "الوصول إلى مساحتي الخاصة", dir: "rtl" },
  zh: { validity: "您的编号自首次使用起 6 个月内有效。", ambiguous: "此编号存在于多次采收中：请选择您这瓶蜂蜜的采收。", title: "客户专区", intro: "请输入您收到的代码，查看您的蜂蜜信息。", code: "您的代码", submit: "查看", loading: "正在验证…", notFound: "代码无效或未启用。", tooMany: "尝试次数过多，请几分钟后再试。", error: "服务暂时不可用。", year: "年份", harvest: "采收", harvestNo: "第", date: "日期", schedule: "时间", weather: "天气", temperature: "温度", humidity: "湿度", place: "地点", altitude: "海拔", terroir: "风土", references: "您的产品编号", analyses: "检测报告", view: "查看", download: "下载", noDoc: "该蜂蜜暂无关联的检测报告。", other: "输入其他代码", privacy: "此代码为个人专用，请勿分享。", privateAccess: "访问我的私人空间" },
  ja: { validity: "コードは初回ご利用から6か月間有効です。", ambiguous: "このコードは複数の採蜜に存在します。お手元の瓶の採蜜を選んでください。", title: "お客様専用ページ", intro: "受け取ったコードを入力して、蜂蜜の情報をご覧ください。", code: "コード", submit: "表示", loading: "確認中…", notFound: "コードが無効です。", tooMany: "試行回数が多すぎます。数分後に再度お試しください。", error: "現在ご利用いただけません。", year: "年", harvest: "採蜜", harvestNo: "第", date: "日付", schedule: "時間", weather: "天気", temperature: "気温", humidity: "湿度", place: "場所", altitude: "標高", terroir: "テロワール", references: "製品コード", analyses: "分析報告", view: "表示", download: "ダウンロード", noDoc: "この蜂蜜に関連する分析はまだありません。", other: "別のコードを入力", privacy: "このコードは個人用です。共有しないでください。", privateAccess: "マイプライベートスペースにアクセス" },
  ko: { validity: "코드는 처음 사용한 날부터 6개월간 유효합니다.", ambiguous: "이 코드는 여러 수확에 존재합니다. 병에 해당하는 수확을 선택하세요.", title: "고객 전용 공간", intro: "받으신 코드를 입력하여 꿀 정보를 확인하세요.", code: "코드", submit: "조회", loading: "확인 중…", notFound: "알 수 없거나 비활성화된 코드입니다.", tooMany: "시도 횟수가 너무 많습니다. 몇 분 후 다시 시도하세요.", error: "일시적으로 서비스를 이용할 수 없습니다.", year: "연도", harvest: "수확", harvestNo: "제", date: "날짜", schedule: "시간", weather: "날씨", temperature: "기온", humidity: "습도", place: "장소", altitude: "고도", terroir: "테루아", references: "제품 코드", analyses: "분석 보고서", view: "보기", download: "다운로드", noDoc: "이 꿀에 연결된 분석이 아직 없습니다.", other: "다른 코드 입력", privacy: "이 코드는 개인용입니다. 공유하지 마세요.", privateAccess: "나의 프라이빗 공간에 접속" },
};
const LOCALE = { fr: "fr-FR", en: "en-GB", ar: "ar", zh: "zh-CN", ja: "ja-JP", ko: "ko-KR" };

function harvestLabel(t, lang, n) {
  if (lang === "fr") return n === 1 ? "1re récolte" : `${n}e récolte`;
  if (lang === "en") return `${t.harvest} ${t.harvestNo} ${n}`;
  if (lang === "zh" || lang === "ja" || lang === "ko") return `${t.harvestNo}${n} ${t.harvest}`;
  return `${t.harvest} ${t.harvestNo} ${n}`;
}

// Code transmis par /acces-analyses-eurofins (stockage de l'onglet, jamais l'adresse) : lu une fois
// puis effacé ; la session est serveur.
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

// ── Fiches de miel (08/12) et carte Google Maps unique ──
const FICHE = {
  fr: { yours: "Votre miel", place: "Lieu de récolte", collection: "Collection", essence: "Essence de miel", boxEssence: "Essence du coffret", origin: "Origine", vintage: "Millésime", botanicalOrigin: "Origine botanique", characteristics: "Caractéristiques", botanical: "Informations botaniques", extra: "Informations complémentaires", jars: "Bocaux de cette variété", jarsTotal: "Bocaux de la récolte", unitWeight: "Poids d’un bocal", relief: "Relief", weather: "Météo de la récolte", season: "Saison", rain: "Précipitations", sunshine: "Ensoleillement", wind: "Vent", particular: "Conditions particulières", slope: "Pente", facing: "Versant", sea: "Distance à la mer", unesco: "Situé dans le bien inscrit au patrimoine mondial de l’UNESCO", analysis: "Analyse Eurofins", map: "Carte", world: "Monde", ocean: "Océan Indien", island: "La Réunion", heritage: "Patrimoine mondial UNESCO", heritageNote: "Le bien « Pitons, cirques et remparts de l’île de la Réunion » est inscrit au patrimoine mondial depuis 2010. Ses limites officielles ne sont pas tracées sur cette carte : consultez la carte officielle de l’UNESCO.", heritageLink: "Carte officielle (UNESCO)", approx: "Position approchée (environ 1 km), pour la protection du rucher.", preview: "Aperçu administrateur — ce que voient les clients (aucune utilisation de code comptée).", previewCode: "Prévisualiser avec un code", previewAll: "Toutes les fiches publiées", noFiche: "Aucune fiche publiée pour le moment.", kinds: { montagneux: "terrain montagneux" } },
  en: { yours: "Your honey", place: "Harvest site", collection: "Collection", essence: "Honey essence", boxEssence: "Box wood", origin: "Origin", vintage: "Vintage", botanicalOrigin: "Botanical origin", characteristics: "Characteristics", botanical: "Botanical information", extra: "Additional information", jars: "Jars of this variety", jarsTotal: "Jars in the harvest", unitWeight: "Jar weight", relief: "Terrain", weather: "Harvest weather", season: "Season", rain: "Rainfall", sunshine: "Sunshine", wind: "Wind", particular: "Particular conditions", slope: "Slope", facing: "Facing", sea: "Distance to the sea", unesco: "Located within the UNESCO World Heritage property", analysis: "Eurofins analysis", map: "Map", world: "World", ocean: "Indian Ocean", island: "Réunion Island", heritage: "UNESCO World Heritage", heritageNote: "The “Pitons, cirques and remparts of Reunion Island” property has been on the World Heritage List since 2010. Its official boundaries are not drawn on this map: see UNESCO’s official map.", heritageLink: "Official map (UNESCO)", approx: "Approximate position (about 1 km), to protect the apiary.", preview: "Administrator preview — what clients see (no code use counted).", previewCode: "Preview with a code", previewAll: "All published sheets", noFiche: "No sheet published yet.", kinds: { montagneux: "mountainous terrain" } },
  ar: { yours: "عسلك", place: "مكان الحصاد", collection: "المجموعة", essence: "نوع العسل", boxEssence: "خشب العلبة", origin: "المنشأ", vintage: "سنة الإنتاج", botanicalOrigin: "المنشأ النباتي", characteristics: "الخصائص", botanical: "معلومات نباتية", extra: "معلومات إضافية", jars: "برطمانات هذا الصنف", jarsTotal: "برطمانات الحصاد", unitWeight: "وزن البرطمان", relief: "التضاريس", weather: "طقس الحصاد", season: "الموسم", rain: "الأمطار", sunshine: "الإشعاع الشمسي", wind: "الرياح", particular: "ظروف خاصة", slope: "الانحدار", facing: "اتجاه السفح", sea: "المسافة إلى البحر", unesco: "يقع ضمن الموقع المدرج في قائمة التراث العالمي لليونسكو", analysis: "تحليل يوروفينز", map: "الخريطة", world: "العالم", ocean: "المحيط الهندي", island: "جزيرة لا ريونيون", heritage: "التراث العالمي لليونسكو", heritageNote: "أُدرج موقع «قمم وحلبات وأسوار جزيرة لا ريونيون» في قائمة التراث العالمي منذ عام 2010. حدوده الرسمية غير مرسومة على هذه الخريطة: راجع الخريطة الرسمية لليونسكو.", heritageLink: "الخريطة الرسمية (اليونسكو)", approx: "موقع تقريبي (نحو 1 كم) لحماية المنحل.", preview: "معاينة المسؤول — ما يراه العملاء (دون احتساب أي استخدام للرمز).", previewCode: "معاينة برمز", previewAll: "كل البطاقات المنشورة", noFiche: "لا توجد بطاقة منشورة حاليًا.", kinds: { montagneux: "أرض جبلية" } },
  zh: { yours: "您的蜂蜜", place: "采收地点", collection: "系列", essence: "蜂蜜品类", boxEssence: "礼盒木材", origin: "产地", vintage: "年份", botanicalOrigin: "植物来源", characteristics: "特点", botanical: "植物学信息", extra: "补充信息", jars: "该品种瓶数", jarsTotal: "本次采收瓶数", unitWeight: "每瓶重量", relief: "地形", weather: "采收时天气", season: "季节", rain: "降水", sunshine: "日照", wind: "风", particular: "特殊情况", slope: "坡度", facing: "坡向", sea: "距海距离", unesco: "位于联合国教科文组织世界遗产范围内", analysis: "Eurofins 检测", map: "地图", world: "世界", ocean: "印度洋", island: "留尼汪岛", heritage: "联合国教科文组织世界遗产", heritageNote: "“留尼汪岛的山峰、冰斗和峭壁”自 2010 年起列入《世界遗产名录》。本地图未绘制其官方边界，请查阅联合国教科文组织官方地图。", heritageLink: "官方地图（UNESCO）", approx: "大致位置（约 1 公里），以保护蜂场。", preview: "管理员预览 — 客户所见内容（不计入代码使用）。", previewCode: "使用代码预览", previewAll: "所有已发布的档案", noFiche: "暂无已发布的档案。", kinds: { montagneux: "山地地形" } },
  ja: { yours: "お客様の蜂蜜", place: "採蜜地", collection: "コレクション", essence: "蜂蜜の種類", boxEssence: "化粧箱の木材", origin: "産地", vintage: "ヴィンテージ", botanicalOrigin: "植物の由来", characteristics: "特徴", botanical: "植物に関する情報", extra: "補足情報", jars: "この品種の瓶数", jarsTotal: "採蜜全体の瓶数", unitWeight: "1瓶の重量", relief: "地形", weather: "採蜜時の天気", season: "季節", rain: "降水量", sunshine: "日照", wind: "風", particular: "特記事項", slope: "傾斜", facing: "斜面の向き", sea: "海までの距離", unesco: "ユネスコ世界遺産の登録範囲内に位置", analysis: "Eurofins 分析", map: "地図", world: "世界", ocean: "インド洋", island: "レユニオン島", heritage: "ユネスコ世界遺産", heritageNote: "「レユニオン島の尖峰群、圏谷群および岩壁群」は2010年に世界遺産に登録されました。公式の境界はこの地図には描かれていません。ユネスコの公式地図をご覧ください。", heritageLink: "公式地図（UNESCO）", approx: "おおよその位置（約1km）。養蜂場保護のため。", preview: "管理者プレビュー — お客様に表示される内容（コードの利用は記録されません）。", previewCode: "コードでプレビュー", previewAll: "公開中のすべてのシート", noFiche: "公開中のシートはまだありません。", kinds: { montagneux: "山岳地形" } },
  ko: { yours: "고객님의 꿀", place: "수확지", collection: "컬렉션", essence: "꿀 종류", boxEssence: "상자 목재", origin: "원산지", vintage: "빈티지", botanicalOrigin: "식물 기원", characteristics: "특징", botanical: "식물 정보", extra: "추가 정보", jars: "이 품종의 병 수", jarsTotal: "수확 전체 병 수", unitWeight: "병당 무게", relief: "지형", weather: "수확 당시 날씨", season: "계절", rain: "강수량", sunshine: "일조", wind: "바람", particular: "특이 사항", slope: "경사", facing: "사면 방향", sea: "바다까지 거리", unesco: "유네스코 세계유산 등재 구역 내 위치", analysis: "Eurofins 분석", map: "지도", world: "세계", ocean: "인도양", island: "레위니옹섬", heritage: "유네스코 세계유산", heritageNote: "‘레위니옹섬의 봉우리, 권곡, 절벽’은 2010년 세계유산에 등재되었습니다. 공식 경계는 이 지도에 표시되지 않습니다. 유네스코 공식 지도를 참고하세요.", heritageLink: "공식 지도 (UNESCO)", approx: "대략적인 위치(약 1km), 양봉장 보호를 위함.", preview: "관리자 미리보기 — 고객이 보는 화면 (코드 사용은 집계되지 않음).", previewCode: "코드로 미리보기", previewAll: "게시된 모든 시트", noFiche: "아직 게시된 시트가 없습니다.", kinds: { montagneux: "산악 지형" } },
};
// V9 §021 — sommaire quand plusieurs miels sont associés au coffret ou à la récolte.
const YOUR_HONEYS = { fr: "Vos miels", en: "Your honeys", ar: "أنواع عسلك", zh: "您的蜂蜜目录", ja: "お客様の蜂蜜一覧", ko: "고객님의 꿀 목록" };
const REUNION = { lat: -21.115, lon: 55.536 };
const HERITAGE_URL = { fr: "https://whc.unesco.org/fr/list/1317/", en: "https://whc.unesco.org/en/list/1317/" };
const HERITAGE_Q = "Pitons, cirques et remparts de l'île de la Réunion";
function mapSrc(view, lang) {
  const hl = `&hl=${lang === "zh" ? "zh-CN" : lang}`;
  if (view.kind === "point") return `https://maps.google.com/maps?q=${view.lat},${view.lon}&z=${view.precision === "exact" ? 15 : 13}&t=k&output=embed${hl}`;
  if (view.kind === "heritage") return `https://maps.google.com/maps?q=${encodeURIComponent(HERITAGE_Q)}&z=10&t=p&output=embed${hl}`;
  const z = view.kind === "world" ? 2 : view.kind === "ocean" ? 4 : 10;
  return `https://maps.google.com/maps?ll=${REUNION.lat},${REUNION.lon}&z=${z}&t=${view.kind === "island" ? "p" : "m"}&output=embed${hl}`;
}

/** Carte Google Maps UNIQUE de l'espace client : consultation seule, recentrée par les boutons « Lieu de récolte ». */
function ClientMap({ view, setView, lang }) {
  const F = FICHE[lang] || FICHE.fr;
  return (
    <section id="ci-map" className="ci-honey ci-map">
      <p className="ci-title" style={{ textAlign: "start", letterSpacing: ".2em" }}>{F.map}{view.kind === "point" && view.name ? ` — ${view.name}` : ""}</p>
      <div className="ci-map-nav">
        {[["world", F.world], ["ocean", F.ocean], ["island", F.island], ["heritage", F.heritage]].map(([k, l]) => <button key={k} type="button" className={`ci-chip${view.kind === k ? " is-on" : ""}`} onClick={() => setView({ kind: k })}>{l}</button>)}
      </div>
      <iframe className="ci-map-frame" title={F.map} src={mapSrc(view, lang)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
      {view.kind === "point" && view.precision !== "exact" && <p className="ci-note" style={{ textAlign: "start" }}>{F.approx}</p>}
      {view.kind === "heritage" && <p className="ci-desc" style={{ marginTop: 8 }}>{F.heritageNote} <a className="ci-link" href={HERITAGE_URL[lang] || HERITAGE_URL.en} target="_blank" rel="noopener noreferrer">{F.heritageLink}</a></p>}
    </section>
  );
}

function Docs({ docs, lang, fmtDate }) {
  const R = REPORT[lang] || REPORT.fr;
  const [openDoc, setOpenDoc] = useState(null);

  return docs.map((d, i) => (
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
      {openDoc === i && <iframe className="ci-viewer" src={d.url} title={d.label} />}
      {d.results?.length > 0 && (
        <div className="ci-scroll">
          <table className="ci-results">
            <thead><tr><th>{R.analysis}</th><th>{R.result}</th></tr></thead>
            <tbody>{d.results.map((r, k) => <tr key={k}><td dir="auto">{r.name}</td><td dir="ltr">{r.sign}{r.value}{r.uncertainty ? ` (± ${r.uncertainty})` : ""}{r.unit ? ` ${r.unit}` : ""}{r.detail ? ` ${r.detail}` : ""}</td></tr>)}</tbody>
          </table>
          <p className="ci-note" style={{ textAlign: "start" }}>{R.source}</p>
        </div>
      )}
    </div>
  ));
}

function FicheCard({ f, lang, t, fmtDate, onPlace }) {
  const F = FICHE[lang] || FICHE.fr;
  const TT = TERRAIN[lang] || TERRAIN.fr;
  const d = f.details || {};
  const dt = (k) => d.translations?.[lang]?.[k] || d[k] || "";
  const w = f.weather || {};
  const r = f.relief || {};
  const has = (v) => v !== undefined && v !== null && v !== "";
  const kind = r.terrainKind ? TT.kinds[r.terrainKind] || F.kinds[r.terrainKind] || r.terrainKind : "";
  return (
    <section id={`fiche-${f.id}`} className="ci-honey">
      {f.images?.length > 0 && (
        <div className="ci-gallery">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {f.images.map((img, k) => <img key={k} src={img.url} alt={img.alt} loading="lazy" />)}
        </div>
      )}
      {f.own && <p className="ci-badge">{F.yours}</p>}
      <h2 className="ci-name">{f.color && <span className="ci-dot" style={{ background: f.color }} />}{f.variety}</h2>
      {f.scientificName && <p className="ci-sci">{f.scientificName}</p>}
      {(dt("description") || localizedVarietyText(f, "description", lang)) && <p className="ci-desc" dir="auto">{d.description ? dt("description") : localizedVarietyText(f, "description", lang)}</p>}
      {f.location && <p><button type="button" className="ci-btn ci-place" onClick={() => onPlace(f)}>◉ {F.place}</button></p>}
      <div className="ci-harvest-head"><span>{t.year} {f.year}</span><span>{f.harvestNumber ? harvestLabel(t, lang, f.harvestNumber) : ""}</span></div>
      {f.harvestDate && <Row label={t.date}>{fmtDate(f.harvestDate)}</Row>}
      {has(d.collection) && <Row label={F.collection}>{d.collection}</Row>}
      {has(d.essence) && <Row label={F.essence}>{d.essence}</Row>}
      {has(d.boxEssence) && <Row label={F.boxEssence}>{d.boxEssence}</Row>}
      {has(d.origin) && <Row label={F.origin}>{d.origin}</Row>}
      <Row label={F.vintage} ltr>{d.vintage || f.year}</Row>
      {has(f.botanicalOrigin) && <Row label={F.botanicalOrigin}>{f.botanicalOrigin}</Row>}
      {has(f.jars) && <Row label={F.jars} ltr>{f.jars}</Row>}
      {has(f.jarsTotal) && <Row label={F.jarsTotal} ltr>{f.jarsTotal}</Row>}
      {has(f.unitWeightG) && <Row label={F.unitWeight} ltr>{f.unitWeightG} g</Row>}
      {dt("characteristics") && <Row label={F.characteristics}><span dir="auto">{dt("characteristics")}</span></Row>}
      {has(d.botanical) && <Row label={F.botanical}><span dir="auto">{d.botanical}</span></Row>}
      {dt("extra") && <Row label={F.extra}><span dir="auto">{dt("extra")}</span></Row>}
      {Object.keys(w).length > 0 && (
        <div className="ci-sub">
          <p className="ci-sub-title">{F.weather}</p>
          {has(w.conditions) && <Row label={t.weather}>{translateWeather(w.conditions, lang)}</Row>}
          {has(w.season) && <Row label={F.season}><span dir="auto">{w.season}</span></Row>}
          {has(w.temperatureC) && <Row label={t.temperature} ltr>{w.temperatureC} °C</Row>}
          {has(w.humidityPct) && <Row label={t.humidity} ltr>{w.humidityPct} %</Row>}
          {has(w.rainMm) && <Row label={F.rain} ltr>{w.rainMm} mm</Row>}
          {has(w.sunshine) && <Row label={F.sunshine}><span dir="auto">{w.sunshine}</span></Row>}
          {has(w.wind) && <Row label={F.wind}><span dir="auto">{w.wind}</span></Row>}
          {has(w.particular) && <Row label={F.particular}><span dir="auto">{w.particular}</span></Row>}
          {has(w.notes) && <p className="ci-desc" dir="auto">{w.notes}</p>}
        </div>
      )}
      {Object.keys(r).length > 0 && (
        <div className="ci-sub">
          <p className="ci-sub-title">{F.relief}</p>
          {kind && <p className="ci-desc" style={{ margin: "4px 0" }}>{kind}</p>}
          {has(r.slopePct) && <Row label={F.slope} ltr>{r.slopePct} %</Row>}
          {has(r.exposure) && <Row label={F.facing}>{TT.dirs[r.exposure] || r.exposure}</Row>}
          {has(r.seaDistanceKm) && <Row label={F.sea} ltr>{r.seaDistanceKm} km</Row>}
          {has(r.notes) && <p className="ci-desc" dir="auto">{r.notes}</p>}
          {r.unesco && <p className="ci-desc" style={{ fontStyle: "italic" }}>{F.unesco}</p>}
        </div>
      )}
      {/* Bocaux et poids déjà affichés plus haut : retirés du bloc production réutilisé. */}
      <Passport p={{ apiary: f.apiary, production: f.production ? Object.fromEntries(Object.entries(f.production).filter(([k]) => !["jarsTotal", "varietyJars", "unitWeightG"].includes(k))) : null }} lang={lang} />
      {f.documents?.length > 0 && (
        <div className="ci-sub">
          <p className="ci-sub-title">{F.analysis}</p>
          <Docs docs={f.documents} lang={lang} fmtDate={fmtDate} />
        </div>
      )}
    </section>
  );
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
  // V5.1 : double vérification e-mail + SMS (quand l'administration l'a activée).
  const [verifyMode, setVerifyMode] = useState(false);
  const [verifyCode, setVerifyCode] = useState("");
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
  const [mapView, setMapView] = useState({ kind: "island" });
  const [selectedFiche, setSelectedFiche] = useState(null); // sommaire « Vos miels »
  const [preview, setPreview] = useState(false);
  const [previewInput, setPreviewInput] = useState("");
  const F = FICHE[lang] || FICHE.fr;
  const loadPreview = useCallback(async (code = "", choice = null) => {
    setStatus("loading");
    try {
      const res = code
        ? await fetch("/api/client/informations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, choice, apercu: true, lang }) })
        : await fetch(`/api/client/informations?apercu=1&lang=${lang}`, { cache: "no-store" });
      const d = await res.json().catch(() => ({}));
      if (d.ok && d.ambiguous) { setChoices({ code, list: d.choices || [], preview: true }); setStatus("idle"); return; }
      if (d.ok) { setData(d); setChoices(null); setStatus("ok"); setPreview(true); return; }
      setStatus("refused"); setMessage("notFound");
    } catch { setStatus("refused"); setMessage("error"); }
  }, [lang]);
  const place = (f) => {
    setMapView({ kind: "point", lat: f.location.lat, lon: f.location.lon, precision: f.location.precision, name: f.variety });
    document.getElementById("ci-map")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const check = useCallback(async (value, choice = null) => {
    if (!value.trim()) return;
    setStatus("loading"); setMessage(""); setLastCode(value);
    try {
      const res = await fetch("/api/client/informations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: value, choice, lang }) });
      const d = await res.json().catch(() => ({}));
      if (d.ok && d.ambiguous) { setChoices({ code: value, list: d.choices || [] }); setStatus("idle"); return; }
      if (d.reason === "verification_required") { setVerifyCode(value); setVerifyMode(true); setStatus("idle"); return; }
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
  }, [lang]);

  useEffect(() => {
    let id;
    const fromHash = () => {
      const m = window.location.hash.match(/code=([^&]+)/);
      if (!m) return;
      const value = decodeURIComponent(m[1]);
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      id = setTimeout(() => check(value), 0);
    };
    // V9.2 : vue des comptes (collaborateur, partenaire, client) — fiches produits et analyses,
    // lecture seule, sans code produit ; la session de compte est vérifiée par le serveur.
    if (new URLSearchParams(window.location.search).get("vue") === "compte") {
      fetch(`/api/client/informations?espace=1&lang=${lang}`, { cache: "no-store" }).then((r) => r.json()).then((d) => {
        if (d?.ok) { setData(d); setStatus("ok"); } else { setStatus("refused"); setMessage("notFound"); }
      }).catch(() => { setStatus("refused"); setMessage("error"); });
      return undefined;
    }
    // Aperçu administrateur (?apercu=1) : jamais de code ni de session client.
    if (new URLSearchParams(window.location.search).get("apercu") === "1") {
      id = setTimeout(() => loadPreview(), 0);
      return () => clearTimeout(id);
    }
    fromHash();
    if (!window.location.hash.includes("code=")) {
      // Changement de langue / retour sur la page : reprise par la session
      // serveur, sans ressaisie ni nouvelle utilisation du code.
      let kept = "";
      try { kept = sessionStorage.getItem(KEEP) || ""; sessionStorage.removeItem(KEEP); } catch {}
      try { if (sessionStorage.getItem("maya-client-journey")) id = setTimeout(() => setVerifyMode(true), 0); } catch {}
      fetch(`/api/client/informations?lang=${lang}`, { cache: "no-store" }).then((r) => r.json()).then((d) => {
        if (d?.ok) { setData(d); setStatus("ok"); }
        else if (d?.reason === "expired") { setStatus("refused"); setMessage("expired"); }
        else if (kept) check(kept);
      }).catch(() => {});
    }
    window.addEventListener("hashchange", fromHash);
    return () => { window.removeEventListener("hashchange", fromHash); clearTimeout(id); };
  }, [check, loadPreview, lang]);

  // Sommaire « Vos miels » : une fiche affichée à la fois ; par défaut celle du coffret du client.
  const fiches = data?.fiches || [];
  const shownFiche = fiches.find((f) => f.id === selectedFiche) || fiches.find((f) => f.own) || fiches[0];
  const choose = (f) => {
    setSelectedFiche(f.id);
    // La carte unique suit le miel choisi, sans faire défiler la page.
    setMapView(f.location ? { kind: "point", lat: f.location.lat, lon: f.location.lon, precision: f.location.precision, name: f.variety } : { kind: "island" });
  };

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
        .ci-submit-row { display:flex; flex-wrap:wrap; justify-content:center; align-items:center; width:100%; }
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
        .ci-badge { display:inline-block; border:1px solid #d9a35f; color:#f4c77c; border-radius:9999px; padding:2px 12px; font-size:12px; letter-spacing:.14em; text-transform:uppercase; margin:0 0 10px; }
        .ci-place { margin:6px 0 12px; font-style:normal; letter-spacing:.06em; min-height:44px; }
        .ci-map, [id^=fiche-] { scroll-margin-top:110px; }
        .ci-map-nav { display:flex; flex-wrap:wrap; gap:8px; margin:0 0 10px; }
        .ci-chip { border:1px solid rgba(217,163,95,.45); background:transparent; color:#d9a35f; border-radius:9999px; padding:6px 14px; font-family:inherit; font-size:14px; cursor:pointer; min-height:40px; }
        .ci-chip.is-on { background:rgba(217,163,95,.18); color:#f4c77c; border-color:#d9a35f; }
        .ci-map-frame { width:100%; height:min(60vh, 460px); min-height:280px; border:1px solid rgba(217,163,95,.3); display:block; background:#111; }
        .ci-preview { border:1px dashed rgba(217,163,95,.6); padding:12px 14px; margin:0 0 22px; text-align:center; color:rgba(245,240,232,.8); }
        .ci-preview-form { display:flex; flex-wrap:wrap; gap:8px; justify-content:center; align-items:center; margin-top:8px; }
        .ci-preview-form .ci-input { max-width:220px; }
        .ci-note { text-align:center; font-size:13px; color:rgba(245,240,232,.45); margin-top:18px; }
      `}</style>
      <div className="ci-wrap">
        {/* V5.3 §01-02 : le sélecteur de langues est celui de l'en-tête du site (même composant, mêmes
            drapeaux), présent en haut de page à chaque étape ; aucun second sélecteur dans la page. */}
        <h1 className="ci-title">{t.title}</h1>
        {status !== "ok" && verifyMode && (
          <ClientVerify key={verifyCode} lang={lang} initialCode={verifyCode} onSession={() => {
            fetch(`/api/client/informations?lang=${lang}`, { cache: "no-store" }).then((r) => r.json()).then((d) => { if (d?.ok) { setData(d); setStatus("ok"); setVerifyMode(false); } }).catch(() => {});
          }} />
        )}
        {status !== "ok" && !verifyMode && (
          <>
            <p className="ci-intro">{t.intro}</p>
            <form className="ci-form" onSubmit={(e) => { e.preventDefault(); check(code); }}>
              <label className="ci-label" htmlFor="ci-code">{t.code}</label>
              <input id="ci-code" className="ci-input" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" spellCheck={false} dir="ltr" placeholder="001-049/312" />
              <div className="ci-submit-row">
                <button type="submit" className="ci-btn" disabled={status === "loading" || !code.trim()}>{status === "loading" ? t.loading : t.submit}</button>
              </div>
            </form>
            {status === "refused" && (message === "alreadyUsed" || message === "expired") && <UsedCodeNotice code={lastCode} lang={lang} expired={message === "expired"} />}
            {status === "refused" && message !== "alreadyUsed" && message !== "expired" && <p className="ci-msg" role="alert">{t[message] || t.notFound}</p>}
            {choices && (
              <div className="ci-choices">
                <p className="ci-intro" style={{ margin: "22px 0 10px" }}>{t.ambiguous}</p>
                {choices.list.map((c) => (
                  <button key={c.choice} type="button" className="ci-btn" disabled={status === "loading"} onClick={() => (choices.preview ? loadPreview(choices.code, c.choice) : check(choices.code, c.choice))}>
                    {c.variety} · {t.year} {c.year} · {c.harvestNumber ? harvestLabel(t, lang, c.harvestNumber) : ""}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {admin && <NextLink className="ci-admin-edit" href="/admin/espace-client">Modifier l&apos;espace (administration)</NextLink>}
        {preview && (
          <div className="ci-preview">
            <p>{F.preview}{data?.previewCode ? ` · ${data.previewCode}` : ""}</p>
            <form className="ci-preview-form" onSubmit={(e) => { e.preventDefault(); if (previewInput.trim()) loadPreview(previewInput.trim()); }}>
              <input className="ci-input" dir="ltr" value={previewInput} placeholder="001-049/312" onChange={(e) => setPreviewInput(e.target.value)} aria-label={F.previewCode} />
              <button type="submit" className="ci-btn">{F.previewCode}</button>
              <button type="button" className="ci-btn" onClick={() => { setPreviewInput(""); loadPreview(); }}>{F.previewAll}</button>
            </form>
          </div>
        )}
        {status === "ok" && data && (
          <>
            <RuchesTroncs lang={lang} />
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
            {fiches.length > 1 && (
              <nav className="ci-honey ci-sum" aria-label={YOUR_HONEYS[lang] || YOUR_HONEYS.fr}>
                <p className="ci-title" style={{ textAlign: "start", letterSpacing: ".2em" }}>{YOUR_HONEYS[lang] || YOUR_HONEYS.fr}</p>
                <div className="ci-map-nav" style={{ margin: 0 }}>
                  {fiches.map((f) => (
                    <button key={f.id} type="button" className={`ci-chip${f.id === shownFiche.id ? " is-on" : ""}`} aria-pressed={f.id === shownFiche.id} onClick={() => choose(f)}>
                      {f.color && <span className="ci-dot" style={{ background: f.color, marginInlineEnd: 8 }} />}{f.variety}{f.own && !fiches.every((x) => x.own) ? ` · ${F.yours}` : ""}
                    </button>
                  ))}
                </div>
              </nav>
            )}
            {shownFiche && <FicheCard key={shownFiche.id} f={shownFiche} lang={lang} t={t} fmtDate={fmtDate} onPlace={place} />}
            {preview && !data.fiches?.length && <p className="ci-desc" style={{ textAlign: "center" }}>{F.noFiche}</p>}
            {(data.fiches?.length > 0 || preview) && <ClientMap view={mapView} setView={setMapView} lang={lang} />}
            {!data.fiches?.length && honeys.map((h, i) => (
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
            {!data.fiches?.length && !preview && <section className="ci-honey">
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
            </section>}
            {data.access?.expiresAt && (
              <section className="ci-honey ci-access">
                <p className="ci-title" style={{ textAlign: "start", letterSpacing: ".2em" }}>{A.title}</p>
                <p className="ci-desc">{A.text}</p>
                {data.access.firstAccessAt && <div className="ci-row"><b>{A.first}</b><span>{fmtDate(data.access.firstAccessAt)}</span></div>}
                <div className="ci-row"><b>{A.until}</b><span>{fmtDate(data.access.expiresAt)}</span></div>
                {data.documents.length > 0 && <p className="ci-desc" style={{ marginTop: 10, fontStyle: "italic" }}>{A.download}</p>}
              </section>
            )}
            {!preview && !data.accountView && <p style={{ textAlign: "center" }}><button type="button" className="ci-btn" onClick={() => { fetch("/api/client/informations", { method: "DELETE" }).catch(() => {}); setData(null); setChoices(null); setStatus("idle"); }}>{t.other}</button></p>}
          </>
        )}
      </div>
    </main>
  );
}
