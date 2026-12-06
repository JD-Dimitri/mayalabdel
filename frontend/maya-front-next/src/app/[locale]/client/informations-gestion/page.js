"use client";

// Espace client (V2 du module /gestion) : le client saisit son CODE PRODUIT (ex. TR001-089/345) et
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

const KEEP = "maya-client-code";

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

  const check = useCallback(async (value, choice = null) => {
    if (!value.trim()) return;
    setStatus("loading"); setMessage(""); setLastCode(value);
    try {
      const res = await fetch("/api/client/informations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: value, choice }) });
      const d = await res.json().catch(() => ({}));
      if (d.ok && d.ambiguous) { setChoices({ code: value, list: d.choices || [] }); setStatus("idle"); return; }
      if (d.ok) {
        setData(d); setChoices(null); setStatus("ok"); setCode("");
        // Toutes les langues (06/12) : le code vérifié est gardé pour cet onglet
        // (2 h) ; changer de langue réaffiche aussitôt les informations du miel.
        // Les données (toutes langues incluses) sont gardées 9 min, durée de validité des liens
        // des documents : changer de langue ne rappelle pas le serveur (limite anti-essais).
        try { sessionStorage.setItem(KEEP, JSON.stringify({ code: value, choice, at: Date.now(), data: d })); } catch {}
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
      try {
        const kept = JSON.parse(sessionStorage.getItem(KEEP) || "null");
        const age = kept?.code ? Date.now() - kept.at : Infinity;
        if (kept?.data && age < 9 * 60 * 1000) id = setTimeout(() => { setData(kept.data); setStatus("ok"); }, 0);
        else if (age < 2 * 3600 * 1000) id = setTimeout(() => check(kept.code, kept.choice || null), 0);
        else sessionStorage.removeItem(KEEP);
      } catch {}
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
              <input id="ci-code" className="ci-input" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" spellCheck={false} dir="ltr" placeholder="TR001-089/345" />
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
                    {p.harvest?.altitude && <div className="ci-row"><b>{t.altitude}</b><span>{p.harvest.altitude}</span></div>}
                    {p.harvest?.terrain?.relief && <div className="ci-row"><b>{TERRAIN[lang]?.relief || TERRAIN.fr.relief}</b><span>{reliefLine(p.harvest.terrain.relief, lang)}</span></div>}
                    {p.harvest?.terrain?.climate && <div className="ci-row"><b>{TERRAIN[lang]?.climate || TERRAIN.fr.climate}</b><span>{climateLine(p.harvest.terrain.climate, lang)}</span></div>}
                    {p.references?.length > 0 && <div className="ci-row"><b>{t.references}</b><span className="ci-refs">{p.references.join(", ")}{p.referenceCount > p.references.length ? ` … (${p.referenceCount})` : ""}</span></div>}
                  </div>
                ))}
              </section>
            ))}
            <section className="ci-honey">
              <p className="ci-title" style={{ textAlign: "start", letterSpacing: ".2em" }}>{t.analyses}</p>
              {data.documents.length === 0 && <p className="ci-desc">{t.noDoc}</p>}
              {data.documents.map((d, i) => (
                <div key={i} className="ci-doc">
                  <span>{d.label}{d.date ? ` · ${fmtDate(d.date)}` : ""}</span>
                  <span style={{ display: "flex", gap: 12 }}>
                    <a href={d.url} target="_blank" rel="noopener noreferrer">{t.view}</a>
                    {d.downloadUrl && <a href={d.downloadUrl}>{t.download}</a>}
                  </span>
                </div>
              ))}
            </section>
            <p style={{ textAlign: "center" }}><button type="button" className="ci-btn" onClick={() => { setData(null); setChoices(null); setStatus("idle"); }}>{t.other}</button></p>
          </>
        )}
      </div>
    </main>
  );
}
